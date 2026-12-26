> **维护地址已变更。** [查看新版源码和文档](https://github.com/duyuuu2159/duyu-offline/blob/main/apps/branchglass/README.zh-CN.md) · 本仓库保留原有版本与提交记录。

# BranchGlass · JSON 结构对比

[English](README.md) · [设计与算法](docs/architecture.md) · [示例文件](examples/) · [MIT](LICENSE)

原来的第二场演出调到第一场，时间也改了。对着两份文本逐行看，很容易以为两场演出全换了。BranchGlass 可以先按 `id` 找到同一场演出，再把**移动**和**时间修改**分开列出。原始数字不会被转成浮点数，大整数不会偷偷变掉。

![剧场排期示例：两侧编辑区和结构变更列表](docs/desktop-zh.png)

## 一分钟试用

保留 `src/` 目录，双击 **index.html**；有单文件版时直接打开 **branchglass.html**。不需要服务器、账号或网络。应用不会主动存储输入，关闭前请自己备份。

1. 内置的码头剧场排期有 8 处变更。点「移动」，再点那一行。T02 从第二场调到了第一场。切回「全部」查看下一条，开场时间从 19:15 改到 18:45。
2. 在详情里点「查看原文」，选中对应版本的原始值。即使其他记录先被删除、移动，定位仍指向输入文件中的位置。同一行多处修改时，行号只显示第一处开始位置的颜色。
3. 粘贴或分别拖入 UTF-8 文件。按「对比」或 Ctrl / ⌘ + Enter。键名重复会提示行列，不会静默覆盖。可以单独格式化任一侧。
4. 按 `/` 定位搜索框，筛选路径。变更保留原序号。打开详情用左右方向键逐项复查。
5. 导出正向补丁、反向补丁、统计摘要，可直接打印的无脚本 HTML 报告，或 **Markdown 审阅表**。筛选只影响显示，不会导出缺少步骤的补丁。**导出文件包含数据，分享前请检查。**

**把审阅结果发给同事：** 先切换到中文，按 `id` 对齐示例，搜索 `/shows/0`。此时界面只显示相关的两行。点 **导出 → Markdown 审阅表**，打开 `review.md`，可看到完整的 8 步变更，以及遇到重复标识时的回退说明。若仅想分享两行，请先在副本中删去其余行；补丁则必须保持完整。

[手机布局](docs/mobile-zh.png) · [变更详情](docs/review-zh.png)

## 判断规则

- 忽略对象键顺序、空白和等价的字符串转义。数组有顺序。数字按原始写法比较，`1`、`1.0` 和 `1e0` 是三个不同的值。
- 清空「数组匹配字段」则按下标比较。填写 `id` 等精确键名时，成对的非空对象数组必须每条都有字符串或数字标识，且各自数组内不重复。字符串 `"7"` 与数字 `7` 不匹配。不满足条件或过长的记录数组会注明原因并回退到下标；普通值数组始终按下标比较。
- 空路径为文档根。路径中的 `~0` 代表波浪号，`~1` 代表斜杠。路径对应**执行到这一步时**的文档，而非原始文件下标。反向补丁从新版出发。
- 导出 JSON 操作数组，使用 `add`、`remove`、`replace` 与同数组 `move`。每次比较都会在内存中各执行正反向补丁验证。只还原结构与数字写法，不保证空白、字符串转义、对象顺序或源文件字节相同。外部工具可能舍入超长数字；补丁不含版本检查，务必先备份，并只用在对应版本上。

## 命令行

需要 Node.js 20 或以上，无第三方运行依赖。在解压后的项目目录执行：

```sh
node tools/cli.cjs --key id examples/before.json examples/after.json
node tools/cli.cjs --key id --format reverse examples/before.json examples/after.json
node tools/cli.cjs --key id --format html --lang zh examples/before.json examples/after.json > review.html
node tools/cli.cjs --lang zh --help
node tools/cli.cjs --lang zh --key id --format markdown examples/before.json examples/after.json > review.md
node tools/cli.cjs --check examples/before.json examples/after.json
```

第一条应显示**新增 2、删除 2、修改 3、移动 1**。正向补丁用 `--format forward`，或用 `--format markdown` 输出可直接粘贴到 Pull Request / issue 的审阅表。`--lang zh` 和 `--lang zh-CN` 均可用于帮助、错误与 HTML / Markdown 报告；统计和补丁的 JSON 字段不会被翻译。命令行默认按下标，网页示例默认按 `id`。其中一路可用 `-` 读取标准输入。路径以短横线开头时，在路径前加 `--`。标准输出使用 UTF-8，重定向由终端处理，请使用保持 UTF-8 的终端和新文件名。成功退出码为 0，启用 `--check` 且有差异为 1，参数或数据错误为 2。

JavaScript 调用示例见 [英文说明](README.md)。为保留原始数字，内部树需要成对使用 `parse` 与 `stringify`，不要交给原生 JSON 序列化。内部重放器只用于本工具生成的操作，不是任意补丁执行器。

## 范围与复核

每侧最多 300 万个 UTF-16 单元、8 万个值、80 层嵌套，键长上限 2,048。按标识对齐时每数组最多 2,500 项。最多 2 万处变更，路径累计 400 万单元（含回退与移动来源）。补丁文件可能比原输入大，再次解析时仍受限制。网页每页 50 行，大文本会关闭语法着色；计算在主线程同步进行。

```sh
npm test
node tools/inline.cjs branchglass.html
npm pack
```

构建器只写新文件。可选浏览器复测需 Node 可以加载的 `playwright-core`。将 `BROWSER_EXE` 设为 Chromium 或 Edge 的路径，`STUDIO_PATH` 指向待测页面，`QA_OUT` 指向**专用可覆盖目录**。执行 `node tests/browser.cjs`，会离线测试中英文、多种屏宽、键鼠和触控、导入、定位及真实下载。欢迎附回归用例提交改进，请同步维护两种语言。
