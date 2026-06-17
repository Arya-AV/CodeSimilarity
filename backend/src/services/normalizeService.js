const removeComments = require("../../utils/removeComments");

const CPP_KEYWORDS = new Set([
  "alignas", "alignof", "and", "and_eq", "asm", "auto", "bitand", "bitor",
  "bool", "break", "case", "catch", "char", "char8_t", "char16_t", "char32_t",
  "class", "compl", "concept", "const", "consteval", "constexpr", "constinit",
  "const_cast", "continue", "co_await", "co_return", "co_yield", "decltype",
  "default", "delete", "do", "double", "dynamic_cast", "else", "enum",
  "explicit", "export", "extern", "false", "float", "for", "friend", "goto",
  "if", "inline", "int", "long", "mutable", "namespace", "new", "noexcept",
  "not", "not_eq", "nullptr", "operator", "or", "or_eq", "private",
  "protected", "public", "register", "reinterpret_cast", "requires", "return",
  "short", "signed", "sizeof", "static", "static_assert", "static_cast",
  "struct", "switch", "template", "this", "thread_local", "throw", "true",
  "try", "typedef", "typeid", "typename", "union", "unsigned", "using",
  "virtual", "void", "volatile", "wchar_t", "while", "xor", "xor_eq",
  "include", "define", "ifdef", "ifndef", "endif", "pragma"
]);

const COMMON_TYPES_AND_STL = new Set([
  "std", "cin", "cout", "cerr", "clog", "endl", "vector", "string", "map",
  "unordered_map", "set", "unordered_set", "queue", "deque", "stack",
  "priority_queue", "pair", "tuple", "array", "list", "sort", "min", "max",
  "swap", "begin", "end", "push_back", "pop_back", "size", "empty", "insert",
  "erase", "find", "lower_bound", "upper_bound", "ios", "sync_with_stdio",
  "tie", "main"
]);

const LOOP_KEYWORDS = new Set(["for", "while", "do"]);

function normalizeCode(code) {
  return removeComments(code)
    .replace(/#\s*include\s*<[^>]+>/g, "#include <HEADER>")
    .replace(/#\s*include\s*"[^"]+"/g, '#include "HEADER"')
    .replace(/[ \t]+/g, " ")
    .replace(/\r\n/g, "\n")
    .trim();
}

function classifyIdentifier(value) {
  if (LOOP_KEYWORDS.has(value)) {
    return "LOOP";
  }

  if (CPP_KEYWORDS.has(value) || COMMON_TYPES_AND_STL.has(value)) {
    return value;
  }

  return "IDENT";
}

function normalizeToken(token) {
  if (token.type === "identifier") {
    return classifyIdentifier(token.value);
  }

  if (token.type === "number") {
    return "NUMBER";
  }

  if (token.type === "string") {
    return "STRING";
  }

  if (token.type === "char") {
    return "CHAR";
  }

  return token.value;
}

module.exports = {
  CPP_KEYWORDS,
  COMMON_TYPES_AND_STL,
  LOOP_KEYWORDS,
  normalizeCode,
  normalizeToken
};
