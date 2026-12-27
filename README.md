# 页渡 · PageFerry

**把旧版 PDF 的高亮和笔记带到修订版，可以只核对有疑问的部分。**

PageFerry moves embedded PDF annotations between editions. Optionally carry verified matches, review the remainder, then export a copy. The standalone reader works offline.

![风铃街示例中，原句在另一页被沿用，常设窗口的规定已经改变](docs/v03/laptop.png)

旧版说“取件时需要提供纸质凭证”。新版依然能搜到整句，但那一页说的是临时窗口。常设窗口的规定已经变成“无需提供”。如果原批注写着“记得打印”，它现在还适用吗？

页渡把两个位置都列给读者，标出改动，并在有依据时展示能锁定原段落的前后文。只有人能决定这条笔记是否应该保留。

## 直接试用

1. 用桌面版 Chrome 或 Edge 打开 **PageFerry.html**。使用源码时先按下方步骤构建。无需账户、服务器或网络连接。
2. 先放带批注的旧版，再放新版，或一次选两份。检查文件顺序。勾选「自动迁移核对一致的批注」可以只看待办，也可以不勾选，逐条或分批处理。
3. 点「抽查」检查自动项。按需点「看前后文」「段落」或「整页」。可以换候选、另找位置、编辑笔记或跳过。点「导出副本」保存已确认项。

**手里只有一份 PDF** 时，点「单份摘录」，选择文件，再点「查看批注与摘录」。可以检查哪些标记已嵌入文件，搜索原句、评论和回复，再保存为 Markdown 摘录。

[与 Gamma 逐条复核时的实测](docs/review04.zh.md) · [三分钟操作指南](docs/quickstart.zh.md) · [早期验证记录](docs/verification.md) · [算法与接口](docs/architecture.md) · [English](docs/english.md)

## 可以复现的三个例子

| 材料 | 入口 | 看什么 |
| --- | --- | --- |
| 潮汐岛观察手册 | 「看笔记」或 [初版](examples/before.pdf) 和 [修订版](examples/after.pdf) | 第 2 条的报名时间改了，另一组仍用原句。第 5 条在新版中消失。 |
| 风铃街服务指南 | 首页「看改写」或 [初版](examples/desk-old.pdf) 和 [修订版](examples/desk-new.pdf) | 旧版 12 页，新版 24 页。每条原句和邻近标题都被另一处沿用。点「看前后文」检查两处依据。 |
| 交接手册 | [360 条标记的旧版](examples/inbox-old.pdf) 和 [重排后的新版](examples/inbox-new.pdf) | 勾选自动迁移。预期 308 条进入副本清单，其余 52 条需要你判断。点「抽查」再点「撤回这批」，可以只撤回自动项。 |

三个例子都是虚构材料。读者的文件在浏览器中处理，程序不会把它们上传或写入项目目录。关闭标签页前请保存副本或进度。进度、摘录、核对清单和副本均可能含有个人信息。

## 0.4 减少了多少手工核对

在两版 Python 标准库手册中留出四章，按固定规则添加 416 条批注。0.3 有 321 条符合批量条件，0.4 自动迁移了 358 条。重读导出 PDF，358 条均落在目标页和目标文字上。剩下的 58 条含 32 处文字改写。另取互不重叠的中间章节，393 条从 320 条提升到 361 条。两组共 809 条，待办从 168 条降至 90 条。这些结果只适用于所测文件。

![用上下文抽查自动处理的短词](docs/v04/laptop.png)

- 匹配引擎用唯一的页正文、相互印证的前后文、目录和标题区分重名和换行。存在修改、重复批注或坐标冲突的标记仍交给读者。
- 自动迁移只改变当前清单。可抽查、重新选位置、撤回整批或保存进度，导出后才会生成 PDF 副本。
- 扫描件、无文字层的页面、复杂表格、同文不同义和涉及金额、期限或权限的改动都需要特别留意。

## Gamma 也逐条复核会怎样

两边都允许对照正确位置，32 处真实改写都能得到 32 条正确批注。Gamma 有 18 条带近似或丢失提示，另 14 条错误没有这两种提示。页渡全部暂缓，24 条已预选，另 8 条在选择首个候选后才确认。这个结果是本地程序模拟的复核上限，没有测真人阅读时间。

