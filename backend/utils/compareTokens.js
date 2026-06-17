function buildFrequency(tokens) {
  const frequency = new Map();

  for (const token of tokens) {
    frequency.set(token, (frequency.get(token) || 0) + 1);
  }

  return frequency;
}

function calculateFrequencyScore(tokensA, tokensB) {
  const freqA = buildFrequency(tokensA);
  const freqB = buildFrequency(tokensB);
  const allTokens = new Set([...freqA.keys(), ...freqB.keys()]);

  let intersection = 0;
  let union = 0;

  for (const token of allTokens) {
    const countA = freqA.get(token) || 0;
    const countB = freqB.get(token) || 0;
    intersection += Math.min(countA, countB);
    union += Math.max(countA, countB);
  }

  return {
    score: union === 0 ? 0 : (intersection / union) * 100,
    commonTokenCount: intersection
  };
}

function calculateLcsScore(tokensA, tokensB) {
  const previous = new Array(tokensB.length + 1).fill(0);
  const current = new Array(tokensB.length + 1).fill(0);

  for (let i = 1; i <= tokensA.length; i += 1) {
    for (let j = 1; j <= tokensB.length; j += 1) {
      if (tokensA[i - 1] === tokensB[j - 1]) {
        current[j] = previous[j - 1] + 1;
      } else {
        current[j] = Math.max(previous[j], current[j - 1]);
      }
    }

    for (let j = 0; j <= tokensB.length; j += 1) {
      previous[j] = current[j];
      current[j] = 0;
    }
  }

  const shortest = Math.min(tokensA.length, tokensB.length);
  return shortest === 0 ? 0 : (previous[tokensB.length] / shortest) * 100;
}

function compareTokens(tokensA, tokensB) {
  const frequency = calculateFrequencyScore(tokensA, tokensB);
  const sequenceScore = calculateLcsScore(tokensA, tokensB);

  return {
    similarity: frequency.score * 0.55 + sequenceScore * 0.45,
    frequencyScore: frequency.score,
    sequenceScore,
    commonTokenCount: frequency.commonTokenCount
  };
}

module.exports = compareTokens;
