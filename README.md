# 页渡 · PageFerry

把旧 PDF 的高亮、笔记和回复带到修订稿。两份文件都留在浏览器里，下载的是一份新副本。

**[打开页渡](https://pageferry.100elephants.top/)**　[三步练习](https://pageferry.100elephants.top/#guide)　[English reader](https://pageferry.100elephants.top/en/)　[English guide](docs/english.md)　[双语离线版](https://pageferry.100elephants.top/PageFerry-0.13.0-reader2.zip)　[实测报告](https://pageferry.100elephants.top/proof/compare.html)

[![页渡首页，左边选旧版和新版 PDF，右边开始三步练习](docs/review-0.13.0/home.zh.png)](https://pageferry.100elephants.top/#guide)

## 第一次用

试试[迁移第一条高亮](https://pageferry.100elephants.top/#guide)。你在旧稿里标黄了「平均候船时间」，旁边记下「引用 18 分钟」。新稿保留了这几个字，却把数字改成了 12 分钟。**高亮标的是词，18 分钟写在笔记里。** 你可以保留当时的记录，也可以把副本里的笔记改为 12 分钟。下载练习 PDF，点开黄色高亮就能核对。

- **迁移批注**　先选带批注的旧 PDF，再选同一篇文献的新 PDF。打开校样，逐条决定哪些要带到新稿。仅有一个候选也要检查上下文。需要更大的视野，可切到「并排」或「旁注」。
- **批注很多**　打开校样后，若出现「核对匹配项」，点开就能看到高亮、新旧页码、笔记和署名。取消不确定的条目，再点「选入」。可一次撤销。也可在打开前勾选自动迁移，先抽查已选项。关闭页面前保存副本或导出进度。
- **只有一份文件**　用「单份摘录」按页整理原句、笔记和回复，导出 Markdown。界面语言只影响标签。中文署名、英文引文和混排笔记保持原文。

[示例库](https://pageferry.100elephants.top/#samples)按用途分类。[核对笔记](https://pageferry.100elephants.top/#citations)处理数字变化，[江岸手记](https://pageferry.100elephants.top/#river)区分审稿原文和回复里的引文，[三人合校](https://pageferry.100elephants.top/#reviewers)演示如何按署名核对下载的副本。也可自行下载 [带笔记的旧稿](examples/harbour-old.pdf) 和 [修订稿](examples/harbour-new.pdf)。

网页和双语离线包现为阅读器 R2。Mooncakes 库仍为 0.13.0。旧版压缩包见 [0.13.0 发布记录](https://github.com/ElephantLikeCode/PageFerry/releases/tag/v0.13.0)。

## 新版多搬回了多少？

[切换文献组查看 R2 实测](https://pageferry.100elephants.top/proof/compare.html?v=0.13.0-r2#reader2) · [逐条记录和复算方法](docs/review-0.13.0/placement/)

在 207 对新的公开修订稿里，我们给旧版加了 13,460 条模拟批注。下面只计算有独立参照的 6,628 条。页渡特意开启自动迁移，Gamma 使用本机默认导出。两套 PDF 引擎都确认页码和所选字形才算精确。

| 实际导出 | 精确 | 偏差 | 暂缓 | 精确覆盖率 |
| --- | ---: | ---: | ---: | ---: |
| 上一版 R1 | 5,266 | 4 | 1,358 | 79.45% |
| 最初的实验版 | 5,288 | 4 | 1,336 | 79.78% |
| **当前网页 R2** | **5,297** | **2** | **1,329** | **79.92%** |
| Gamma 默认 | 6,300 | 328 | 0 | 95.05% |

R2 比 R1 **多放对 31 条**，其中 29 条从暂缓转为精确，2 条修正了标点范围。另留到代码冻结后才测的 104 对包含在上表内，增益为 8 条。19 对中文论文的 7 条增益集中在一篇。Gamma 默认在整批中多放对 1,003 条，同时偏差更多。

R2 仍有两处偏差，分别涉及重复引文和逗号。另有 6,250 条缺少独立参照，其中 R2 写入 998 条。582 条改写项单列。**自动迁移默认关闭**，引用、署名和相似章节仍建议复核。

## 较早的独立实测

下面保留第 01–05 节的原始口径，与上面的 R2 数据分开看。

所有评测批注均为模拟。精确命中要求页码和所选字形都符合预先确定的参照。「暂缓」表示没有自动写入。这里只计算有确定参照的条目。

| 文献与导出方式 | 已知目标 | 精确 | 偏差 | 暂缓 |
| --- | ---: | ---: | ---: | ---: |
| eLife 216 对 · 页渡打开自动迁移 | 5,153 | 4,333 | 2 | 818 |
| eLife 216 对 · Gamma 默认 | 5,153 | 5,077 | 76 | 0 |
| 中文教材 5 对 · 页渡打开自动迁移 | 1,121 | 1,035 | 0 | 86 |
| 中文教材 5 对 · Gamma 默认 | 1,121 | 901 | 220 | 0 |

eLife 这批稿件中，Gamma 默认多放对 744 条。本组页渡使用冻结实测版，仍有两处偏差。中文教材来自**同一本书的十个版本**，最后一对 Gamma 多放对 4 条。另有 222 条缺乏可靠参照，页渡写入其中 13 条，Gamma 写入 222 条，没有给这些位置判分。

另一项检查覆盖 398 对有修订记录的论文。751 条模拟笔记中，158 条引用的数值发生了变化，实测版提示 120 条，漏掉 38 条。593 条对照未出现误报。0.13.0 另补了完整英文单位写法，在 96 条针对性样例上找回 24 条，未把这组结果加进论文成绩。没有提示时，重要数字仍需自己复核。

[交互对照与数据下载](https://pageferry.100elephants.top/proof/compare.html#placement)　[样本范围和复算方法](docs/review-0.13.0/)　[0.12.5 及以前的记录](https://github.com/ElephantLikeCode/PageFerry/blob/v0.12.5/README.md)

## 安装与复验

浏览器版无需账号和服务器。想离线使用，请完整解压 [离线包](https://pageferry.100elephants.top/PageFerry-0.13.0-reader2.zip)，用桌面 Chrome 或 Edge 打开 `index.html`。英文入口在 `en/index.html`。

[Mooncakes](https://mooncakes.io/docs/ElephantLikeCode/page_ferry) 提供可单独使用的 MoonBit 库。它接收文字与几何信息，负责定位、核对和导出检查。浏览器还使用 PDF.js 读文件、pdf-lib 写副本。参见 [接口和示例](README.mbt.md) 与 [从干净目录构建网页](CITATION-REVIEW.md)。

```sh
moon add ElephantLikeCode/page_ferry@0.13.0
```

## 使用边界

只处理能从 PDF 读到的标记。如用 Zotero，请先导出包含批注的 PDF。没有内置 OCR。扫描件、压平的图形、公式、分栏、重复内容和缺损的字体映射可能需要手动检查。只有底图可比时才能尝试分离部分压平笔迹。

请保留原件。副本、进度和清单可能包含署名、笔记等信息。编辑笔记后副本仍保留原署名，分享前请说明改动。页渡不会清理文档里的附件和脚本。只打开可信文件。

开发中使用 AI 编程助手辅助设计、实现、示例、测试和文档。阅读器运行时不调用模型服务。

[Apache-2.0](LICENSE) · [第三方许可](THIRD_PARTY_NOTICES.md) · [组件来源](docs/components.md) · [贡献说明](CONTRIBUTING.md)
