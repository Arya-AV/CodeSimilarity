const tokenizeCode = require("../../utils/tokenizeCode");
const compareTokens = require("../../utils/compareTokens");
const { normalizeCode, normalizeToken } = require("./normalizeService");

function getTokenProfile(code) {
  const cleanedCode = normalizeCode(code);
  const rawTokens = tokenizeCode(cleanedCode);
  const normalizedTokens = rawTokens.map(normalizeToken);
  const tokens = rawTokens.map((token, index) => ({
    ...token,
    normalized: normalizedTokens[index]
  }));

  return {
    originalCode: code,
    cleanedCode,
    rawTokens,
    normalizedTokens,
    tokens
  };
}

function classifySimilarity(score) {
  if (score >= 85) return "Very High";
  if (score >= 65) return "High";
  if (score >= 45) return "Moderate";
  if (score >= 25) return "Low";
  return "Very Low";
}

function classifyRisk(score) {
  if (score >= 85) return "Critical";
  if (score >= 70) return "High";
  if (score >= 50) return "Medium";
  if (score >= 30) return "Low";
  return "Minimal";
}

function countComments(code) {
  let count = 0;
  let i = 0;
  let state = "normal";

  while (i < code.length) {
    const current = code[i];
    const next = code[i + 1];

    if (state === "normal") {
      if (current === "/" && next === "/") {
        count += 1;
        state = "lineComment";
        i += 2;
        continue;
      }

      if (current === "/" && next === "*") {
        count += 1;
        state = "blockComment";
        i += 2;
        continue;
      }

      if (current === '"') state = "string";
      else if (current === "'") state = "char";

      i += 1;
      continue;
    }

    if (state === "lineComment") {
      if (current === "\n") state = "normal";
      i += 1;
      continue;
    }

    if (state === "blockComment") {
      if (current === "*" && next === "/") {
        state = "normal";
        i += 2;
      } else {
        i += 1;
      }
      continue;
    }

    if (state === "string") {
      if (current === "\\" && next) {
        i += 2;
        continue;
      }
      if (current === '"') state = "normal";
      i += 1;
      continue;
    }

    if (state === "char") {
      if (current === "\\" && next) {
        i += 2;
        continue;
      }
      if (current === "'") state = "normal";
      i += 1;
      continue;
    }
  }

  return count;
}

function countValues(values) {
  const counts = new Map();

  for (const value of values) {
    counts.set(value, (counts.get(value) || 0) + 1);
  }

  return counts;
}

function countOverlap(valuesA, valuesB) {
  const countsA = countValues(valuesA);
  const countsB = countValues(valuesB);
  let overlap = 0;

  for (const [value, countA] of countsA.entries()) {
    overlap += Math.min(countA, countsB.get(value) || 0);
  }

  return overlap;
}

function getTokenValues(profile, predicate) {
  return profile.tokens.filter(predicate).map((token) => token.value);
}

function getNormalizedValues(profile, value) {
  return profile.tokens.filter((token) => token.normalized === value).map((token) => token.value);
}

function getLoopKinds(profile) {
  return new Set(getTokenValues(profile, (token) => token.normalized === "LOOP"));
}

function getIoPattern(profile) {
  return profile.tokens
    .filter((token) => token.value === "cin" || token.value === "cout")
    .map((token) => token.value);
}

function sameOrderedValues(valuesA, valuesB) {
  if (valuesA.length === 0 || valuesA.length !== valuesB.length) return false;

  return valuesA.every((value, index) => value === valuesB[index]);
}

function createTransformation(type, severity, title, detail, evidence) {
  return {
    type,
    severity,
    title,
    detail,
    evidence
  };
}

