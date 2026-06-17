const { compareCppCode } = require("../services/similarityService");

function compareSimilarity(req, res) {
  try {
    const { codeA, codeB } = req.body;

    if (typeof codeA !== "string" || typeof codeB !== "string") {
      return res.status(400).json({
        error: "Both codeA and codeB are required as strings."
      });
    }

    if (!codeA.trim() || !codeB.trim()) {
      return res.status(400).json({
        error: "Please paste two non-empty C++ code snippets."
      });
    }

    const result = compareCppCode(codeA, codeB);
    return res.json(result);
  } catch (error) {
    return res.status(500).json({
      error: "Unable to compare code right now.",
      details: error.message
    });
  }
}

module.exports = {
  compareSimilarity
};
