const h = React.createElement;

const starterA = `#include <bits/stdc++.h>
using namespace std;

int main() {
    int n;
    cin >> n;
    vector<int> values(n);
    for (int i = 0; i < n; i++) {
        cin >> values[i];
    }
    sort(values.begin(), values.end());
    cout << values[n - 1] << endl;
    return 0;
}`;

const starterB = `#include <iostream>
#include <vector>
#include <algorithm>
using namespace std;

int main() {
    int size;
    cin >> size;
    vector<int> nums(size);
    int index = 0;
    while (index < size) {
        cin >> nums[index];
        index++;
    }
    sort(nums.begin(), nums.end());
    cout << nums[size - 1] << "\\n";
}`;

function formatPercent(value) {
  return `${Number(value || 0).toFixed(2)}%`;
}

function lineLabel(lines) {
  if (!lines || !lines.start) return "lines --";
  return lines.start === lines.end ? `line ${lines.start}` : `lines ${lines.start}-${lines.end}`;
}

function readFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener("load", () => resolve({ name: file.name, code: String(reader.result || "") }));
    reader.addEventListener("error", () => reject(reader.error));
    reader.readAsText(file);
  });
}

async function comparePair(codeA, codeB) {
  const response = await fetch("/api/similarity", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ codeA, codeB })
  });
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || "Comparison failed");
  }

  return data;
}

function getHighlightedLines(sections, side) {
  const lines = new Set();

  for (const section of sections || []) {
    const range = section[side] && section[side].lines;
    if (!range) continue;
    for (let line = range.start; line <= range.end; line += 1) {
      lines.add(line);
    }
  }

  return lines;
}

function CodeHighlighter({ code, sections, side }) {
  const highlighted = getHighlightedLines(sections, side);
  const lines = code.split("\n");

  return h(
    "pre",
    { className: "code-highlight" },
    lines.map((line, index) => {
      const lineNumber = index + 1;
      const isHighlighted = highlighted.has(lineNumber);

      return h(
        "span",
        {
          key: lineNumber,
          className: isHighlighted ? "code-line is-highlighted" : "code-line"
        },
        h("span", { className: "line-number" }, String(lineNumber).padStart(3, " ")),
        h("span", { className: "line-source" }, line || " ")
      );
    })
  );
}

function MetricCard({ label, value }) {
  return h("div", { className: "metric-card" }, h("span", null, label), h("strong", null, value));
}

function SectionTitle({ title, meta }) {
  return h("div", { className: "section-title" }, h("h2", null, title), h("span", null, meta));
}

function RiskReport({ result }) {
  if (!result) return null;

  return h(
    "section",
    { className: "risk-report" },
    h(
      "div",
      null,
      h("span", null, "Plagiarism Risk"),
      h("strong", null, result.riskReport.riskLevel),
      h("p", null, result.riskReport.summary)
    ),
    h(
      "ul",
      null,
      result.riskReport.evidence.map((item) => h("li", { key: item }, item))
    ),
    h("p", { id: "riskRecommendation" }, result.riskReport.recommendation)
  );
}

function ConfidenceBadge({ confidence }) {
  if (!confidence) return null;

  return h(
    "section",
    { className: `confidence-card tone-${confidence.tone}` },
    h("span", null, "Confidence"),
    h("strong", null, confidence.label),
    h("p", null, confidence.detail)
  );
}

function Explanation({ result }) {
  if (!result) return null;

  return h(
    "section",
    { className: "explanation" },
    h("span", null, "Plain English Explanation"),
    h("p", null, result.explanation)
  );
}

function Transformations({ items = [] }) {
  const signals = items.filter((item) => item.type !== "none");

  return h(
    "section",
    { className: "transformations" },
    h(SectionTitle, {
      title: "Suspicious Transformations",
      meta: signals.length ? `${signals.length} signals` : "No suspicious signals"
    }),
    h(
      "div",
      { className: "transformation-list" },
      items.map((item, index) =>
        h(
          "article",
          { key: `${item.type}-${index}`, className: `transformation-card severity-${item.severity.toLowerCase()}` },
          h("header", null, h("strong", null, item.title), h("span", null, item.severity)),
          h("p", null, item.detail),
          h("p", { className: "transformation-evidence" }, item.evidence)
        )
      )
    )
  );
}

