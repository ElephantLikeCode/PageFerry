# 页渡 · PageFerry

**旧版上划过的那句话，新版还成立吗？**

用浏览器打开两份 PDF，核对高亮、笔记、回复和手写。读者可以让页渡先迁移有充分依据的标记，把时间留给改过、挪过和找不到原文的地方。文件留在本机，原件不变。

PageFerry is an offline reader for transferring embedded annotations across PDF editions. [English overview](docs/english.md)

![同一句话出现在不同站点，保存期限从 30 天变成 90 天](docs/v05/handover.png)

**没有旧文件也能试。** 在电脑上打开 **PageFerry-Desk.html**，点右上角的「试迁移 360 条」。页渡先搬 310 条，另 50 条等你看。第一处展示的是第 294 条。新版也有原来划过的 signed checklist，旁边的 30 天却改成了 90 天。核对站点编号和保存期限，再决定要不要保留原笔记。

## 选一个入口

- **PageFerry-Desk.html** 用两份 PDF 迁移，或用一份 PDF 提取批注。可按需导出 Zotero 专用署名和标签。运行时无需安装 Zotero。分享前请检查评论、署名和标签。
- **PageFerry-Practice.html** 只要一份材料就可以做试验。用自带讲义、手写样本或自己的文件生成六种受控变化，放回其他工具的导出件也可以按同一规则检查。检验的是位置，不能预测真实改稿。
- **PageFerry-Compare.html** 按使用场景看对照，切换默认、全选、复核或其他适用的条件。查看具体失败和口径请打开 **PageFerry-results.html** 或同名 PDF。
- **PageFerry-Workload.html** 模拟同样只查 20、50 或 100 条，按原顺序或反向复核，观察有几处需要重选、还剩多少偏差。可选 9 组材料。它不读取你的 PDF。

Desk 和自测页使用双栏校对版的同一段定位与写入代码。构建后的 **PageFerry.html** 为保留的 0.9.9 版本。报告按实际测试版本列数，扩展版本的效果请看单独的复验。

## 直接试用

1. 用桌面版 Chrome 或 Edge 打开 **PageFerry-Desk.html**。使用源码时先按下方步骤构建。无需账户、服务器或网络连接。
2. 先放带批注的旧版，再放新版，或一次选两份。检查文件顺序。勾选「自动迁移核对一致的批注」可以只看待办，也可以不勾选，逐条或分批处理。
3. 点「抽查」检查自动项。按需点「看前后文」「段落」或「整页」。可以换候选、另找位置、编辑笔记或跳过。点「导出副本」保存已确认项。

**手里只有一份 PDF** 时，点「单份摘录」，选择文件，再点「查看批注与摘录」。可以检查哪些标记已嵌入文件，搜索原句、评论和回复，再保存为 Markdown 摘录。

[跨工具实测与反例](docs/review05.zh.md) · [三分钟操作指南](docs/quickstart.zh.md) · [早期验证记录](docs/verification.md) · [算法与接口](docs/architecture.md) · [English](docs/english.md)

## 用五组文件试不同的场景

| 材料 | 入口 | 看什么 |
| --- | --- | --- |
| 跨页和改写 | 「看跨页」或 [初版](examples/passage-old.pdf) 和 [修订版](examples/passage-new.pdf) | 新插入的表格在高亮范围之外。看两页的选区和评论。 |
| 手写和图形 | 「看手写」或 [初版](examples/ink-old.pdf) 和 [修订版](examples/ink-new.pdf) | 翻到移动后的图表，对照圈出的数字与手画箭头。 |
| 潮汐岛观察手册 | 「看笔记」或 [初版](examples/before.pdf) 和 [修订版](examples/after.pdf) | 第 2 条的报名时间改了，另一组仍用原句。第 5 条在新版中消失。 |
| 风铃街服务指南 | 首页「看改写」或 [初版](examples/desk-old.pdf) 和 [修订版](examples/desk-new.pdf) | 旧版 12 页，新版 24 页。每条原句和邻近标题都被另一处沿用。点「看前后文」检查两处依据。 |
| 交接手册 | [360 条标记的旧版](examples/inbox-old.pdf) 和 [重排后的新版](examples/inbox-new.pdf) | 勾选自动迁移。点「试迁移 360 条」也可打开同一组文件。310 条进入副本清单，其余 50 条需要你判断。点「抽查」再点「撤回这批」，可以只撤回自动项。 |

五个例子都是虚构材料。读者的文件在浏览器中处理，程序不会把它们上传或写入项目目录。关闭标签页前请保存副本或进度。进度、摘录、核对清单和副本均可能含有个人信息。

## 用同一批文件比较