在上述 809 条长文档中，若只查工具提醒的项目，Gamma 未提醒的 741 条中有 11 条位置不符。页渡自动迁移的 719 条位置都吻合，另有 90 条留给人核对。两款均可在充分复核后写准 809 条。

下图为另一组自制示例。同一份新版，同一页，同样经过复核。Gamma 需要重新选区，页渡可确认已列出的建议。

| Gamma · 重新框选后 | 页渡 · 确认建议后 |
| --- | --- |
| ![第六页的正确落点](docs/v04/desk-corrected.png) | ![第六页的正确落点](docs/v04/desk-approved.png) |

[查看原标记](docs/v03/desk-original.png) · [完整复核方法](docs/review04.zh.md) · [分组与文件指纹](docs/review04.json) · [0.3 历史对照](docs/review03.zh.md)

## 同一条跨行批注，实际写出了什么？

下图来自两份导出 PDF 的实际渲染。原来的高亮从第一行后半句开始，在第二行中间结束。新稿多了一个小标题，页渡要求人工核对这条。这里的参照程序是 maforn，按默认参数运行。

| 页渡 · 人工确认 | maforn · 默认参数 |
| --- | --- |
| ![页渡只覆盖原来选中的 14 个字形](docs/images/pageferry-0.png) | ![参照工具覆盖了两行的 37 个字形](docs/images/reference-0.png) |

[原稿](docs/proofs/old.pdf) · [未标记的新稿](docs/proofs/new.pdf) · [页渡输出](docs/proofs/pageferry.pdf) · [参照输出](docs/proofs/maforn.pdf)

取 8 对公开手册，用脚本给两版中均只出现一次且未改的句段加上 256 条高亮。页渡允许批量确认 255 条，实际写对 255 条。其余 1 条要单独看。参照工具写对 133 条，123 条超出范围。这项优势在旧版已经存在。只有轻微排版变动或前插两页的样例，双方都写准了。选样、失败案例和界面差距见[对照记录](docs/comparison.zh.md)。

## 迁移范围

- 支持 PDF 内嵌高亮、下划线、删除线、波浪线，以及常见的文字批注与回复。独立便签由读者指定新位置。
- 只有文字、上下文、范围和冲突检查均通过的项目可以批量确认。改写、歧义、跨页切分和疑似重复需要单独处理。
- 手写、图章、文本框等仅保留可提取的文字记录。没有 OCR。压平的颜色、只保存在应用数据库中的笔记不能直接读取。
- 建议用排版正常、文字可选的工作副本。公式、分栏、竖排、双向文字及特殊编码可能造成提取错误。请核对关键条款。本工具不保证所有匹配都正确。
- 不覆盖原件，不清理新版已有的链接、脚本或附件。检测到加密或数字签名的目标文件时拒绝写回。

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
```

输出在 `dist/PageFerry.html`。开发用 `qa/test.html` 含额外测试接口，不用于分发。PowerShell 如果限制脚本运行，可以使用 `npm.cmd`。样例已包含在源码中，无需安装字体来重新生成。

```sh
npm test
npm run test:ui
python -m pip install -r tests/requirements.txt
npm run test:render
npm run test:shuffle
npm run test:editions
npm run test:sections
npm run test:bulk
npm run test:report
```

运行 `npm run report` 会从存档计数和截图生成 `dist/PageFerry-review.html`，不会启动新测评。`npm run test:report` 还会离线验证界面、截图和样例下载。浏览器测试用本机 Chrome，或设置 `PAGEFERRY_BROWSER=msedge`。渲染核查依赖上一步生成的文件。外部对照不在常规测试里。装有 Gamma 的开发者可按[复测说明](docs/review04.zh.md)运行额外测试。

## 开发与授权

本项目使用 AI 编程助手协助需求分析、编码、交互设计、样例制作、测试和文档。运行应用时不调用大模型。算法通过本地规则和明确的文字、位置证据提出候选，不给出虚构的正确率。

项目采用 [Apache License 2.0](LICENSE)。PDF.js 工作线程的改动、字体和其他第三方组件见[使用声明](THIRD_PARTY_NOTICES.md)。其他工具只用于独立对照。离线应用不包含其他工具的源码或外部测试文档。