function MatchingSections({ sections = [] }) {
  return h(
    "section",
    { className: "matches" },
    h(SectionTitle, {
      title: "Matching Sections",
      meta: sections.length ? `${sections.length} sections` : "No strong matches"
    }),
    h(
      "div",
      { className: "match-list" },
      sections.map((section) =>
        h(
          "article",
          { key: section.id, className: "match-card" },
          h(
            "header",
            null,
            h("span", null, `Match ${section.id}`),
            h("span", null, `${section.tokenCount} normalized tokens`)
          ),
          h(
            "div",
            { className: "match-grid" },
            h(
              "div",
              null,
              h("h3", null, `Code A ${lineLabel(section.codeA.lines)}`),
              h("pre", null, section.codeA.excerpt || "(no excerpt)")
            ),
            h(
              "div",
              null,
              h("h3", null, `Code B ${lineLabel(section.codeB.lines)}`),
              h("pre", null, section.codeB.excerpt || "(no excerpt)")
            )
          ),
          h("div", { className: "token-strip" }, section.normalizedTokens.join(" "))
        )
      )
    )
  );
}

function FunctionSimilarity({ comparisons = [] }) {
  return h(
    "section",
    { className: "function-panel" },
    h(SectionTitle, {
      title: "Function-Level Similarity",
      meta: comparisons.length ? `${comparisons.length} closest pairs` : "No functions found"
    }),
    h(
      "div",
      { className: "function-list" },
      comparisons.map((item, index) =>
        h(
          "article",
          { key: `${item.codeA.name}-${item.codeB.name}-${index}`, className: "function-card" },
          h(
            "header",
            null,
            h("strong", null, `${item.codeA.name} -> ${item.codeB.name}`),
            h("span", null, formatPercent(item.similarity))
          ),
          h(
            "p",
            null,
            `A ${lineLabel(item.codeA.lines)} compared with B ${lineLabel(item.codeB.lines)}. Sequence ${formatPercent(
              item.sequenceScore
            )}, frequency ${formatPercent(item.frequencyScore)}.`
          )
        )
      )
    )
  );
}

function HighlightPanel({ codeA, codeB, result }) {
  if (!result) return null;

  return h(
    "section",
    { className: "highlight-panel" },
    h(SectionTitle, { title: "Side-by-Side Highlights", meta: "Matched lines marked" }),
    h(
      "div",
      { className: "highlight-grid" },
      h("div", null, h("h3", null, "Code A"), h(CodeHighlighter, { code: codeA, sections: result.matchingSections, side: "codeA" })),
      h("div", null, h("h3", null, "Code B"), h(CodeHighlighter, { code: codeB, sections: result.matchingSections, side: "codeB" }))
    )
  );
}

function TokenPreview({ result }) {
  if (!result) return null;

  return h(
    "section",
    { className: "token-preview" },
    h("div", null, h("h2", null, "Normalized A"), h("pre", null, result.preview.codeATokens.join(" "))),
    h("div", null, h("h2", null, "Normalized B"), h("pre", null, result.preview.codeBTokens.join(" ")))
  );
}

function BatchPanel({ onPickFiles, batchResults, batchStatus }) {
  return h(
    "section",
    { className: "batch-panel" },
    h(
      "div",
      { className: "batch-head" },
      h(SectionTitle, {
        title: "Batch Comparison",
        meta: batchStatus || (batchResults.length ? `${batchResults.length} pairs checked` : "No batch results")
      }),
      h("input", { type: "file", multiple: true, accept: ".cpp,.cc,.cxx,.h,.hpp,.txt", onChange: onPickFiles })
    ),
    h(
      "div",
      { className: "batch-list" },
      batchResults.map((item) =>
        h(
          "article",
          { key: `${item.fileA}-${item.fileB}`, className: `batch-card tone-${item.result.confidence.tone}` },
          h("header", null, h("strong", null, `${item.fileA} -> ${item.fileB}`), h("span", null, formatPercent(item.result.similarity))),
          h("p", null, `${item.result.confidence.label}: ${item.result.riskReport.riskLevel} risk`),
          h("small", null, item.result.explanation)
        )
      )
    )
  );
}

