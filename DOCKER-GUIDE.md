# Docker and MongoDB Atlas: a beginner's guide

You do not need to know anything about Docker to follow this. Every command is copy and paste.

---

## Part 1. What is Docker? (the 2-minute version)

Think of it like a **lunchbox**. Your app needs Node.js, MongoDB, the right versions, the right settings. On a friend's computer something is always missing. Docker packs the app **and everything it needs** into a sealed box, so it runs the same way everywhere.

| Word | Plain meaning | Everyday comparison |
|---|---|---|
| **Dockerfile** | A recipe: the steps to build the box | A cooking recipe |
| **Image** | The finished, packed box (does not run yet) | A frozen meal |
| **Container** | An image that is running right now | The meal, heated and served |
| **Docker Compose** | One file that starts several containers together (app + database) | A combo order |
| **Docker Hub** | A website that stores images so you can download them anywhere | GitHub, but for images |

In this project:
- `Dockerfile` is the recipe for the app.
- `docker-compose.yml` starts the **app** and a **MongoDB database** together.
- `.dockerignore` lists files that must NOT go in the box (like your secret `.env`).

---

## Part 2. Install Docker

1. Download **Docker Desktop**: https://www.docker.com/products/docker-desktop
2. Install it and **open it**. Wait until it says "Docker Desktop is running".
3. Check in a terminal:

```bash
docker --version
```

If it prints a version, you are ready. On Windows, Docker Desktop may ask you to enable WSL 2 during install: say yes and restart.

---

## Part 3. Run the whole app with one command

Open a terminal **inside the project folder** (the one containing `docker-compose.yml`) and run:

```bash
docker compose up -d --build
```

The first time it takes a few minutes. It downloads MongoDB, builds your app, and starts both.

Open **http://localhost:5000**. That is your Gold COT Ledger.

Add your first report so the charts have data:

```bash
docker compose exec app node seed.js
```

Daily commands you will use:

| What you want | Command |
|---|---|
| See if it is running | `docker compose ps` |
| See the app's messages (for errors) | `docker compose logs -f app` |
| Stop it (your data is kept) | `docker compose down` |
| Start it again | `docker compose up -d` |
| Rebuild after you change code | `docker compose up -d --build` |

> **Where is my data?** In a Docker "volume" called `mongo-data`. It survives `docker compose down`. It is deleted only if you run `docker compose down -v`, so never add `-v` unless you want to wipe everything.

---

## Part 4. Push your image to Docker Hub

This puts your app's box online so you can download and run it on any computer.

### Step 1. Make a free account
Go to https://hub.docker.com and sign up. Your **username** matters below. Example: `rahul123`.

### Step 2. Log in from the terminal

```bash
docker login
```

Enter your username and password (or follow the browser link it shows).

### Step 3. Build the image with your name on it
The name format is `username/app-name:version`.

```bash
docker build -t rahul123/gold-cot-ledger:1.0 .
```

Do not forget the dot `.` at the end. It means "build from this folder".

### Step 4. Push it

```bash
docker push rahul123/gold-cot-ledger:1.0
```

Optional, so people can also pull "the latest":

```bash
docker tag rahul123/gold-cot-ledger:1.0 rahul123/gold-cot-ledger:latest
docker push rahul123/gold-cot-ledger:latest
```

Open https://hub.docker.com/repositories and you will see it.

### Is it safe?
- Your `.env` file and API key are **not** inside the image, because `.dockerignore` blocks them. You give secrets when you run it (Part 5).
- New repositories on Docker Hub are **public** by default. The code in this app is not secret, but if you want it private, open the repository on Docker Hub, go to **Settings**, and make it private. The free plan allows one private repository.

### Mac with Apple chip (M1/M2/M3)?
An image built on Apple Silicon may not run on a normal Intel/Windows server. Build for both:

```bash
docker buildx build --platform linux/amd64,linux/arm64 -t rahul123/gold-cot-ledger:1.0 --push .
```

---

## Part 5. Run your pushed image on any computer

On another computer with Docker installed:

```bash
docker run -d --name gold-cot -p 5000:5000 \
  -e MONGO_URI="your-mongodb-connection-string" \
  rahul123/gold-cot-ledger:1.0
```

(On Windows PowerShell, put it all on one line and remove the backslashes.)

