const express = require("express");
const { compareSimilarity } = require("../controllers/similarityController");

const router = express.Router();

router.post("/", compareSimilarity);

module.exports = router;