- **中文软件手册**。13 对确有修订的文件，程序模拟批注。995 条有唯一原句参照，页渡 Desk 对应的双栏版自动对上 840 条，没有发现精确落点偏差，155 条需复核。Gamma 仅保留无提示的结果，598 条精确，2 条有偏差，395 条没放。Hypothesis 的定位模块对上 984 条，另 11 条有偏差，未测写回。
- **公开读者选区**。在新选的 15 对论文上还原 44 个真实选区，只有 25 个能核定目标。Gamma 默认和无提示都对上 25 个，双栏校对版自动对上 20 个，另外 5 个需要确认。其余 19 个只做探索性核对。
- **双方都逐条看**。另取 40 对真实修订稿，添加 941 条位置可核实的模拟高亮。给出正确落点后双方都能得到 941 条精确结果。双栏版需替换 54 处首选，Gamma 需替换 86 处。若只看待办和警示，页渡要检查 400 条，Gamma 要查 246 条，后者仍有 9 条偏差。未测真人耗时。
- **每年修订的双栏法规**。最后六卷有 1,635 个可核实的模拟原句。按节号和段号评分，双栏版自动精确 1,442 条，偏差 1 条。Gamma 默认精确 1,451 条，偏差 184 条。PDF Update 定位到 1,626 条，偏差 9 条。若改按整段文字而非段号查找，页渡的这 1 条会变成精确。年版与续页两个实验的增益集中在少数卷，均未取代 Desk。
- **原件只加封面**。单纯复制也能赢。在旧组 25 份公开文件中，修正空数组问题后的唯一同页复制匹配 2,393 条，页渡 0.9.9 自动匹配 2,295 条。整体缩小时，这个复制方法找不到同页。
- **带回 Zotero**。用上游文档模块写出三本虚构笔记，整页缩小后再读入。在 Desk 中勾选专用字段，位置、笔记、引文、署名和标签完整的有 288 / 288，Cloner 按内容对齐有 252 条。不勾选时，导回后有 180 条位置正确，完整 0 条。仅验证读写模块。真实文库合并和同步未测。

[完整实测和反例](docs/review05.zh.md)解释了哪些是真实批注、哪些使用了模拟选区、哪些工具只返回建议。不能把不同的数据和阈值拼成一个“准确率”。

### 早期版本的 48 对论文

以下数据均为早期回放，后续版本另测。