function detectSuspiciousTransformations(left, right) {
  const transformations = [];
  const loopsA = getLoopKinds(left);
  const loopsB = getLoopKinds(right);

  if (loopsA.size > 0 && loopsB.size > 0) {
    const sameLoopKinds =
      loopsA.size === loopsB.size && [...loopsA].every((loopKind) => loopsB.has(loopKind));

    if (!sameLoopKinds) {
      transformations.push(
        createTransformation(
          "loop-rewrite",
          "High",
          "Loop style changed",
          "Loop keywords differ, but they normalize to the same loop intent.",
          `Code A uses ${[...loopsA].join(", ")}; Code B uses ${[...loopsB].join(", ")}.`
        )
      );
    }
  }

  const identifiersA = getNormalizedValues(left, "IDENT");
  const identifiersB = getNormalizedValues(right, "IDENT");
  const identifierOverlap = countOverlap(identifiersA, identifiersB);
  const shortestIdentifierList = Math.min(identifiersA.length, identifiersB.length);

  if (shortestIdentifierList >= 3 && identifierOverlap / shortestIdentifierList < 0.45) {
    transformations.push(
      createTransformation(
        "identifier-renaming",
        "Medium",
        "Identifiers appear renamed",
        "Many user-defined names differ even though normalized structure still matches.",
        `${identifierOverlap} of ${shortestIdentifierList} comparable identifier tokens use the same raw name.`
      )
    );
  }

  const literals = [
    ["NUMBER", "Numeric literals changed"],
    ["STRING", "String literals changed"],
    ["CHAR", "Character literals changed"]
  ];

  for (const [normalizedValue, title] of literals) {
    const valuesA = getNormalizedValues(left, normalizedValue);
    const valuesB = getNormalizedValues(right, normalizedValue);
    const shortestLiteralList = Math.min(valuesA.length, valuesB.length);
    const literalOverlap = countOverlap(valuesA, valuesB);

    if (shortestLiteralList > 0 && literalOverlap < shortestLiteralList) {
      transformations.push(
        createTransformation(
          "literal-change",
          "Low",
          title,
          "Literal values differ after normalization.",
          `${literalOverlap} of ${shortestLiteralList} comparable ${normalizedValue.toLowerCase()} tokens are identical.`
        )
      );
    }
  }

  const commentsA = countComments(left.originalCode);
  const commentsB = countComments(right.originalCode);

  if (commentsA !== commentsB && Math.max(commentsA, commentsB) > 0) {
    transformations.push(
      createTransformation(
        "comment-change",
        "Low",
        "Comment footprint changed",
        "Comments are ignored for scoring, but different comment counts can indicate cleanup or obfuscation.",
        `Code A has ${commentsA} comment block${commentsA === 1 ? "" : "s"}; Code B has ${commentsB}.`
      )
    );
  }

  const ioA = getIoPattern(left);
  const ioB = getIoPattern(right);

  if (sameOrderedValues(ioA, ioB) && ioA.length >= 2) {
    transformations.push(
      createTransformation(
        "io-pattern",
        "Medium",
        "Input/output pattern preserved",
        "The same cin/cout order appears in both programs.",
        `Shared I/O sequence: ${ioA.join(" -> ")}.`
      )
    );
  }

  if (transformations.length === 0) {
    transformations.push(
      createTransformation(
        "none",
        "Info",
        "No suspicious transformations detected",
        "The comparison did not find common obfuscation signals beyond the similarity score.",
        "Review matching sections if the overall score is still high."
      )
    );
  }

  return transformations;
}

function getLineNumberAt(code, index) {
  return code.slice(0, index).split("\n").length;
}

function findMatchingBrace(code, openIndex) {
  let depth = 0;
  let state = "normal";

  for (let i = openIndex; i < code.length; i += 1) {
    const current = code[i];
    const next = code[i + 1];

    if (state === "normal") {
      if (current === "/" && next === "/") {
        state = "lineComment";
        i += 1;
        continue;
      }

      if (current === "/" && next === "*") {
        state = "blockComment";
        i += 1;
        continue;
      }

      if (current === '"') {
        state = "string";
        continue;
      }

      if (current === "'") {
        state = "char";
        continue;
      }

      if (current === "{") depth += 1;
      if (current === "}") {
        depth -= 1;
        if (depth === 0) return i;
      }

      continue;
    }

    if (state === "lineComment") {
      if (current === "\n") state = "normal";
      continue;
    }

    if (state === "blockComment") {
      if (current === "*" && next === "/") {
        state = "normal";
        i += 1;
      }
      continue;
    }

    if (state === "string") {
      if (current === "\\") {
        i += 1;
        continue;
      }
      if (current === '"') state = "normal";
      continue;
    }

    if (state === "char") {
      if (current === "\\") {
        i += 1;
        continue;
      }
      if (current === "'") state = "normal";
    }
  }

  return -1;
}

