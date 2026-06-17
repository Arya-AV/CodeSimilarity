function removeComments(code) {
  let output = "";
  let i = 0;
  let state = "normal";

  while (i < code.length) {
    const current = code[i];
    const next = code[i + 1];

    if (state === "normal") {
      if (current === "/" && next === "/") {
        state = "lineComment";
        i += 2;
        continue;
      }

      if (current === "/" && next === "*") {
        state = "blockComment";
        i += 2;
        continue;
      }

      if (current === '"') {
        state = "string";
      } else if (current === "'") {
        state = "char";
      }

      output += current;
      i += 1;
      continue;
    }

    if (state === "lineComment") {
      if (current === "\n") {
        output += current;
        state = "normal";
      }
      i += 1;
      continue;
    }

    if (state === "blockComment") {
      if (current === "*" && next === "/") {
        state = "normal";
        i += 2;
      } else {
        if (current === "\n") output += "\n";
        i += 1;
      }
      continue;
    }

    if (state === "string") {
      output += current;
      if (current === "\\" && next) {
        output += next;
        i += 2;
        continue;
      }
      if (current === '"') state = "normal";
      i += 1;
      continue;
    }

    if (state === "char") {
      output += current;
      if (current === "\\" && next) {
        output += next;
        i += 2;
        continue;
      }
      if (current === "'") state = "normal";
      i += 1;
    }
  }

  return output;
}

module.exports = removeComments;
