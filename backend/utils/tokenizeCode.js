const TOKEN_PATTERN =
  /("(?:\\.|[^"\\])*")|('(?:\\.|[^'\\])*')|(\b0[xX][0-9a-fA-F]+\b|\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b)|([A-Za-z_]\w*)|(==|!=|<=|>=|\+\+|--|&&|\|\||<<|>>|->|::|\+=|-=|\*=|\/=|%=|&=|\|=|\^=|<<=|>>=)|([{}()[\];,.:?~!%^&*+\-=|<>/])/g;

function tokenizeCode(code) {
  const tokens = [];
  let match;
  let line = 1;
  let lineStart = 0;

  while ((match = TOKEN_PATTERN.exec(code)) !== null) {
    const value = match[0];
    const index = match.index;
    let type = "operator";

    while (lineStart <= index) {
      const newlineIndex = code.indexOf("\n", lineStart);
      if (newlineIndex === -1 || newlineIndex >= index) break;
      line += 1;
      lineStart = newlineIndex + 1;
    }

    if (match[1]) type = "string";
    else if (match[2]) type = "char";
    else if (match[3]) type = "number";
    else if (match[4]) type = "identifier";

    tokens.push({
      type,
      value,
      index,
      line,
      column: index - lineStart + 1
    });
  }

  return tokens;
}

module.exports = tokenizeCode;