先留出 48 篇 [arXivEdits](https://github.com/chaojiang06/arXivEdits) 论文，在运行匹配器之前锁定版本和评分规则。47 篇能构造新旧位置都可核实的标记，共 915 条。论文确有修订，高亮是根据对齐数据添加的。下表只统计目标页和字形集合完全一致的结果，按批注数计。

| 处理方式 | 位置完全正确 | 有位置但不符 | 留给读者或无位置 |
| --- | ---: | ---: | ---: |
| 页渡 0.5.8，勾选自动迁移 | 603 | 0 | 312 |
| 页渡 0.4，同样勾选 | 606 | 0 | 309 |
| Gamma，默认导出 | 836 | 78 | 1 |
| Gamma，只取无提示项 | 717 | 8 | 190 |
| Zotero PDF Update，推荐位置 | 737 | 9 | 169 |
| MarginCarry，原阅读器数据和推荐规则 | 579 | 88 | 248 |
| MarginCarry，改用 PyMuPDF 提取字形 | 665 | 0 | 250 |

**这次 0.5.8 的自动覆盖率低于 0.4。** 如果连待核对项的首选位置也算，页渡从 813 条升至 870 条，仍有 27 条位置不符、18 条没有落点。开发集中还出现过一处自动错位。这里的零错位只适用于上表这一次测试。

**允许双方完整复核**，脚本拿到已知位置后，页渡和 Gamma 都能导出 915 条正确批注。只查工具提醒的项目，页渡 312 条中要重选 45 条，查完得到 915 条正确批注。Gamma 190 条中要重选 70 条，查完得到 907 条。这测的是复核范围和重选次数，未测真人耗时。

表中前四行检查的是 PDF 输出或过滤后的输出。后三行检查建议位置，未模拟写入用户文库。MarginCarry 替换字形输入后比页渡多找对 62 条，适配结果与原插件运行环境有区别。其他对照还包含 PDF Annotation Cloner、pdfanno 和 maforn。不同输入会改变各自的表现。例如选区只含一个数字或几个字时，PDF Update 通常能多找出不少。详情见[完整评测](docs/review05.zh.md)、[机器可读结果](docs/review05.json)和[单篇论文重放步骤](tests/benchmark/README.md)。

![同一组自制短标记，逐条看新版落在什么位置](docs/v05/locations.png)

[上一轮双边复核](docs/review04.zh.md) · [0.3 历史对照](docs/review03.zh.md) · [跨行高亮实例](docs/comparison.zh.md)

## 迁移范围

- 支持 PDF 内嵌高亮、下划线、删除线、波浪线，以及常见的文字批注与回复。独立便签由读者指定新位置。
- 只有文字、上下文、范围和冲突检查均通过的项目可以批量确认。改写、歧义、跨页切分和疑似重复需要单独处理。
- 手写、线条、圆、方框和多边形要求底图对应。相同底图有多个落点时要先选页。整页等比缩小时，部分文本框可随字号一起迁移。图章与复杂外观受限，只有部分对象能重建。没有 OCR。压平的颜色、只保存在应用数据库中的笔记不能直接读取。
- 建议用排版正常、文字可选的工作副本。公式、分栏、竖排、双向文字及特殊编码可能造成提取错误。请核对关键条款。本工具不保证所有匹配都正确。
- 不覆盖原件，不清理新版已有的链接、脚本或附件。目标有签名标记时可导出独立的 XFDF 批注文件，不改写原文件。导入前先检查自己的阅读器和签名要求。无法处理的加密文件需另备有权编辑的工作副本。

## 从源码运行

核心是独立的 MoonBit 库，浏览器通过 [bridge](bridge/api.mbt) 调用。分段、双向匹配、跨页定位、选区几何、风险核对、差异解释和笔记摘录均在 MoonBit 中实现。PDF.js 负责读取和显示，pdf-lib 负责写副本，浏览器层负责交互与本地文件操作。

只试算法需要 MoonBit 工具链。在项目根目录运行下列命令。

```sh
moon test --target js
moon test --target wasm-gc
moon run cmd/walkthrough --target wasm-gc
```

构建离线应用还需 Node.js 与 npm。验证环境为 MoonBit 0.1.20261218、Node 22.11.0 和 npm 10.9.0。首次安装构建依赖可能需要联网。已生成的 HTML 可以独立复制。

```sh
npm ci --ignore-scripts --omit=optional --no-audit --no-fund
npm run build
node tools/pack.mjs --qa
python tools/experiments.py
node tools/reader.mjs
node tools/zotero.mjs
node tools/print.mjs
node tools/plate.mjs
node tools/guard.mjs
node tools/letters.mjs
node tools/proof.mjs
node tools/desk.mjs
node tools/series.mjs
node tools/annual.mjs
node tools/pages.mjs
node tools/trybook/pack.mjs
node tools/trybook/verify.mjs --proof
node tools/trybook/verify.mjs --annual
node tools/trybook/verify.mjs --pages
node tools/results.mjs
node tools/brief.mjs
node tools/workload.mjs
```

前两步安装依赖并编译基础版，第三步构建带测试接口的版本。后续命令依次生成扩展、自测页及对照报告。为保证结果可追溯，扩展构建器只接受对应的固定版本，若构建工具或依赖变更导致摘要不符，需要另做复验。基础输出在 `dist/PageFerry.html`。开发用 `qa/test.html` 含额外测试接口，不用于分发。PowerShell 如果限制脚本运行，可以使用 `npm.cmd`。样例已包含在源码中，无需安装字体来重新生成。

```sh
npm test
npm run test:ui
python -m pip install -r tests/requirements.txt
npm run test:render
npm run test:shuffle
npm run test:editions
npm run test:sections
npm run test:bulk
npm run test:passage
npm run test:areas
npm run test:sheets
npm run test:results
node tests/workload.mjs
node tests/proof.mjs --desk --sample
python tests/inbox_check.py qa/desk-ui-sample/inbox1360.pdf qa/desk-ui-sample/inbox375.pdf
```

运行 `node tools/brief.mjs` 生成短版对照，运行 `node tests/brief.mjs` 复核。运行 `npm run results` 从存档数据和示例图构建 `dist/PageFerry-results.html`。`npm run test:results` 还验证离线操作、分组、下载、手机和电脑排版，并生成打印版。浏览器测试用本机 Chrome，或设置 `PAGEFERRY_BROWSER=msedge`。渲染核查依赖上一步生成的文件。复跑公开材料和第三方引擎需另行准备输入和依赖，见[评测说明](tests/benchmark/README.md)。

## 开发与授权

本项目使用 AI 编程助手协助需求分析、编码、交互设计、样例制作、测试和文档。运行应用时不调用大模型。算法通过本地规则和明确的文字、位置证据提出候选，不给出虚构的正确率。

项目采用 [Apache License 2.0](LICENSE)。PDF.js 工作线程的改动、字体和其他第三方组件见[使用声明](THIRD_PARTY_NOTICES.md)。其他工具只用于独立对照。离线应用不包含其他工具的源码或外部测试文档。
