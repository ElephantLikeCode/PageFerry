# 页渡 · PageFerry

**换了新版 PDF，旧版上划过的那句话还成立吗？**

页渡在浏览器里把旧版的高亮、笔记和回复带到新版副本。可以批量迁移、抽查和撤回。遇到重排、断词或重复段落时，先把两版并排放在一起，看看批注还属于哪里。

**[在线试读](https://pageferry.100elephants.top/)**　[离线 ZIP](https://pageferry.100elephants.top/PageFerry-Folio.zip)　[图解](docs/folio/README.md)　[九处断词](https://pageferry.100elephants.top/evidence.html#breaks)　[重复引文](https://pageferry.100elephants.top/evidence.html#source)　[论文实测](https://pageferry.100elephants.top/evidence.html#leaf)　[English](docs/english.md)

不用登录或上传文档。没有 PDF 也能试。[打开《港湾来信》](https://pageferry.100elephants.top/#chapters)，给同一句话上的两条笔记分别找回原来的位置。一条跟着审稿意见，一条留在作者回信里。

**[Mooncakes 安装与接口](https://mooncakes.io/docs/ElephantLikeCode/page_ferry)**　用 `moon add ElephantLikeCode/page_ferry@0.10.0` 安装[已发布的版本](https://github.com/ElephantLikeCode/PageFerry/tree/1226d3995ef48b626163a61dbf6e0ecb16890f56)。[0.10.0 使用说明和示例](https://github.com/ElephantLikeCode/PageFerry/blob/1226d3995ef48b626163a61dbf6e0ecb16890f56/README.moon.md)介绍如何在自己的项目里检查引文并定位候选。

**[独立运行 MoonBit 核心库](#独立运行-moonbit-核心库)**　在源码目录用 `moon run cmd/quote --target wasm-gc` 看一句引文换页后，旁边的数值如何改变。也能换成自己的文字，无需 PDF、浏览器或 npm。

**[下载 Desk 稳定版 ZIP](https://github.com/ElephantLikeCode/PageFerry/releases/download/desk-0.9.9/PageFerry-Desk.zip)**　[三分钟上手](docs/quickstart.zh.md)　[MoonBit 库](README.mbt.md)　[实测与反例](docs/review05.zh.md)

[Try PageFerry online](https://pageferry.100elephants.top/) or use the offline reader. Both use the same MoonBit library to move highlights, comments and ink between PDF editions. The interface is in Chinese.

## 在 Folio 中校读论文

打开[网页版](https://pageferry.100elephants.top/)或解压后的 **PageFerry-Folio.html**，点「试读这篇论文」。注意第 3 条的 *median error*。划线的字没变，测量结果却从 3.2 mm 变成 5.2 mm。再看第 4 条，新版多了一个 *not*。点「导出副本」，还能单独下载一份不附笔记的 [Markdown 引文对照](docs/folio/concordance.md)。

![新版插入了一页，测量值也变了，页渡并排列出原句、修订句与原页位置](docs/folio/comparison.png)

| 想检查什么 | 用内置的虚构样例试一遍 |
| --- | --- |
| 一批批注能否按原章节一起确认 | [港湾来信](https://pageferry.100elephants.top/#chapters)中点「选中本页 2 条」再确认。导出后，第 1 页和第 2 页各有一条。还有一条需要看标题原页。 |
| 导出后的高亮会挤到旁边的字吗 | 在[港口藏品](https://pageferry.100elephants.top/#proofs)确认一条断词。点「导出副本」里的「预览写入后的 PDF」，选「逐条对读」再点「看变化」。 |
| 连字符是不是换行造成的 | [断词校对](https://pageferry.100elephants.top/#slips)把印刷原样、拼合后的字和笔记放在一起。勾选看过的两条，留下前文有改动的第三条。 |
| 一句里有的横线该留，有的只是换行 | 打开[两座栈桥](https://pageferry.100elephants.top/#piers)，试着找出原笔记所指的水位计。留意 *long-term* 和 *recalibration* 的印法。 |
| 哪一项真改了标题 | [值班日志](https://pageferry.100elephants.top/#logbook)里有两处 *field-survey*。第 2 页只是页数变了，第 3 页的「核对日期」改成了「核对读数」。点「抽查」比较两条批注的去向。 |
| 原句没改，后一句的读数却变了 | 在[潮位校样](https://pageferry.100elephants.top/#tidelog)里对读原笔记、修订后的观测值和作者回复里的旧引文。 |
| 同一句话属于审稿人还是作者 | 读[灯塔来信](https://pageferry.100elephants.top/#letters)。先看旧版的标题，再到新版作者回复中找出引用。 |
| 一段审稿意见在回复里被引用 | 试读[审稿与回复](https://pageferry.100elephants.top/#reviews)。两段都以 Summary 开头，看看审稿人和作者各自的标题。 |
| 段落相同，图号却不同 | 首页点「重复图注」，看 (A)、(B) 及原笔记。自己的文件也能在「改动总览」里找「段落重复」。 |
| 公式里的符号读不全 | [短公式](https://pageferry.100elephants.top/#formula)按旧框比较两版笔画。看看上下标和原页，再判断旧笔记是否适用。必须手动确认。 |
| 几百条批注从哪看起 | 首页点「试迁移 360 条」，在「抽查」里选「随机抽样」。可以退回一条已自动迁移的文字，保留其他决定。 |

## 实测时看到了什么

### 意见和回复里都写着这句话

[独立抽取 72 对论文](docs/folio/chapters.zh.md)，66 对符合条件。按原栏目和字形核对导出的 360 条模拟高亮。可以在[逐条记录](https://pageferry.100elephants.top/evidence.html#source)里换一篇论文，或下载 CSV。

| 新版仍有原位置 | 页渡自动写对 | 页渡成组确认后写对 | Gamma 默认写对 |
| --- | ---: | ---: | ---: |
| 意见和回复都有原话，150 条 | 26 | 122 | 103 |
| 只有原栏目保留原话，94 条 | 37 | 68 | 93 |

成组确认模拟勾选所有可以成组的建议。包含原有的 63 条，合计写对 190 条，54 条未写。Gamma 默认写对 196 条，47 条跨栏，另有 1 条偏差。模拟逐条接受 Gamma 的建议后分类相同。另 116 条只有对方还留着原话，页渡未写入，Gamma 写到了另一方 115 条，另有 1 条偏差。**未写入的条目不算写对。**

### 普通高亮与单独划词

在[另一批 72 篇 eLife 论文](docs/folio/leaves.zh.md)上，先固定程序，再抽取每篇的两个版本。旧版高亮按规则生成，两款工具保存副本后逐项回读。同一批 PDF 做了两套任务，请分开看。

| 有明确目标的高亮 | 页渡自动 | Gamma PDF 默认 | 页渡接受全部首选 |
| --- | ---: | ---: | ---: |
| [单独划词](https://pageferry.100elephants.top/evidence.html#leafWords) 669 条 | 391 / 0 / 278 | 542 / 126 / 1 | 667 / 2 / 0 |
| [普通高亮](https://pageferry.100elephants.top/evidence.html#leaf) 1,494 条 | 1234 / 0 / 260 | 1476 / 18 / 0 | 1493 / 1 / 0 |

三项依次为**逐字对齐 / 有偏差 / 未写入**。Gamma 默认能带走更多正确标记。页渡把较多条目留给读者确认。单词自动写准从 385 增到 391。普通任务另有 279 条已改写和 2,060 条目标未知，页渡自动写入 0 条改写和 312 条未知，无法确认的写入未计入正确数。

一个容易忽略的问题是笔记还属于谁。试着[把审稿意见移到新版](https://pageferry.100elephants.top/#letters)。原句被作者逐字引用时，接受首选也可能把笔记贴进回复。在这 669 个词中，全部接受会让 16 条从审稿意见移入作者回复。自动模式中未观察到这种跨区。参照本身也有类似情况，逐字对齐无法检验批注的含义。

[再用出版方的 144 份 XML 核对出处](docs/folio/origins.zh.md)。在 54 条从意见指向回复的普通高亮里，52 条的新版参照片段只在回复引文中找到。读者可以在「改动总览」里选「核对出处」，查看相关标题和原页。页面只读你选的 PDF，无需 XML。

[修正前的跨栏错例](docs/folio/voices.zh.md)来自另一组测试。在 65 篇新论文里，原栏目保留原话的 229 条，Gamma 写对 184 条，页渡当时自动写对 72 条。原话只留在另一方的 105 条，Gamma 写入 105 条，页渡写入 1 条。报告保留了两处页渡自动贴错栏目的反例。

[两款阅读器的显示效果](docs/folio/leaves.zh.md#同一个高亮在不同阅读器里的外观) · [上一轮 arXiv 测试](docs/folio/print.zh.md) · [审稿意见与作者回复](docs/folio/reports.zh.md) · [此前一组 72 篇论文](docs/folio/counters.zh.md)

### 历次试验

早先 32 对论文的 1,485 个明确目标里，自动写准从 1,455 条升到 1,461 条。原先需要核对的 [9 条断词](https://pageferry.100elephants.top/evidence.html#breaks)已有 6 条能自动写准。另外 3 条的标题或上下文有变化。按参照模拟确认这 3 条后，两个阅读器都读到正确位置，原先导出的 97 条保持原位。模拟确认不算自动成绩。

当时另取 116 对未参与那一版定位程序开发的论文，生成 6,247 条模拟批注。实际导出并重新打开 PDF 后，逐一核对页码与边界。以下只列能确定原文位置的 4,794 条。

| 处理方式 | 逐字写准 | 写入有偏差 | 没写入 |
| --- | ---: | ---: | ---: |
| 页渡勾选自动迁移 | 4,630 | 1 | 163 |
| Gamma PDF 0.5.7 默认 | 4,434 | 360 | 0 |

**怎样划定“写准”会影响比较。** 97 对论文集修订上，Gamma 的 352 条偏差有 346 条仅少一个行末连字符。只求找回原段落时，Gamma 覆盖更多。另 19 对 eLife 第一稿至第四稿上，它的逐字写准数也更多。页渡在反复改写的材料上仍需人做大量判断。

把[申报网页和断词修订版分别跑一遍](docs/folio/revisions.zh.md#再用两个公开网页跑一遍)，同一批 116 对论文的自动写准数从 4,627 条到 4,630 条。新增的三条都来自同一篇。两版已经写入的共同条目中，页码和字形范围没有变化。

在另取的[67 对论文、1,060 条行末横线专项测试](docs/folio/lineends.zh.md)中，页渡自动逐字写准 807 条，253 条留待复核。Gamma 默认逐字写准 1,019 条，41 条有偏差。对同一句中要保留一处横线、拼回另一处的 36 段文字，新增手动查找均找到了完整选区。这些是定向测试，和一般样本分开统计。

[另用 60 篇论文只划一个词](docs/folio/terms.zh.md)，当时页渡自动写准 416 条，没写入 219 条。模拟接受所有首选能写准 630 条，仍会写偏 5 条。同一批论文的普通取样里，有一段审稿意见在作者回复里出现了第二次。这促成了「对读」里的同页标题提示。

[两款工具均接受首选时的表现、未确定位置的条目和两处有争议的参照](docs/folio/revisions.zh.md) · [1,130 对论文的累计记录](https://pageferry.100elephants.top/evidence.html#current) · [四类标记](docs/folio/markup.zh.md) · [早期排版复查](docs/folio/geometry.zh.md)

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

Mooncakes 已发布 **0.10.0**。主分支和在线阅读器使用 **0.11.0 开发版**，其中的断词检索、[章节与审稿编号核对](proofread/chapters/README.md)、图注对读、原框预览、抽查和导出检查接口尚未发布到 Mooncakes。

[ElephantLikeCode/page_ferry](README.mbt.md) 包含定位、引文校勘和纯文本接口。在仓库根目录运行下面的命令，第一条会显示两段原文、实际页序和 `3.2 → 5.2`。第二条 `--breaks` 复现两座栈桥的两处候选，标明哪些横线要留，哪些词要拼回。第三条展示另一种陷阱。新版第一页保留了旧句，业务窗口却不同。第二页把「需要」改成「无需」，前后两行与旧版一致，程序把它列为第一候选。

```sh
moon run cmd/quote --target wasm-gc
moon run cmd/quote --target wasm-gc -- --breaks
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
| [校读](proofread/) · [使用示例](proofread/README.md) | 映射跨行引文的原始偏移，对照多个近似段落，检查短公式的原框和笔画 |
| [三处对读](proofread/quotation/) · [相邻读数](citation/measurement/) | 在两处候选旁标出与旧版相同的片段，提取后一句中变动的同单位数值。只提示读者，不代替选择。 |
| [按章节核对](proofread/chapters/) · [网页桥接](bridge/chapters/) | 在参考文献打断回复时保留上层标题。逐一检查审稿人编号、上下文和待写入的字形范围，找出互相重叠的两条笔记。 |
| [抽样](inspection/sampling.mbt) · [导出核对](inspection/export.mbt) | 在写入前抽查选区，写入后检查遗漏和重复 |
| [字形范围](glyphs/) · [复验工具](study/) | 根据保存的高亮框找回有序字形，检查漏字和多选。[独立示例](README.mbt.md#verify-a-saved-highlight)不用打开 PDF |
| [接口](pkg.generated.mbti) · [独立示例](cmd/walkthrough/main.mbt) · [桥接](bridge/api.mbt) | 供 MoonBit 应用和浏览器调用 |
| [浏览器](web/) · [构建](docs/build.md) | JavaScript 通过 PDF.js 读取、通过 pdf-lib 写入，负责交互和部分版式复核。 |
| [实验脚本](tests/benchmark/) · [打包检查](tools/check_module.py) | Python 准备评测材料、独立回读结果，并验证核心库的发布包。 |

阅读器通过 [MoonBit 桥接层](bridge/api.mbt) 调用同一个 `locate` 函数。要复验库能否独立运行，可执行 `python tools/check_module.py`。它运行 `moon package`，在临时目录只解开核心库、示例及配套文件，分别测试 JavaScript 和 Wasm GC 两个编译目标，再用两种目标实测命令行输出。仓库另含浏览器、研究脚本和历史复验资料，这些均不随 MoonBit 模块发布。

[算法说明](docs/architecture.md) · [一次构建网页和离线包](docs/build.md#一次构建当前网页和离线包) · [构建与验证](docs/build.md) · [持续集成](https://github.com/ElephantLikeCode/PageFerry/actions/workflows/verify.yml) · [贡献指南](CONTRIBUTING.md)

## 使用边界

- 只能读到 PDF 中实际嵌入的批注。在 Zotero 等应用中，先导出带批注的 PDF。压平的标记不能还原成笔记。没有 OCR。
- 手写和图形需要可核对的底图。公式、分栏、扫描件、复杂外观、重复段落和特殊编码可能导致误判。重要条款请对照原件。
- 文件留在浏览器内处理。导出的副本、进度文件和清单可能包含笔记、署名或标签。页渡不会清理原有的附件与脚本。请保留原件，只打开可信文件。

开发过程使用 AI 编程助手辅助设计、实现、样例、测试和文档。运行阅读器时不调用模型服务。仓库保留了本地开发记录和后续公开更新。早期提交的联系方式在公开前已替换为 GitHub 隐私邮箱。

项目代码采用 [Apache-2.0](LICENSE)。[第三方许可](THIRD_PARTY_NOTICES.md)与[组件来源](docs/components.md)列出阅读器依赖、字体、实验资源及参考范围。