function extractFunctionProfiles(profile) {
  const code = profile.cleanedCode;
  const functions = [];
  const signaturePattern = /([A-Za-z_]\w*)\s*\([^;{}]*\)\s*\{/g;
  const ignoredNames = new Set(["if", "for", "while", "switch", "catch"]);
  let match;

  while ((match = signaturePattern.exec(code)) !== null) {
    const name = match[1];
    if (ignoredNames.has(name)) continue;

    const openIndex = signaturePattern.lastIndex - 1;
    const closeIndex = findMatchingBrace(code, openIndex);
    if (closeIndex === -1) continue;

    const source = code.slice(match.index, closeIndex + 1);
    const rawTokens = tokenizeCode(source);
    const normalizedTokens = rawTokens.map(normalizeToken);

    functions.push({
      name,
      lineStart: getLineNumberAt(code, match.index),
      lineEnd: getLineNumberAt(code, closeIndex),
      normalizedTokens,
      tokenCount: normalizedTokens.length
    });

    signaturePattern.lastIndex = closeIndex + 1;
  }

  if (functions.length === 0 && profile.normalizedTokens.length > 0) {
    functions.push({
      name: "global",
      lineStart: 1,
      lineEnd: profile.cleanedCode.split("\n").length,
      normalizedTokens: profile.normalizedTokens,
      tokenCount: profile.normalizedTokens.length
    });
  }

  return functions;
}

function compareFunctions(left, right) {
  const leftFunctions = extractFunctionProfiles(left);
  const rightFunctions = extractFunctionProfiles(right);
  const comparisons = [];

  for (const leftFunction of leftFunctions) {
    for (const rightFunction of rightFunctions) {
      const comparison = compareTokens(leftFunction.normalizedTokens, rightFunction.normalizedTokens);

      comparisons.push({
        codeA: {
          name: leftFunction.name,
          lines: {
            start: leftFunction.lineStart,
            end: leftFunction.lineEnd
          },
          tokenCount: leftFunction.tokenCount
        },
        codeB: {
          name: rightFunction.name,
          lines: {
            start: rightFunction.lineStart,
            end: rightFunction.lineEnd
          },
          tokenCount: rightFunction.tokenCount
        },
        similarity: Number(comparison.similarity.toFixed(2)),
        frequencyScore: Number(comparison.frequencyScore.toFixed(2)),
        sequenceScore: Number(comparison.sequenceScore.toFixed(2))
      });
    }
  }

  return comparisons
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, 8);
}

function classifyConfidence(similarity, riskLevel, transformations, sections) {
  const suspiciousCount = transformations.filter((item) => item.type !== "none").length;

  if (similarity >= 85 && suspiciousCount >= 2 && sections.length > 0) {
    return {
      label: "Likely copied",
      tone: "danger",
      detail: "High similarity combines with multiple obfuscation signals and matched evidence."
    };
  }

  if (similarity >= 65 || riskLevel === "High" || riskLevel === "Critical") {
    return {
      label: "Needs review",
      tone: "warning",
      detail: "The score or evidence is high enough for manual review."
    };
  }

  if (similarity >= 40 || suspiciousCount > 0) {
    return {
      label: "Watch list",
      tone: "neutral",
      detail: "Some overlap exists, but the evidence is not strong by itself."
    };
  }

  return {
    label: "Probably independent",
    tone: "ok",
    detail: "Similarity and suspicious transformation evidence are both low."
  };
}

function buildPlainEnglishExplanation(similarity, sections, transformations, functionComparisons) {
  const signals = transformations.filter((item) => item.type !== "none");
  const topFunction = functionComparisons[0];
  const parts = [];

  parts.push(`The programs are ${classifySimilarity(similarity).toLowerCase()} similarity at ${similarity.toFixed(2)}%.`);

  if (sections.length > 0) {
    parts.push(`${sections.length} matching code section${sections.length === 1 ? "" : "s"} preserve normalized token order.`);
  } else {
    parts.push("No long matching section was strong enough to highlight.");
  }

  if (signals.length > 0) {
    parts.push(`Detected transformation signals include ${signals.map((item) => item.title.toLowerCase()).join(", ")}.`);
  }

  if (topFunction && topFunction.similarity >= 50) {
    parts.push(
      `The closest function-level match is ${topFunction.codeA.name} to ${topFunction.codeB.name} at ${topFunction.similarity.toFixed(2)}%.`
    );
  }

  return parts.join(" ");
}

function getLineRange(tokens, start, length) {
  const first = tokens[start];
  const last = tokens[start + length - 1];

  return {
    start: first ? first.line : 0,
    end: last ? last.line : 0
  };
}

function getExcerpt(cleanedCode, range, maxLines = 6) {
  const lines = cleanedCode.split("\n");
  const start = Math.max(range.start, 1);
  const end = Math.min(range.end, start + maxLines - 1);

  return lines.slice(start - 1, end).join("\n").trim();
}

function hasUsedToken(used, start, length) {
  for (let index = start; index < start + length; index += 1) {
    if (used[index]) return true;
  }

  return false;
}

function markUsed(used, start, length) {
  for (let index = start; index < start + length; index += 1) {
    used[index] = true;
  }
}

function findBestUnusedBlock(tokensA, tokensB, usedA, usedB) {
  const previous = new Array(tokensB.length + 1).fill(0);
  const current = new Array(tokensB.length + 1).fill(0);
  let best = null;

  for (let i = 1; i <= tokensA.length; i += 1) {
    for (let j = 1; j <= tokensB.length; j += 1) {
      if (tokensA[i - 1] === tokensB[j - 1] && !usedA[i - 1] && !usedB[j - 1]) {
        current[j] = previous[j - 1] + 1;

        while (
          current[j] > 0 &&
          (hasUsedToken(usedA, i - current[j], current[j]) ||
            hasUsedToken(usedB, j - current[j], current[j]))
        ) {
          current[j] -= 1;
        }

        if (!best || current[j] > best.length) {
          best = {
            startA: i - current[j],
            startB: j - current[j],
            length: current[j]
          };
        }
      } else {
        current[j] = 0;
      }
    }

    for (let j = 0; j <= tokensB.length; j += 1) {
      previous[j] = current[j];
      current[j] = 0;
    }
  }

  return best;
}

