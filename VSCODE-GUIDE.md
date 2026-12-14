# Open this project and connect your database in VS Code

## 1. Open the project

1. Unzip `gold-cot-ledger.zip`. You get a folder called `gold-cot-ledger`.
2. Open **VS Code**, then **File, Open Folder**, and choose that folder.
3. VS Code shows "Do you want to install the recommended extensions?". Click **Install**. If it does not, open the Extensions panel (`Ctrl+Shift+X`) and install **MongoDB for VS Code**.

## 2. Install and configure (once)

Open the terminal inside VS Code with `` Ctrl+` `` and run:

```bash
npm run install:all
```

Then create your settings file:

- **Mac or Linux:** `cp server/.env.example server/.env`
- **Windows PowerShell:** `copy server\.env.example server\.env`

Open `server/.env`. This line is the database address the app uses:

```
MONGO_URI=mongodb://127.0.0.1:27017/gold_cot
```

Leave it as is for MongoDB on your own computer (or Docker). For MongoDB Atlas, paste your Atlas string instead (see `DOCKER-GUIDE.md`, Part 6).

## 3. Start the app

Press `Ctrl+Shift+B` (Run Build Task) and choose **Start Gold COT Ledger (API + web)**, or type `npm run dev` in the terminal.

Open **http://localhost:5173**.

To add your first report: run the task **Seed the 2026-12-01 report**, or type `npm run seed`.

Other shortcuts live under **Terminal, Run Task**: install packages, run tests. To step through the server code, open **Run and Debug** (`Ctrl+Shift+D`) and press play on **Debug API server**.

## 4. See your database inside VS Code

The **MongoDB for VS Code** extension lets you browse and query the same database the app uses.

1. Click the **green leaf icon** in the left bar.
2. Click **Add Connection**, then **Connect with Connection String**.
3. Paste your connection string and press Enter:
   - Local or Docker: `mongodb://127.0.0.1:27017`
   - Atlas: the full `mongodb+srv://...` string, the same one in your `.env`
4. The connection appears in the list. Click it, then open **gold_cot**, then **reports**. Each saved week is a document you can open.

To run queries, open `playground/cot-queries.mongodb.js` and click the **Play** button at the top right. It already contains queries for the latest weeks, one specific week, and Managed Money net over time.

> Careful: you can edit and delete documents from VS Code. The app and VS Code use the same data, so deleting there deletes it in the app.

## 5. If something does not work

| Problem | Fix |
|---|---|
| The app says "MongoDB connection failed" | MongoDB is not running. Start it (`docker compose up -d mongo`), or fix `MONGO_URI` in `server/.env`. |
| The leaf icon does not show | Install the **MongoDB for VS Code** extension, then reload VS Code. |
| Cannot connect to Atlas | In Atlas, open **Network Access** and add your IP address. Check the password, and that it has no symbols like `@` or `#`. |
| The `gold_cot` database is missing in the list | It appears after the first report is saved. Run `npm run seed` or save a report in the app. |
| `npm` is not recognized | Install Node.js 18 or newer from nodejs.org, then restart VS Code. |
