/* Preserve lexemes: never convert JSON numbers into JavaScript Numbers. */
(function (root) {
  "use strict";

  class JsonSyntaxError extends SyntaxError {
    constructor(message, source, offset) {
      const lines = source.slice(0, offset).split(/\r\n|\r|\n/);
      const line = lines.length;
      const column = Array.from(lines[lines.length - 1]).length + 1;
      super(`${message}（第 ${line} 行，第 ${column} 列）`);
      this.name = "JsonSyntaxError";
      this.offset = offset;
      this.line = line;
      this.column = column;
    }
  }

  function tokenize(source) {
    const tokens = [];
    const number = /-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?/y;
    const fail = (message, offset) => { throw new JsonSyntaxError(message, source, offset); };
    let i = 0;
    while (i < source.length) {
      const ch = source[i];
      if (ch === " " || ch === "\t" || ch === "\r" || ch === "\n") { i++; continue; }
      const start = i;
      let type;
      if ('{}[]:,'.includes(ch)) { type = ch; i++; }
      else if (ch === '"') {
        type = "string";
        i++;
        while (i < source.length && source[i] !== '"') {
          if (source.charCodeAt(i) < 0x20) fail("字符串中存在未转义的控制字符", i);
          if (source[i] === "\\") {
            i++;
            if (i >= source.length) fail("转义序列不完整", i);
            if (source[i] === "u") {
              for (let n = 1; n <= 4; n++) {
                if (i + n >= source.length || !/[0-9a-fA-F]/.test(source[i + n])) {
                  fail("Unicode 转义需要 4 位十六进制数字", i + n);
                }
              }
              i += 5;
              continue;
            }
            if (!'"\\/bfnrt'.includes(source[i])) fail("无效的字符串转义", i);
          }
          i++;
        }
        if (i >= source.length) fail("字符串缺少结束双引号", i);
        i++;
      } else if (ch === "-" || /[0-9]/.test(ch)) {
        type = "number";
        number.lastIndex = i;
        const match = number.exec(source);
        if (!match) fail("无效的数字", i);
        i = number.lastIndex;
      } else {
        const literal = ["true", "false", "null"].find(value => source.startsWith(value, i));
        if (!literal) fail("此处不是合法的 JSON 字符；字符串和键名须使用双引号", i);
        type = "literal";
        i += literal.length;
      }
      tokens.push({ type, raw: source.slice(start, i), offset: start });
    }
    return tokens;
  }

  function parse(source) {
    if (typeof source !== "string") throw new TypeError("JSON 输入必须是字符串");
    const tokens = tokenize(source);
    if (!tokens.length) throw new JsonSyntaxError("请输入 JSON 内容", source, source.length);
    // An explicit stack also handles deeply nested input without call-stack recursion.
    const stack = [{ type: "root", state: "value" }];
    const fail = (message, token) => { throw new JsonSyntaxError(message, source, token ? token.offset : source.length); };
    function value(token, frame) {
      if (!["{", "[", "string", "number", "literal"].includes(token.type)) fail("此处需要一个 JSON 值", token);
      frame.state = frame.type === "root" ? "done" : "commaOrEnd";
      if (token.type === "{") stack.push({ type: "object", state: "keyOrEnd" });
      if (token.type === "[") stack.push({ type: "array", state: "valueOrEnd" });
    }
    for (const token of tokens) {
      const frame = stack[stack.length - 1];
      const close = frame.type === "object" ? "}" : "]";
      switch (frame.state) {
        case "done": fail("根值后存在多余内容", token); break;
        case "keyOrEnd":
          if (token.type === "}") { stack.pop(); break; }
          // fall through: an object key must be a string.
        case "key":
          if (token.type !== "string") fail("此处需要双引号包围的键名，不允许尾随逗号", token);
          frame.state = "colon";
          break;
        case "colon":
          if (token.type !== ":") fail("键名后缺少冒号", token);
          frame.state = "value";
          break;
        case "valueOrEnd":
          if (token.type === "]") { stack.pop(); break; }
          // fall through: a nonempty array begins with a value.
        case "value": value(token, frame); break;
        case "commaOrEnd":
          if (token.type === close) stack.pop();
          else if (token.type === ",") frame.state = frame.type === "object" ? "key" : "value";
          else fail(`此处需要逗号或 ${close}`, token);
          break;
      }
    }
    if (stack.length !== 1 || stack[0].state !== "done") fail("JSON 尚未结束，请检查缺少的值、引号或括号");
    return tokens;
  }

  function format(source, indent = 2) {
    if (indent !== 2 && indent !== 4) throw new RangeError("缩进只能是 2 或 4 空格");
    const tokens = parse(source);
    const parts = [];
    let depth = 0;
    const newline = () => parts.push("\n", " ".repeat(depth * indent));
    for (let i = 0; i < tokens.length; i++) {
      const token = tokens[i];
      if (token.type === "{" || token.type === "[") {
        parts.push(token.raw);
        if (tokens[i + 1].type === (token.type === "{" ? "}" : "]")) parts.push(tokens[++i].raw);
        else { depth++; newline(); }
      } else if (token.type === "}" || token.type === "]") {
        depth--; newline(); parts.push(token.raw);
      } else if (token.type === ",") { parts.push(","); newline(); }
      else if (token.type === ":") parts.push(": ");
      else parts.push(token.raw);
    }
    return parts.join("");
  }

  function minify(source) { return parse(source).map(token => token.raw).join(""); }
  function validate(source) { parse(source); return true; }
  const api = Object.freeze({ format, minify, validate, JsonSyntaxError });
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.JsonTools = api;
})(globalThis);
