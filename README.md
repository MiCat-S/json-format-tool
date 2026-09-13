# JSON 格式化工具

简体中文的纯前端 JSON 工具。使用 HTML、CSS 和原生 JavaScript，无运行时依赖，无构建步骤，可直接打开或部署到 GitHub Pages。

- 在线使用：[JSON 格式化工具](https://micat-s.github.io/json-format-tool/)
- 源码仓库：[MiCat-S/json-format-tool](https://github.com/MiCat-S/json-format-tool)

## 功能

- 格式化：支持 2 空格、4 空格缩进；已有格式化结果随缩进选择更新。
- 压缩：仅移除字符串以外的 JSON 空白。
- 语法校验：检查对象、数组、字符串、数字、布尔值和 `null`，支持顶层标量。
- 错误提示：显示行、列，点击“定位错误”选中错误字符；缺失内容定位到文本末尾。
- 复制结果、清空输入及结果、字符计数、Ctrl / ⌘ + Enter 格式化。
- 桌面双栏、手机单栏；支持键盘操作、可见焦点和读屏状态提示。
- 输入更新后清除旧结果，防止误复制过期内容。单独校验不会生成结果。

### 数据保真

处理核心通过词法扫描和显式栈校验 JSON 结构，直接重排原始 token，**没有使用 `JSON.parse()` → `JSON.stringify()` 转换用户输入**。

因此不会将数字转换为 JavaScript `Number`，例如 `9007199254740993`、超长整数、高精度小数、`1E+999` 与 `-0` 均原样保留。字符串转义形式、键顺序和重复键也保留，不排序、不去重、不修复数据。格式化只改变字符串外的空白，换行统一为 LF。

遵循严格 JSON 语法：不支持注释、单引号、尾随逗号、`NaN`、`Infinity`、BOM 或 JSON5。重复键在语法上允许，但下游解析器可能只保留最后一个值。

错误行列从 1 开始，列按 Unicode 码点计数（制表符算 1 列）；内部偏移使用 UTF-16，以匹配浏览器文本选择接口。错误位置表示检测到问题的位置，不一定是遗漏字符原本应出现的位置。

## 隐私

所有输入仅在当前页面内存中处理，不上传、不写入 URL、不保存到 Cookie、localStorage 或 IndexedDB。页面没有统计脚本、第三方字体、CDN 或其他第三方服务；CSP 的 `connect-src 'none'` 禁止页面发起数据连接。复制只在点击按钮后写入系统剪贴板。

在线访问时，托管平台会接收普通网页及静态资源请求；这些请求不包含输入的 JSON。需要完全离线使用时，可下载源码后直接打开 `index.html`。

## 目录结构

```text
.
├── index.html                 # 页面、无障碍标签及安全策略
├── assets/
│   ├── app.js                 # 操作、反馈、复制与错误定位
│   ├── json-core.js           # 独立的词法扫描、校验和格式化核心
│   ├── styles.css             # 响应式样式
│   └── favicon.svg            # 本地图标
├── tests/
│   ├── json-core.test.cjs     # 语法、精度、保真和深层嵌套测试
│   └── app.test.cjs           # 模拟 DOM 与剪贴板的交互状态测试
├── .editorconfig              # 编辑器统一格式
├── .gitignore
├── .nojekyll                  # GitHub Pages 跳过 Jekyll
├── package.json               # 可选的 Node.js 测试入口，无依赖
└── README.md
```

## 本地运行

### 直接打开

下载或克隆项目，双击根目录的 `index.html`。无需 Node.js、npm 安装或编译。脚本使用普通 `defer` 加载，兼容本地文件打开。

### 本地 HTTP 服务

在项目根目录运行（需 Python 3）：

```sh
python3 -m http.server 8080 --bind 127.0.0.1
```

浏览器打开 <http://127.0.0.1:8080>，按 Ctrl+C 停止服务。

现代浏览器的自动复制通常要求 HTTPS 或 localhost，并取决于浏览器权限。若文件模式或浏览器限制导致复制失败，工具会选中结果并提示手动复制，不会误报成功。

## 检查与测试

仅运行开发测试时需要 Node.js 22 或以上。无需 `npm install`：

```sh
npm run check
npm test
```

也可以直接运行 `node --test tests/*.test.cjs`。

测试覆盖有效和非法 JSON、空输入、2/4 空格缩进、压缩、嵌套结构、中文与 emoji、字符串转义、长整数与小数、重复键及顺序、错误位置、12,000 层嵌套校验和压缩，以及 500 个确定性生成样本的解析一致性。交互测试使用模拟 DOM 和剪贴板，覆盖按钮状态、快捷键、复制成功/失败及异步复制期间清空。

测试并不替代真实浏览器验证。发布前可按以下清单验收：

1. 在 Chrome、Firefox、Safari 打开页面，分别格式化、压缩、校验，并切换缩进。
2. 输入 `{"编号":9007199254740993,"名称":"中文","嵌套":[{},[true,null]]}`，确认数字和文本完整。
3. 输入 `{"a":}`、`[1,]` 和空白，检查错误提示、定位及恢复输入后的状态。
4. 在 HTTPS/localhost 复制结果并粘贴核对；拒绝剪贴板权限时检查手动复制提示。
5. 在手机窄屏及 200% 页面缩放下，检查按钮、编辑区、横向长文本和键盘焦点。
6. 在开发者工具 Network 中确认输入和操作不产生网络请求。

超大输入的处理速度和最大体积受浏览器资源限制；格式化深层嵌套会产生大量缩进文本。项目没有声明无限大小或固定性能保证。

### 初次本地交付验证记录

验证日期：2026-09-13；环境：Node.js v26.7.0、Python 3.9.6。

| 检查 | 实际结果 |
| --- | --- |
| `npm run check` | 两个 JavaScript 源文件语法检查通过 |
| `npm test` | 57 项通过，0 项失败，含 500 个生成样本 |
| 本地静态 HTTP | 根路径 `/` 与仓库子路径 `/JSON/` 各 6 个资源均返回 200，响应内容与源码一致 |
| 页面静态检查 | HTML ID 无重复，脚本延迟加载，资源地址均为本地相对路径 |
| 数据连接与存储代码检查 | 页面及应用脚本未发现网络请求或浏览器持久化调用 |
| 真实浏览器、手机布局、系统剪贴板权限 | 未执行；交互自动化使用模拟 DOM 和剪贴板 |
| GitHub Pages 线上部署 | 本地交付时未执行；后续发布状态见仓库 Actions，访问地址见文首 |

## 发布到 GitHub

以下操作由维护者在准备好发布时执行。先在 GitHub 创建一个空仓库，例如 `json-format-tool`；因为本地已有 README 和 `.gitignore`，远程创建时不要勾选生成这些文件。使用 GitHub Free 部署 Pages 时选择公开仓库。

在项目根目录执行，先将示例地址中的 `YOUR_USERNAME` 替换为自己的 GitHub 用户名；如果选择其他仓库名，也替换 `json-format-tool`：

```sh
git init -b main
git add index.html assets tests README.md package.json .gitignore .editorconfig .nojekyll
git diff --cached --stat
git commit -m "feat: add local JSON formatting tool"
git remote add origin https://github.com/YOUR_USERNAME/json-format-tool.git
git push -u origin main
```

以上命令适用于尚未初始化 Git 的新项目；已有仓库则复用现有分支和远程配置。使用自己已配置的 GitHub 身份认证方式，不要把令牌写入源码或远程 URL。若准备允许其他人复用源码，请由维护者选择合适的开源许可证并添加 `LICENSE`；当前项目没有代替作者授予许可证。

## 部署到 GitHub Pages

本项目直接发布根目录，不需要自定义构建工作流。

1. 推送源码后，进入仓库 **Settings → Pages**。
2. 在 **Build and deployment → Source** 选择 **Deploy from a branch**。
3. 分支选择 **main**，目录选择 **/(root)**，点击 **Save**。
4. 等待仓库 Actions 中的 Pages 部署完成，然后在 Pages 设置页点击 **Visit site**。
5. 常规项目地址为 `https://YOUR_USERNAME.github.io/json-format-tool/`。所有资源使用相对路径，可在仓库子路径下加载。

根目录已包含 `index.html` 和 `.nojekyll`。后续向发布分支推送会更新站点。若出现 404，检查发布分支、根目录入口文件和 Actions 中的部署结果。

官方参考：[配置 Pages 发布源](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)、[创建 Pages 站点](https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site)。部署设置核对日期：2026-09-13。
