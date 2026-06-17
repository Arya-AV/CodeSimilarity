const test = require("node:test");
const assert = require("node:assert/strict");

const removeComments = require("../utils/removeComments");
const tokenizeCode = require("../utils/tokenizeCode");
const { compareCppCode } = require("../src/services/similarityService");

test("removeComments preserves comment-like text inside strings", () => {
  const code = 'int x; // remove me\nstring url = "https://example.com"; /* remove */ int y;';

  assert.equal(
    removeComments(code),
    'int x; \nstring url = "https://example.com";  int y;'
  );
});

test("tokenizeCode recognizes common C++ operators", () => {
  const values = tokenizeCode("std::cout << value >= 10 && ok;").map((token) => token.value);

  assert.deepEqual(values, [
    "std",
    "::",
    "cout",
    "<<",
    "value",
    ">=",
    "10",
    "&&",
    "ok",
    ";"
  ]);
});

test("compareCppCode gives high similarity for variable renaming", () => {
  const first = "int main(){ int x; cin >> x; cout << x; }";
  const second = "int main(){ int number; cin >> number; cout << number; }";

  const result = compareCppCode(first, second);

  assert.equal(result.similarity, 100);
  assert.equal(result.label, "Very High");
  assert.equal(result.riskReport.riskLevel, "Critical");
  assert.ok(result.matchingSections.length > 0);
  assert.equal(result.confidence.label, "Likely copied");
  assert.ok(result.explanation.includes("similarity"));
});

test("compareCppCode detects for and while loop rewrites as similar", () => {
  const first = `
    int main() {
      int sum = 0;
      for (int i = 0; i < 10; i++) {
        sum += i;
      }
      cout << sum;
    }
  `;
  const second = `
    int main() {
      int total = 0;
      int index = 0;
      while (index < 10) {
        total += index;
        index++;
      }
      cout << total;
    }
  `;

  const result = compareCppCode(first, second);

  assert.ok(result.similarity >= 65);
  assert.ok(result.preview.codeATokens.includes("LOOP"));
  assert.ok(result.preview.codeBTokens.includes("LOOP"));
  assert.ok(result.riskReport.evidence.length > 0);
  assert.ok(result.suspiciousTransformations.some((item) => item.type === "loop-rewrite"));
});

test("compareCppCode detects for and do while loop rewrites as similar", () => {
  const first = `
    int main() {
      int sum = 0;
      for (int i = 0; i < 10; i++) {
        sum += i;
      }
      cout << sum;
    }
  `;
  const second = `
    int main() {
      int total = 0;
      int index = 0;
      do {
        total += index;
        index++;
      } while (index < 10);
      cout << total;
    }
  `;

  const result = compareCppCode(first, second);

  assert.ok(result.similarity >= 65);
  assert.ok(result.preview.codeATokens.includes("LOOP"));
  assert.ok(result.preview.codeBTokens.includes("LOOP"));
  assert.ok(result.matchingSections.length > 0);
  assert.ok(result.suspiciousTransformations.some((item) => item.type === "loop-rewrite"));
});

test("compareCppCode reports suspicious renaming and comment changes", () => {
  const first = `
    int main() {
      // original names
      int count = 3;
      int total = count + 10;
      cout << total;
    }
  `;
  const second = `
    int main() {
      int n = 4;
      int answer = n + 11;
      cout << answer;
    }
  `;

  const result = compareCppCode(first, second);
  const types = result.suspiciousTransformations.map((item) => item.type);

  assert.ok(types.includes("identifier-renaming"));
  assert.ok(types.includes("literal-change"));
  assert.ok(types.includes("comment-change"));
});

test("compareCppCode reports function-level similarity", () => {
  const first = `
    int addScore(int a, int b) {
      return a + b;
    }
    int main() {
      cout << addScore(2, 3);
    }
  `;
  const second = `
    int combine(int left, int right) {
      return left + right;
    }
    int main() {
      cout << combine(4, 5);
    }
  `;

  const result = compareCppCode(first, second);

  assert.ok(result.functionComparisons.length > 0);
  assert.ok(result.functionComparisons[0].similarity >= 50);
  assert.ok(result.explanation.includes("function-level"));
});

test("compareCppCode gives lower similarity for different logic", () => {
  const first = "int main(){ int a,b; cin >> a >> b; cout << a + b; }";
  const second = "int main(){ for(int i=0;i<10;i++){ cout << i; } }";

  const result = compareCppCode(first, second);

  assert.ok(result.similarity < 75);
});