function findMatchingSections(left, right, options = {}) {
  const minTokens = options.minTokens || 6;
  const maxSections = options.maxSections || 8;
  const usedA = new Array(left.normalizedTokens.length).fill(false);
  const usedB = new Array(right.normalizedTokens.length).fill(false);
  const sections = [];

  while (sections.length < maxSections) {
    const block = findBestUnusedBlock(left.normalizedTokens, right.normalizedTokens, usedA, usedB);

    if (!block || block.length < minTokens) break;

    markUsed(usedA, block.startA, block.length);
    markUsed(usedB, block.startB, block.length);

    const rangeA = getLineRange(left.tokens, block.startA, block.length);
    const rangeB = getLineRange(right.tokens, block.startB, block.length);

    sections.push({
      id: sections.length + 1,
      tokenCount: block.length,
      codeA: {
        lines: rangeA,
        excerpt: getExcerpt(left.cleanedCode, rangeA)
      },
      codeB: {
        lines: rangeB,
        excerpt: getExcerpt(right.cleanedCode, rangeB)
      },
      normalizedTokens: left.normalizedTokens.slice(block.startA, block.startA + block.length)
    });
  }

  return sections.sort((a, b) => a.codeA.lines.start - b.codeA.lines.start);
}

function buildRiskReport(similarity, comparison, sections, transformations) {
  const riskLevel = classifyRisk(similarity);
  const evidence = [];

  if (similarity >= 70) {
    evidence.push("Overall token similarity is high enough to require manual review.");
  } else if (similarity >= 50) {
    evidence.push("Overall token similarity is moderate; review the matched sections before deciding.");
  } else {
    evidence.push("Overall token similarity is low, but isolated copied sections can still matter.");
  }

  if (comparison.sequenceScore >= 70) {
    evidence.push("A large amount of token order is preserved.");
  }

  if (comparison.frequencyScore >= 70) {
    evidence.push("Both submissions use a very similar normalized token vocabulary.");
  }

  if (sections.length > 0) {
    evidence.push(`${sections.length} matching section${sections.length === 1 ? "" : "s"} found for evidence review.`);
  }

  const suspiciousCount = transformations.filter((item) => item.type !== "none").length;

  if (suspiciousCount > 0) {
    evidence.push(`${suspiciousCount} suspicious transformation signal${suspiciousCount === 1 ? "" : "s"} detected.`);
  }

  return {
    riskLevel,
    summary: `${riskLevel} plagiarism risk based on normalized token similarity, sequence similarity, and matched code sections.`,
    evidence,
    recommendation:
      similarity >= 70
        ? "Review the highlighted matches and ask for an explanation of the shared structure."
        : "Use the matched sections as supporting evidence, not as a final plagiarism decision."
  };
}

function compareCppCode(codeA, codeB) {
  const left = getTokenProfile(codeA);
  const right = getTokenProfile(codeB);
  const comparison = compareTokens(left.normalizedTokens, right.normalizedTokens);
  const similarity = Number(comparison.similarity.toFixed(2));
  const matchingSections = findMatchingSections(left, right);
  const suspiciousTransformations = detectSuspiciousTransformations(left, right);
  const functionComparisons = compareFunctions(left, right);
  const riskLevel = classifyRisk(similarity);
  const confidence = classifyConfidence(similarity, riskLevel, suspiciousTransformations, matchingSections);

  return {
    similarity,
    label: classifySimilarity(similarity),
    riskReport: buildRiskReport(similarity, comparison, matchingSections, suspiciousTransformations),
    explanation: buildPlainEnglishExplanation(similarity, matchingSections, suspiciousTransformations, functionComparisons),
    confidence,
    functionComparisons,
    matchingSections,
    suspiciousTransformations,
    tokenCounts: {
      codeA: left.normalizedTokens.length,
      codeB: right.normalizedTokens.length
    },
    commonTokenCount: comparison.commonTokenCount,
    sequenceScore: Number(comparison.sequenceScore.toFixed(2)),
    frequencyScore: Number(comparison.frequencyScore.toFixed(2)),
    preview: {
      codeATokens: left.normalizedTokens.slice(0, 120),
      codeBTokens: right.normalizedTokens.slice(0, 120)
    }
  };
}

module.exports = {
  compareCppCode,
  getTokenProfile,
  classifySimilarity,
  classifyRisk,
  findMatchingSections,
  detectSuspiciousTransformations,
  compareFunctions,
  buildPlainEnglishExplanation,
  classifyConfidence
};
