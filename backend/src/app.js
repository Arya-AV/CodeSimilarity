const express = require("express");
const cors = require("cors");
const path = require("path");
const similarityRoutes = require("./routes/similarityRoutes");

const app = express();

app.use(cors());
app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true }));

app.get("/api/health", (req, res) => {
  res.json({ status: "ok", app: "cpp-code-similarity" });
});

app.use("/api/similarity", similarityRoutes);

const frontendDir = path.join(__dirname, "../../frontend");
app.use(express.static(frontendDir));

app.get("*", (req, res) => {
  res.sendFile(path.join(frontendDir, "index.html"));
});

module.exports = app;
