"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { format, minify, validate, JsonSyntaxError } = require("../assets/json-core.js");

test("有效 JSON：2 空格和 4 空格缩进", () => {
  assert.equal(format('{"a":1,"b":[true,null]}'), '{\n  "a": 1,\n  "b": [\n    true,\n    null\n  ]\n}');
  assert.equal(format('{"a":1}', 4), '{\n    "a": 1\n}');
  assert.throws(() => format("{}", 3), RangeError);
});
test("嵌套结构与空容器", () => {
  const input = '{"items":[{},[],{"x":[false,null,{"y":"中文"}]}]}';
  assert.equal(minify(format(input)), input);
  assert.deepEqual(JSON.parse(format(input)), JSON.parse(input));
  assert.equal(format("{}"), "{}");
  assert.equal(format("[]"), "[]");
});
test("所有顶层 JSON 类型", () => {
  for (const input of ['"中文"', "12", "-0", "true", "false", "null", "[]", "{}"]) {
    assert.equal(validate(input), true);
    assert.equal(format(input), input);
  }
});
test("长整数、小数、指数及负零逐字保留", () => {
  const input = '{"id":900719925474099312345678901234567890,"negative":-9223372036854775809,"decimal":1.23000000000000000001,"exp":1E+999,"zero":-0,"tiny":1e-9999}';
  assert.equal(minify(format(input, 4)), input);
});
test("字符串空白、中文、emoji、转义形式逐字保留", () => {
  const input = String.raw`{"中文":"你好 🌏","text":"  a  b ","esc":"\u4e2d\n\t\r\b\f\/\\\"","syntax":"{ [ : , ] }","surrogate":"\ud800"}`;
  assert.equal(minify(format(input)), input);
  assert.equal(minify(' \t\r\n[ " a b " , "中 文" ] '), '[" a b ","中 文"]');
});
test("重复键、数字键顺序及 __proto__ 保留", () => {
  const input = '{"10":1,"2":2,"a":1,"a":2,"__proto__":{"safe":true}}';
  assert.equal(minify(format(input)), input);
  assert.equal({}.safe, undefined);
});
test("空输入和 JSON 空白输入", () => {
  for (const input of ["", " ", "\t\r\n "]) {
    assert.throws(() => validate(input), error => error instanceof JsonSyntaxError && error.message.includes("请输入"));
  }
});
const invalid = [
  '{"a":}', '{a:1}', "{'a':1}", '{"a" 1}', '{"a":1,}', "[1,]", "[1 2]",
  "[1,,2]", "[}", "{]", "{", "[", '{"a":', "[true", "true false", "{}[]",
  "undefined", "NaN", "Infinity", "-Infinity", "+1", "01", "-01", ".1", "1.", "1e", "1e+", "--1",
  '"abc', '"abc\\', '"a\nb"', '"a\tb"', '"\u0000"', String.raw`"\x41"`, String.raw`"\u123"`,
  String.raw`"\u12xz"`, "/* comment */{}", "// comment\n{}", "\uFEFF{}", "\u00a0{}", "True"
];
for (const input of invalid) {
  test(`拒绝非法 JSON：${JSON.stringify(input)}`, () => {
    assert.throws(() => JSON.parse(input), SyntaxError);
    for (const operation of [validate, format, minify]) {
      assert.throws(() => operation(input), error => error instanceof JsonSyntaxError && error.offset >= 0 && error.offset <= input.length);
    }
  });
}
test("错误位置：LF、CRLF、CR 与 emoji 列号", () => {
  for (const newline of ["\n", "\r\n", "\r"]) {
    const input = `{${newline}  "a": }`;
    assert.throws(() => validate(input), error => error.line === 2 && error.column === 8 && input[error.offset] === "}");
  }
  assert.throws(() => validate('["😀",]'), error => error.column === 6 && error.offset === 6);
  assert.throws(() => validate('{"a":'), error => error.offset === 5 && error.column === 6);
});
test("深层嵌套校验与压缩不依赖调用栈", () => {
  const input = "[".repeat(12000) + "0" + "]".repeat(12000);
  assert.equal(validate(input), true);
  assert.equal(minify(input), input);
  const moderate = "[".repeat(100) + "0" + "]".repeat(100);
  assert.equal(minify(format(moderate, 4)), moderate);
});
test("500 个确定性生成样本：解析一致且格式化幂等", () => {
  let seed = 731;
  function random() { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 2 ** 32; }
  function value(depth = 0) {
    const scalars = [null, true, false, random() * 100 - 50, '中文🌏\n"\\\t', ""];
    const choice = Math.floor(random() * (depth < 4 ? 8 : 6));
    if (choice < 6) return scalars[choice];
    if (choice === 6) return Array.from({ length: Math.floor(random() * 5) }, () => value(depth + 1));
    return Object.fromEntries(Array.from({ length: Math.floor(random() * 5) }, (_, i) => [`键${i}`, value(depth + 1)]));
  }
  for (let i = 0; i < 500; i++) {
    const original = value();
    const source = JSON.stringify(original);
    const pretty = format(source, i % 2 ? 2 : 4);
    assert.deepEqual(JSON.parse(pretty), original);
    assert.equal(minify(pretty), source);
    assert.equal(format(pretty), format(source));
  }
});