function ViewTabs({ activeView, onChange }) {
  const tabs = [
    ["review", "Review"],
    ["evidence", "Evidence"],
    ["functions", "Functions"],
    ["batch", "Batch"],
    ["tokens", "Tokens"]
  ];

  return h(
    "nav",
    { className: "view-tabs", "aria-label": "Result views" },
    tabs.map(([id, label]) =>
      h(
        "button",
        {
          key: id,
          type: "button",
          className: activeView === id ? "is-active" : "",
          onClick: () => onChange(id)
        },
        label
      )
    )
  );
}

function ResultView({ activeView, result, codeA, codeB, onPickFiles, batchResults, batchStatus }) {
  if (!result) return null;

  if (activeView === "review") {
    return h(
      "div",
      { className: "view-panel" },
      h("div", { className: "insight-grid" }, h(ConfidenceBadge, { confidence: result.confidence }), h(Explanation, { result })),
      h(RiskReport, { result }),
      h(Transformations, { items: result.suspiciousTransformations })
    );
  }

  if (activeView === "evidence") {
    return h(
      "div",
      { className: "view-panel" },
      h(HighlightPanel, { codeA, codeB, result }),
      h(MatchingSections, { sections: result.matchingSections })
    );
  }

  if (activeView === "functions") {
    return h("div", { className: "view-panel" }, h(FunctionSimilarity, { comparisons: result.functionComparisons }));
  }

  if (activeView === "batch") {
    return h("div", { className: "view-panel" }, h(BatchPanel, { onPickFiles, batchResults, batchStatus }));
  }

  return h("div", { className: "view-panel" }, h(TokenPreview, { result }));
}