The app needs a MongoDB to talk to. The easiest is **MongoDB Atlas**, explained next, because it is a free database in the cloud and you do not have to run one yourself.

Optional screenshot reading: add `-e ANTHROPIC_API_KEY="your-key"` to the command above.

---

## Part 6. MongoDB Atlas: a free database in the cloud

**Atlas** is MongoDB, hosted online by MongoDB itself. Instead of running a database on your computer, your app connects to it over the internet. Your data then lives safely online and any computer can use it.

### Step 1. Create an account
Go to https://www.mongodb.com/atlas and sign up (Google sign-in is fine).

### Step 2. Create a free cluster
1. Click **Create** (or "Build a Database").
2. Choose the **Free** plan (called **M0**).
3. Pick a region close to you (for India, **Mumbai** is a good choice).
4. Click **Create**.

A "cluster" is just your database server. It takes about a minute.

### Step 3. Create a database user
This is the username and password your **app** uses. It is not your Atlas login.
1. Left menu: **Database Access**, then **Add New Database User**.
2. Choose **Password**. Type a username (example `cotuser`) and a password.
3. Use only letters and numbers in the password. Symbols like `@` or `#` break the connection string.
4. Give it **Read and write to any database**, then **Add User**.

### Step 4. Allow your computer to connect
Atlas blocks everyone by default.
1. Left menu: **Network Access**, then **Add IP Address**.
2. Click **Add Current IP Address**, then **Confirm**.

If you run the app on a hosting service or your IP changes often, you can choose **Allow access from anywhere** (`0.0.0.0/0`). This is easier but less safe. It is okay for testing as long as your password is strong.

### Step 5. Copy your connection string
1. Left menu: **Database**, then click **Connect** on your cluster.
2. Choose **Drivers**.
3. Copy the string. It looks like this:

```
mongodb+srv://cotuser:<password>@cluster0.abcde.mongodb.net/?retryWrites=true&w=majority
```

### Step 6. Fix the string (important)
Make two changes:
1. Replace `<password>` with your real password (remove the `<` and `>` too).
2. Add the database name `gold_cot` after `.mongodb.net/`.

Final result:

```
mongodb+srv://cotuser:MyPass123@cluster0.abcde.mongodb.net/gold_cot?retryWrites=true&w=majority
```

### Step 7. Use it

**Option A: run the project normally (no Docker)**
Open `server/.env` and set:

```
MONGO_URI=mongodb+srv://cotuser:MyPass123@cluster0.abcde.mongodb.net/gold_cot?retryWrites=true&w=majority
```

Then:

```bash
npm run seed
npm run dev
```

**Option B: with the Docker image**
Put the same string in the `docker run` command from Part 5. In that case you do not need the `mongo` container, so use `docker run` and not `docker compose`.

To see your data in Atlas: **Database**, then **Browse Collections**, then `gold_cot` and `reports`.

---

## Part 7. If something goes wrong

| Message or problem | What it means and what to do |
|---|---|
| `failed to connect to the docker API` or `Cannot connect to the Docker daemon` | Docker Desktop is not running. Open it and wait until it says running. |
| `port is already allocated` or `address already in use` | Something else uses port 5000. Close it, or change `"5000:5000"` in `docker-compose.yml` to `"5001:5000"` and open http://localhost:5001. |
| App page does not open | Run `docker compose logs -f app` and read the last lines. |
| `MongoDB connection failed` with Atlas | Usually one of: your IP is not allowed (Step 4), wrong password, a symbol in the password, or the string is missing `/gold_cot`. |
| `denied: requested access to the resource is denied` when pushing | You are not logged in, or the image name does not start with your Docker Hub username. Run `docker login` and rebuild with `-t yourusername/...`. |
| Changed code but the app looks the same | Rebuild: `docker compose up -d --build`. |
| Want to start completely fresh | `docker compose down -v` (this deletes your saved data). |

---

## Quick cheat sheet

```bash
# Run everything locally
docker compose up -d --build
docker compose exec app node seed.js     # first time only
# open http://localhost:5000

# Publish to Docker Hub
docker login
docker build -t USERNAME/gold-cot-ledger:1.0 .
docker push USERNAME/gold-cot-ledger:1.0

# Run the published image anywhere (with Atlas)
docker run -d --name gold-cot -p 5000:5000 -e MONGO_URI="..." USERNAME/gold-cot-ledger:1.0
```
