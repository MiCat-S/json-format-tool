(function () {
  "use strict";
  const input = document.getElementById("input");
  const output = document.getElementById("output");
  const indent = document.getElementById("indent");
  const copy = document.getElementById("copy");
  const locate = document.getElementById("locate");
  const status = document.getElementById("status");
  let errorOffset = null;
  let outputMode = null;
  let revision = 0;

  function feedback(message, kind = "neutral") {
    status.textContent = message;
    status.parentElement.dataset.kind = kind;
  }
  function counts() {
    document.getElementById("input-count").textContent = `${Array.from(input.value).length.toLocaleString("zh-CN")} 字符`;
    document.getElementById("output-count").textContent = `${Array.from(output.value).length.toLocaleString("zh-CN")} 字符`;
    copy.disabled = !output.value;
  }
  function resetError() {
    errorOffset = null;
    locate.hidden = true;
    input.removeAttribute("aria-invalid");
  }
  function run(mode) {
    revision++;
    resetError();
    try {
      if (mode === "validate") {
        JsonTools.validate(input.value);
        feedback("校验通过：JSON 语法正确。", "success");
      } else {
        output.value = mode === "format" ? JsonTools.format(input.value, Number(indent.value)) : JsonTools.minify(input.value);
        outputMode = mode;
        feedback(mode === "format" ? `格式化完成，使用 ${indent.value} 空格缩进。` : "压缩完成，已移除字符串外的空白。", "success");
      }
    } catch (error) {
      output.value = "";
      outputMode = null;
      if (error instanceof JsonTools.JsonSyntaxError) {
        feedback(error.message, "error");
        errorOffset = error.offset;
        locate.hidden = false;
        input.setAttribute("aria-invalid", "true");
      } else {
        feedback("处理失败，内容可能超出浏览器可用资源。请减小输入后重试。", "error");
        console.error("JSON 处理失败：", error.name);
      }
    }
    counts();
  }
  for (const mode of ["format", "minify", "validate"]) {
    document.getElementById(mode).addEventListener("click", () => run(mode));
  }
  input.addEventListener("input", () => {
    revision++;
    resetError();
    output.value = "";
    outputMode = null;
    counts();
    feedback(input.value ? "输入已更新，请格式化、压缩或校验。" : "准备就绪，请输入 JSON。");
  });
  input.addEventListener("keydown", event => {
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey) && !event.isComposing) {
      event.preventDefault();
      run("format");
    }
  });
  indent.addEventListener("change", () => {
    revision++;
    if (outputMode === "format") run("format");
    else feedback(`已选择 ${indent.value} 空格缩进，下次格式化时生效。`);
  });
  document.getElementById("clear").addEventListener("click", () => {
    revision++;
    input.value = "";
    output.value = "";
    outputMode = null;
    resetError();
    counts();
    feedback("已清空输入和结果。");
    input.focus();
  });
  locate.addEventListener("click", () => {
    if (errorOffset === null) return;
    input.focus();
    const width = input.value.codePointAt(errorOffset) > 0xffff ? 2 : 1;
    input.setSelectionRange(errorOffset, Math.min(errorOffset + width, input.value.length));
    const line = input.value.slice(0, errorOffset).split("\n").length - 1;
    const lineHeight = parseFloat(getComputedStyle(input).lineHeight);
    input.scrollTop = Math.max(0, line * lineHeight - input.clientHeight / 2);
  });
  copy.addEventListener("click", async () => {
    if (!output.value) return;
    const text = output.value;
    const currentRevision = revision;
    copy.disabled = true;
    try {
      if (!navigator.clipboard || !window.isSecureContext) throw new Error("ClipboardUnavailable");
      await navigator.clipboard.writeText(text);
      if (revision === currentRevision) feedback("已复制到剪贴板。", "success");
    } catch {
      if (revision === currentRevision) {
        output.focus();
        output.select();
        feedback("浏览器未允许自动复制，已选中结果。请按 Ctrl / ⌘ + C，手机上请长按复制。");
      }
    } finally {
      copy.disabled = !output.value;
    }
  });
  counts();
})();
