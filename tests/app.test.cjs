"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");
const JsonTools = require("../assets/json-core.js");

// A small DOM double tests UI state and clipboard branches, not browser layout or permissions.
function setup(clipboard) {
  const elements = new Map();
  function element(id) {
    if (!elements.has(id)) elements.set(id, {
      value: id === "indent" ? "2" : "", disabled: false, hidden: false,
      parentElement: { dataset: {} }, attributes: {}, handlers: {}, clientHeight: 300,
      addEventListener(name, handler) { this.handlers[name] = handler; },
      removeAttribute(name) { delete this.attributes[name]; },
      setAttribute(name, value) { this.attributes[name] = value; },
      focus() { this.focused = true; }, select() { this.selected = true; },
      setSelectionRange(start, end) { this.selection = [start, end]; }
    });
    return elements.get(id);
  }
  const context = { document: { getElementById: element }, JsonTools, navigator: { clipboard },
    window: { isSecureContext: true }, getComputedStyle: () => ({ lineHeight: "28" }), console };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../assets/app.js"), "utf8"), context);
  return { element, event: (id, name = "click", data = {}) => element(id).handlers[name](data),
    input(text) { element("input").value = text; element("input").handlers.input(); } };
}
test("输入、格式化、缩进、压缩、校验与清空交互", () => {
  const ui = setup();
  assert.equal(ui.element("copy").disabled, true);
  ui.input('{"数字":9007199254740993}');
  ui.event("format");
  assert.equal(ui.element("output").value, '{\n  "数字": 9007199254740993\n}');
  ui.element("indent").value = "4";
  ui.event("indent", "change");
  assert.match(ui.element("output").value, /\n {4}"/);
  ui.event("minify");
  assert.equal(ui.element("output").value, '{"数字":9007199254740993}');
  ui.event("validate");
  assert.match(ui.element("status").textContent, /校验通过/);
  ui.event("clear");
  assert.equal(ui.element("input").value, "");
  assert.equal(ui.element("output").value, "");
  assert.equal(ui.element("copy").disabled, true);
});
test("修改输入清除旧结果，非法输入可以定位", () => {
  const ui = setup();
  ui.input("{}"); ui.event("format");
  ui.input("[1,]");
  assert.equal(ui.element("output").value, "");
  assert.equal(ui.element("copy").disabled, true);
  ui.event("format");
  assert.equal(ui.element("input").attributes["aria-invalid"], "true");
  assert.equal(ui.element("locate").hidden, false);
  ui.event("locate");
  assert.deepEqual(ui.element("input").selection, [3, 4]);
  ui.input(""); ui.event("validate");
  assert.match(ui.element("status").textContent, /请输入/);
});
test("快捷键格式化", () => {
  const ui = setup(); let prevented = false;
  ui.input("[1]");
  ui.event("input", "keydown", { key: "Enter", ctrlKey: true, preventDefault() { prevented = true; } });
  assert.equal(prevented, true);
  assert.equal(ui.element("output").value, "[\n  1\n]");
});
test("复制成功反馈（模拟剪贴板）", async () => {
  let copied;
  const ui = setup({ writeText: async text => { copied = text; } });
  ui.input("true"); ui.event("format"); await ui.event("copy");
  assert.equal(copied, "true");
  assert.match(ui.element("status").textContent, /已复制/);
});
test("剪贴板不可用或拒绝时提供手动复制", async () => {
  for (const clipboard of [undefined, { writeText: async () => { throw new Error("Denied"); } }]) {
    const ui = setup(clipboard);
    ui.input("{}"); ui.event("format"); await ui.event("copy");
    assert.equal(ui.element("output").selected, true);
    assert.match(ui.element("status").textContent, /未允许自动复制/);
    assert.equal(ui.element("copy").disabled, false);
  }
});
test("异步复制完成不会覆盖清空后的反馈", async () => {
  let resolve;
  const ui = setup({ writeText: () => new Promise(done => { resolve = done; }) });
  ui.input("{}"); ui.event("format");
  const copying = ui.event("copy");
  ui.event("clear"); resolve(); await copying;
  assert.match(ui.element("status").textContent, /已清空/);
  assert.equal(ui.element("copy").disabled, true);
});
