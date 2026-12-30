# 页渡 · PageFerry

**[在线体验页渡](https://pageferry.100elephants.top/)**　打开后点「试读这篇论文」，无需登录或安装。PDF 只在你的浏览器中处理。

[看九处断词怎样处理](https://pageferry.100elephants.top/evidence.html#breaks)　[查看 95 对预印本的复验](https://pageferry.100elephants.top/evidence.html#independent)　[查看 334 对新论文的对照](https://pageferry.100elephants.top/evidence.html#expanded)

**换了新版 PDF，旧版上划过的那句话还成立吗？**

页渡比对两个版本，把能核实位置的批注批量迁移到新副本。文字改过、上下文对不上、同一句出现在多处时，可以并排查看原文和候选，自己决定保留哪一条。

**[Mooncakes 安装与接口](https://mooncakes.io/docs/ElephantLikeCode/page_ferry)**　用 `moon add ElephantLikeCode/page_ferry@0.10.0` 安装[已发布的版本](https://github.com/ElephantLikeCode/PageFerry/tree/1226d3995ef48b626163a61dbf6e0ecb16890f56)。[0.10.0 使用说明和示例](https://github.com/ElephantLikeCode/PageFerry/blob/1226d3995ef48b626163a61dbf6e0ecb16890f56/README.moon.md)介绍如何在自己的项目里检查引文并定位候选。

**[独立运行 MoonBit 核心库](#独立运行-moonbit-核心库)**　在源码目录用 `moon run cmd/quote --target wasm-gc` 看一句引文换页后，旁边的数值如何改变。也能换成自己的文字，无需 PDF、浏览器或 npm。

**[下载当前 Folio 离线版 ZIP](https://pageferry.100elephants.top/PageFerry-Folio.zip)**　[校样演示](docs/folio/README.md)　[新论文实测与局限](docs/folio/reflow.zh.md)　[早期 48 篇](docs/folio/study.zh.md)　[引文对照样例](docs/folio/concordance.md)

**[下载 Desk 稳定版 ZIP](https://github.com/ElephantLikeCode/PageFerry/releases/download/desk-0.9.9/PageFerry-Desk.zip)**　[三分钟上手](docs/quickstart.zh.md)　[MoonBit 库](README.mbt.md)　[实测与反例](docs/review05.zh.md)　[English](docs/english.md)

论文中划线的词没改，旁边的 3.2 变成了 5.2，下一句又多了一个 *not*。Folio 把这两处留给读者核对。可以筛出数字变化，另存一份不附个人笔记的 Markdown 引文对照。

[Try PageFerry online](https://pageferry.100elephants.top/) or use the offline reader. Both use the same MoonBit library to move highlights, comments and ink between PDF editions. The interface is in Chinese.

## 在 Folio 中校读论文

在线版和解压后打开的 **PageFerry-Folio.html** 都有两份虚构样例，无需准备文件。

- 点「试读这篇论文」，在「改动总览」中选「用词与符号」，找出新版多出的 *not*。
- 点「试迁移 360 条」，进入「抽查」后选「随机抽样」。从能自动写入的单条文字标记中抽取最多 12 条，试着撤回一条，再恢复它。

![同一处观测值在两版中从 3.2 mm 变为 5.2 mm，页渡并排列出前后文](docs/folio/comparison.png)

一行末尾的 *calibra-* 和下一行开头的 *tion*，怎样确认它们原来属于同一个词？看示例里第 2 条的两种印法。上一版在 32 对论文上留下的 9 条断词中，6 条现在可以自动写准，3 条仍需核对附近文字。全部 1,485 条已知目标中，自动写准数从 1,455 增至 1,461。

另外取 334 对公开论文，模拟了 16,323 条批注。10,514 条有明确目标，页渡自动写准数从 9,380 增至 9,418，另有 1,095 条留待核对，1 条公式少选了末尾符号。Gamma PDF 默认能写准更多，达到 10,004 条。它的 509 条偏差中，450 条只少了一个行末连字符。[阅读对照结果和限制](docs/folio/geometry.zh.md)。

尤其需要看原页的是[换行断词](https://pageferry.100elephants.top/evidence.html#joined/base)。这批论文中，276 条要拼合断词才能核定目标，页渡自动写准 38 条，模拟接受全部首选能写准 273 条。核对候选时还要判断引文在新版中是否仍然支持原来的结论。

当同一句话有多个可能位置，页渡会比较原文和两端的文字，再把较匹配的一处排在前面。[查看候选变化](https://pageferry.100elephants.top/evidence.html#complete/order)。这一步没有批准任何待办。

## 在 Desk 稳定版试迁移 360 条

解压后，用桌面 Chrome 或 Edge 打开 **PageFerry-Desk.html**。无需安装、账号或服务器。

1. 点「试迁移 360 条」。这份虚构的交接手册中，310 条进入副本清单，还有 50 条等你核对。
2. 看第 294 条。标记的文字仍是 *signed checklist*，但同一站点的保存期限从 30 天改为 90 天。新版其他站点还有完全一样的旧句子。
3. 点「抽查」检查自动项，或者换候选、跳过、确认。点「导出副本」，在另一款阅读器里核对结果。

[起始页](docs/desk/start.png) · [第 294 条](docs/desk/retention.png) · [窄屏对照](docs/desk/narrow.png) · [旧版样例](examples/inbox-old.pdf) · [新版样例](examples/inbox-new.pdf)

| 你手里的材料 | 从哪里开始 |
| --- | --- |
| 有批注的旧版和修订版 | 在 Desk 中按顺序选两份 PDF。勾选自动迁移后，仍可抽查并撤回整批。 |
| 只有一本带批注的 PDF | 用 Desk 的「单份摘录」导出笔记，或在 **PageFerry-Practice.html** 里生成可核对的插页、重排和缩版练习。 |
| 想检查工具会在哪些地方出错 | [五组样例与历史对照](docs/reader.zh.md)涵盖跨页、图形、改写和相同原句被复用等情况。 |

## 怎样决定该交给读者

匹配器先找原句和前后文，再检查候选是否属于原来的章节、是否与其他批注争用同一位置。选区转成新版的 PDF 坐标后，还要从这些坐标反向选回文字。文字、位置、归属任一环节有疑问时，保留候选供复核。

**这个取舍有代价。** 在 13 对有实际修订的中文软件手册上，995 条有唯一原句参照的模拟高亮中，双栏版自动对上 840 条，另 155 条需核对。另一组论文中，25 个可核定目标的公开读者选区，Gamma 对上 25 个，双栏版自动对上 20 个。同页且位置没变的图片，直接复制坐标有时更好。

这些结果的文档、批注来源和评分条件不同。详见[逐组结果与失败案例](docs/review05.zh.md)、[数据摘要](docs/review05.json)和[复验步骤](tests/benchmark/README.md)。

## 独立运行 MoonBit 核心库

Mooncakes 已发布 **0.10.0**。主分支和在线阅读器使用 **0.11.0 开发版**，其中的抽查和导出检查接口尚未发布到 Mooncakes。

[ElephantLikeCode/page_ferry](README.mbt.md) 包含定位、引文校勘和纯文本接口。在仓库根目录运行下面的命令，第一条会显示两段原文、实际页序和 `3.2 → 5.2`。第二条展示另一种陷阱。新版第一页保留了旧句，业务窗口却不同。第二页把「需要」改成「无需」，前后两行与旧版一致，程序把它列为第一候选。

```sh
moon run cmd/quote --target wasm-gc
moon run cmd/walkthrough --target wasm-gc
moon test --target js
moon test --target wasm-gc
```

[换成自己的引文](docs/moonbit.zh.md) · [纯文本接口](plaintext/pkg.generated.mbti) · [校勘接口](citation/pkg.generated.mbti) · [打包范围](.moonignore)

| 代码入口 | 负责的工作 |
| --- | --- |
| [定位](locate.mbt) · [证据](evidence.mbt) · [差异](compare.mbt) | 找候选、核对上下文、显示改动 |
| [几何](geometry.mbt) · [归属](page_ownership.mbt) · [复核](review.mbt) | 生成选区、处理冲突、分配复核任务 |
| [纯文本](plaintext/) · [引文检查](citation/) · [命令行](cmd/quote/) | 找回原文偏移，区分选区变化和上下文变化，检查印刷页码与出版行，生成引文对照 |
| [抽样](inspection/sampling.mbt) · [导出核对](inspection/export.mbt) | 在写入前抽查选区，写入后检查遗漏和重复 |
| [字形范围](glyphs/) · [复验工具](study/) | 根据保存的高亮框找回有序字形，检查漏字和多选。[独立示例](README.mbt.md#verify-a-saved-highlight)不用打开 PDF |
| [接口](pkg.generated.mbti) · [独立示例](cmd/walkthrough/main.mbt) · [桥接](bridge/api.mbt) | 供 MoonBit 应用和浏览器调用 |
| [浏览器](web/) · [构建](docs/build.md) | JavaScript 通过 PDF.js 读取、通过 pdf-lib 写入，负责交互和部分版式复核。 |
| [实验脚本](tests/benchmark/) · [打包检查](tools/check_module.py) | Python 准备评测材料、独立回读结果，并验证核心库的发布包。 |

阅读器通过 [MoonBit 桥接层](bridge/api.mbt) 调用同一个 `locate` 函数。要复验库能否独立运行，可执行 `python tools/check_module.py`。它运行 `moon package`，在临时目录只解开核心库、示例及配套文件，分别测试 JavaScript 和 Wasm GC 两个编译目标，再用两种目标实测命令行输出。仓库另含浏览器、研究脚本和历史复验资料，这些均不随 MoonBit 模块发布。

[算法说明](docs/architecture.md) · [构建与验证](docs/build.md) · [持续集成](https://github.com/ElephantLikeCode/PageFerry/actions/workflows/verify.yml) · [贡献指南](CONTRIBUTING.md)

## 使用边界

- 只能读到 PDF 中实际嵌入的批注。在 Zotero 等应用中，先导出带批注的 PDF。压平的标记不能还原成笔记。没有 OCR。
- 手写和图形需要可核对的底图。公式、分栏、扫描件、复杂外观、重复段落和特殊编码可能导致误判。重要条款请对照原件。
- 文件留在浏览器内处理。导出的副本、进度文件和清单可能包含笔记、署名或标签。页渡不会清理原有的附件与脚本。请保留原件，只打开可信文件。

开发过程使用 AI 编程助手辅助设计、实现、样例、测试和文档。运行阅读器时不调用模型服务。仓库保留了本地开发记录和后续公开更新。早期提交的联系方式在公开前已替换为 GitHub 隐私邮箱。

项目代码采用 [Apache-2.0](LICENSE)。[第三方许可](THIRD_PARTY_NOTICES.md)与[组件来源](docs/components.md)列出阅读器依赖、字体、实验资源及参考范围。
