const express = require("express");
const path = require("path");
const app = express();
const root = path.join(__dirname, "..", "client", "Clients-server");

app.use(express.static(root));
app.get("/", (_req, res) => res.redirect("/Presentation/pages/main.html"));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`BA Connects running at http://localhost:${PORT}`));