function buildReportHtml(result, codeA, codeB) {
  const sectionHtml = (result.matchingSections || [])
    .map(
      (section) => `
        <h3>Match ${section.id}</h3>
        <p>${section.tokenCount} normalized tokens</p>
        <pre>${escapeHtml(section.codeA.excerpt)}</pre>
        <pre>${escapeHtml(section.codeB.excerpt)}</pre>
      `
    )
    .join("");

  return `<!doctype html>
    <html>
      <head>
        <title>Code Similarity Report</title>
        <style>
          body { font-family: Arial, sans-serif; margin: 32px; color: #17201c; }
          pre { white-space: pre-wrap; border: 1px solid #d9dfd6; padding: 10px; }
        </style>
      </head>
      <body>
        <h1>Code Similarity Report</h1>
        <h2>${formatPercent(result.similarity)} - ${escapeHtml(result.confidence.label)}</h2>
        <p>${escapeHtml(result.explanation)}</p>
        <h2>Risk</h2>
        <p>${escapeHtml(result.riskReport.summary)}</p>
        <h2>Matching Sections</h2>
        ${sectionHtml || "<p>No strong matching sections.</p>"}
        <h2>Code A</h2>
        <pre>${escapeHtml(codeA)}</pre>
        <h2>Code B</h2>
        <pre>${escapeHtml(codeB)}</pre>
      </body>
    </html>`;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function App() {
  const [codeA, setCodeA] = React.useState(starterA);
  const [codeB, setCodeB] = React.useState(starterB);
  const [result, setResult] = React.useState(null);
  const [error, setError] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [batchResults, setBatchResults] = React.useState([]);
  const [batchStatus, setBatchStatus] = React.useState("");
  const [activeView, setActiveView] = React.useState("review");
  const [editorsOpen, setEditorsOpen] = React.useState(true);

  async function handleCompare() {
    setLoading(true);
    setError("");

    try {
      setResult(await comparePair(codeA, codeB));
    } catch (caught) {
      setError(caught.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleSingleFile(event, setter) {
    const [file] = event.target.files;
    if (!file) return;
    const loaded = await readFile(file);
    setter(loaded.code);
  }

  async function handleBatchFiles(event) {
    const files = [...event.target.files];
    if (files.length < 2) {
      setBatchStatus("Pick at least two files");
      setBatchResults([]);
      return;
    }

    setBatchStatus(`Reading ${files.length} files`);
    setBatchResults([]);

    try {
      const loadedFiles = await Promise.all(files.map(readFile));
      const pairs = [];

      for (let i = 0; i < loadedFiles.length; i += 1) {
        for (let j = i + 1; j < loadedFiles.length; j += 1) {
          setBatchStatus(`Checking ${loadedFiles[i].name} -> ${loadedFiles[j].name}`);
          const pairResult = await comparePair(loadedFiles[i].code, loadedFiles[j].code);
          pairs.push({
            fileA: loadedFiles[i].name,
            fileB: loadedFiles[j].name,
            result: pairResult
          });
        }
      }

      setBatchResults(pairs.sort((a, b) => b.result.similarity - a.result.similarity));
      setBatchStatus(`${pairs.length} pairs checked`);
    } catch (caught) {
      setBatchStatus(caught.message);
    }
  }

  function exportJson() {
    if (!result) return;
    const payload = JSON.stringify({ result, codeA, codeB, exportedAt: new Date().toISOString() }, null, 2);
    const url = URL.createObjectURL(new Blob([payload], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "code-similarity-report.json";
    link.click();
    URL.revokeObjectURL(url);
  }

  function exportPdf() {
    if (!result) return;
    const reportWindow = window.open("", "_blank");
    reportWindow.document.write(buildReportHtml(result, codeA, codeB));
    reportWindow.document.close();
    reportWindow.focus();
    reportWindow.print();
  }

  React.useEffect(() => {
    handleCompare();
  }, []);

  return h(
    "main",
    { className: "app-shell" },
    h(
      "section",
      { className: "workspace", "aria-label": "C++ similarity checker" },
      h(
        "header",
        { className: "topbar" },
        h("div", null, h("p", { className: "eyebrow" }, "C++ plagiarism helper"), h("h1", null, "Code Similarity Checker")),
        h(
          "div",
          { className: "top-actions" },
          h("button", { type: "button", onClick: exportJson, disabled: !result }, "Export JSON"),
          h("button", { type: "button", onClick: exportPdf, disabled: !result }, "Export PDF"),
          h("button", { type: "button", className: "ghost-button", onClick: () => setEditorsOpen(!editorsOpen) }, editorsOpen ? "Hide Editors" : "Show Editors"),
          h("button", { type: "button", onClick: handleCompare, disabled: loading }, loading ? "Checking" : "Compare")
        )
      ),
      editorsOpen
        ? h(
            "section",
            { className: "editor-grid" },
            h(
              "label",
              { className: "editor-panel" },
              h("span", null, "Code A"),
              h("input", { type: "file", accept: ".cpp,.cc,.cxx,.h,.hpp,.txt", onChange: (event) => handleSingleFile(event, setCodeA) }),
              h("textarea", { value: codeA, spellCheck: false, onChange: (event) => setCodeA(event.target.value) })
            ),
            h(
              "label",
              { className: "editor-panel" },
              h("span", null, "Code B"),
              h("input", { type: "file", accept: ".cpp,.cc,.cxx,.h,.hpp,.txt", onChange: (event) => handleSingleFile(event, setCodeB) }),
              h("textarea", { value: codeB, spellCheck: false, onChange: (event) => setCodeB(event.target.value) })
            )
          )
        : h(
            "section",
            { className: "editor-collapsed" },
            h("span", null, `${codeA.split("\n").length} lines in Code A`),
            h("span", null, `${codeB.split("\n").length} lines in Code B`),
            h("button", { type: "button", onClick: () => setEditorsOpen(true) }, "Edit Code")
          ),
      error ? h("section", { className: "error-panel" }, error) : null,
      result
        ? h(
            React.Fragment,
            null,
            h(
              "section",
              { className: "results", "aria-live": "polite" },
              h("div", { className: "score-block" }, h("span", { id: "score" }, formatPercent(result.similarity)), h("strong", null, `${result.label} similarity`)),
              h(
                "div",
                { className: "metrics" },
                h(MetricCard, { label: "Frequency", value: formatPercent(result.frequencyScore) }),
                h(MetricCard, { label: "Sequence", value: formatPercent(result.sequenceScore) }),
                h(MetricCard, { label: "Common tokens", value: String(result.commonTokenCount) })
              )
            ),
            h(ViewTabs, { activeView, onChange: setActiveView }),
            h(ResultView, { activeView, result, codeA, codeB, onPickFiles: handleBatchFiles, batchResults, batchStatus })
          )
        : null
    )
  );
}

ReactDOM.createRoot(document.querySelector("#root")).render(h(App));
