# 页渡 · 引文校勘实验版

[当前离线版](https://pageferry.100elephants.top/PageFerry-Folio.zip)　[试用说明](START-HERE.txt)　[新测 72 对论文](counters.zh.md)　[两种横线](lineends.zh.md)　[单词与重复引文](terms.zh.md)　[重复图注与最新结果](revisions.zh.md)　[第一稿到第三稿](reader.zh.md)　[断词与早期 165 对论文](reflow.zh.md)　[早期反例](validation.zh.md)　[早期 48 篇](study.zh.md)　[MoonBit 移植复验](citation-port.zh.md)　[构建基础阅读器](../build.md)　[回到项目](../../README.md)

[在线打开](https://pageferry.100elephants.top/)后可直接在文件选择区下方点「断词校对」「重复图注」「短公式」或「找原话」。已有文件时会隐藏这些入口。回到「换文件」并移除所选文件，再试其他示例。

![读者可选自己的 PDF 或在开始页试读校样](start.png)

## 先看一处可能改变结论的改动

[打开在线版](https://pageferry.100elephants.top/)，点「试读这篇论文」。离线使用时，可解压下载包，打开 **PageFerry-Folio.html**。两份 PDF 在浏览器里本地打开，观测数据、笔记和论文均为虚构。新版在方法与结果之间插入了一页。

![校样中位误差从 3.2 改为 5.2，旧版第 2 页变成新版第 3 页](comparison.png)

1. 标注第 3 条时，读者划了 *median error*。两个版本中划线文字一样，紧邻的值从 3.2 mm 变为 5.2 mm。
2. 在「改动总览」选「用词与符号」，看第 4 条。新版中多出来的一个 *not* 改变了报告的统计结论。两个位置都能找到，是否沿用旧批注仍需判断。
3. 点「导出副本」。保持初始决定时，PDF 写入 3 条批注。其余 2 条保留在复核队列里。可另存[引文对照示例](concordance.md)，查看旧版、候选和已确认的页码。
4. 回到首页，点「试迁移 360 条」。在「改动总览」点「数字有变」会筛出 5 条。这个筛选要求摘录中只有一处数字替换，也可能命中编号或年份。它不判断单位、统计含义或全文改动。

[起始页](home.png)　[手机上找到新增的 not](wording.png)　[原页对照](narrow.png)　[按数字变化筛选](numbers.png)

## 有两条换行，只搬一条

[值班日志](https://pageferry.100elephants.top/#logbook)里，*field-survey* 在初稿换行，新版回到一行。两版都印有连字符。

1. 点「抽查」。第 2 页右下角的页数从 4 变为 5，页渡核对过两版相邻的页码，保留了这一条。
2. 点「回到待办」。第 3 页除了总页数变化，标题还从核对日期变成了核对读数。把改动和原笔记一起看，再决定这条是否该跟过去。
3. 先别确认，点「导出副本」。重开可见只有第 2 页有高亮。确定要迁移另一条时，回到阅读器确认它，再保存一份副本。

从「改动总览」进入「断词校对」。两版都印有连字符的词可在同一张清单里核对。选区和两侧各 72 个字符相符时，可以读到连贯的句子片段。标题有变、位置不止一处或附近另有改动的条目仍需单独核对。可勾选项默认留空。点「确认所选」才计入副本，「撤销」可以退回整批操作。

如果另一处候选包含上一行的前缀，点「查看完整词」对照短选区。检查标题和原页后再点「确认这条」。[单词与普通取样的实测](counters.zh.md)把未写入和写偏分开列出。

## 两幅图用了一样的图注

[打开东、西两座栈桥的样例](https://pageferry.100elephants.top/#panels)。新版的两处 *tide line* 前后几乎一样，旧笔记却明确指向东栈桥 (A)。在「改动总览」点「段落重复」，打开这一条，点「对读 2 处」。检查图号和前后文，再回到纸面确认位置。

![手机上对照两幅图的相同文字，旧笔记写明了东栈桥](panels.png)

- 两边连续相同的字数分别计算，忽略常见空白，保留标点、大小写与连字符。数字只反映本页读到的一段文字，较长的一边也可能是作者复制的段落。
- 已经自动迁移的单段文字也能对读。打开对读窗口不会改写选择。想重选时点「退回这条」，它会先从副本清单移走。用「撤销」可以恢复。
- 「段落重复」只收录给出了至少两个不同候选、选区相同且两侧都有较长相同文字的情况。其他条目还可看「多处匹配」。未出现提示也请核对关键引文。

## 看清公式里的每一个符号

[打开短公式样例](https://pageferry.100elephants.top/#formula)。两边都是 N² + t，原笔记却提到了东栈桥。往下读新版页面，看看位置和观测站是否还对得上。

![手机上的两个原框和东栈桥笔记，下方是新版原页](formula.png)

用自己的文件时，在「另找位置」里找「对照旧框」。这项功能只在部分尚未决定的短选区出现。程序在同一页用旧框反查字形，核对字形位置和实际笔画。通过后可点「在新版预览原框」，看过页面再决定是否「使用选中位置」。这两步都不写入批注。还要明确确认这一条，才进入副本清单。

换页、改动符号或同页已有标记时，可能无法预览。可以另找段落或手动框选。恢复进度时，页渡会在两份 PDF 上重新核对原框。若无法核实，请回到待办再看一次。

## 同一句话出现两次

[试一条重复引文](https://pageferry.100elephants.top/#reply)。有一条原笔记要求保留后一句里的 *still*。默认候选里，这个词已经消失。

1. 点「对读 2 处」。加粗的是原来划过的部分，下划线标出能区分两个位置的邻近词。向下看第二处。
2. 到第 2 页去核对。此时右上角的「导出副本」仍是 0。确认这一条后才变成 1。
3. 如果两处都不合适，点「另找位置」→「用旧版选区查找」。命中缺字或拼接过的断词时请看原页。公式附近的选区还可试「按旧框核对同页」。只有局部画面及基线能对应时才显示预览。

![相同的旧引文有两个候选，后一句的 still 只在第二处保留](compare.png)

## 只确认看过的几条

[核对三处断词](https://pageferry.100elephants.top/#slips)。打开「改动总览」，选断词，再打开断词校对。前两条在拼合单词后，左右各有 72 个字符一致。看过笔记后可勾选并一起确认。第三条前文删掉了表示举例的文字，仍需单独核对。三条都来自虚构的样例。

在首页点「更多示例」→「同页多选」，也可[直接试取同页第 1、3 条](https://pageferry.100elephants.top/#together)。同一页上有三条可以一起看的批注，默认都没打勾。先全选，再取消第 2 条。确认后只有两条进入副本。撤销可以把这次操作一起退回。

[四种标记对照](markup.zh.md) · [手机端断词校对截图](break-review.png) · [查看真实修订稿上的修复和失误](reader.zh.md)

## 看一次跨行高亮

在试读论文的「改动总览」里筛选断词，点第 2 条。旧版的 *calibration* 在新版行末断成 *calibra-*，下一行从 *tion* 开始。两处都保留了印刷原貌，↵ 只用来标出换行。打开新版原页，可以看到同一条高亮分成两个框。导出时不改动页面上的文字。

![手机上查看跨行高亮，箭头标出了在新版中移动的断点](line-break.png)

页渡会核对选区两侧的字、段落位置、完整拼写和实际行距。只要有标题或语义变化的线索，仍需看原页。即使高亮在正确的位置，旧的笔记也可能不再适用。[原来没能自动写入的九处断词](https://pageferry.100elephants.top/evidence.html#breaks)可以逐条查看。

离线包中的 **evidence.html** 可直接查看测试记录和下载 CSV，无需导入论文。它只包含公开实验的匿名结果，无法访问你在阅读器中打开的文件。[334 对论文的对照](geometry.zh.md)分别检查换行断词、原有连字符和数学公式的边界。[排序实验](followup.zh.md)保留了候选位置变化前后的记录。

若两版都能从连续三页的首行读到与页序相同的数字，会在「改动总览」中单列「页首数字」。点开一条，可直接比较划线所在的句子。页首数字也可能是章节号，页渡会保留你的决定权。

看到「两侧相符」时，可比较保留原文的段落与另一处改写。本次调整只改变待核对候选的排列。恢复旧进度时，先前明确选过的位置仍按页码和选区查找。

个别文件的字形框没有面积。无法按原样写出的候选会从可选位置中移除，其他有效批注可以照常导出。打开以前的进度时，也会重新核对这些位置。请留意待核对条数和副本清单。

## 两座栈桥，两个行末横线

在「更多示例」打开[两座栈桥](https://pageferry.100elephants.top/#piers)。旧批注写的是东栈桥。第一处出现了完整的句子，但提到西栈桥。第二处横跨三行。看旧稿的 *long-term* 和 *recalibration*，再看新版的换行标记 ↵。两处横线的作用相同吗？

打开任一处预览，再点「用旧版选区查找」可回到列表。点「使用选中位置」只是换了候选。点「确认这条」才会将它放入导出清单。用自己的文件时，入口在「另找位置」中。只有部分尚未确定位置的连续文字能用这项查找。参见[操作、实测与适用范围](lineends.zh.md)。

## 几百条批注，先核对哪几条

使用「试迁移 360 条」时，310 条已自动迁移，50 条待核对。点「抽查」再选「随机抽样」，每批最多看 12 条，期间不会抽到重复条目。先读左右两段，也可以点「看原页」。如果归属不对，点「退回待办」，导出的批注会少一条。撤销后，数量会恢复。

![在同一个窗口核对旧版第 4 页与新版第 9 页的高亮](inspection.png)

只有自动迁移的单段文字参与抽样。跨页、分段、手写批注要回原页检查。保存的抽样统计只包含格式和数量，不含文件名、摘录或笔记。统计不能代替对关键引文的逐条核对。

## 哪些改变会触发核对

- **印刷页码和出版信息**。一行数字也可能是章节名。针对部分页脚，逐页检查数字在纸面的位置、连续五页的编号和两版正文。对部分论文首页，额外检查竖排预印本标识、题名开头、摘要开头和引文前后。改了论文集的页码范围时，核对出版行、连续页脚和其余页文。
- **印刷连字**。检查整页规范化文字，保留大小写和符号。遇到末尾两个字符共用一个字形框的高亮，只有在局部字形坐标完全相同、原框放到新旧两版都能反向选回对应范围时，才保留其精确边界。
- **读者的决定**。这些证据只作用于已经给出的文字候选。页渡仍检查几何、重复、冲突和输出权限。自己的文件默认不勾选自动迁移。可抽查、撤回或另选位置。
- **引文对照**。先列待核对项，另列确认保留、自动迁移和已跳过的条目。摘录会合并空白、截断长片段。它不附加批注作者、笔记或文件名，原文本身仍可能含有隐私信息。引用前要以原页为准。

## 复验

按照[构建说明](../build.md)准备固定版本的工具链并生成 Desk 和 QA 文件。下列命令在仓库根目录执行。构建器分别核对两份基础文件的 SHA-256，并检查实验阅读器和评测页中的匹配代码一致。公开 HTML 不带评测接口。复现预览版 1 时使用对应发布标签。主分支使用 0.11.0 开发版源码。[Mooncakes 0.10.0](https://mooncakes.io/docs/ElephantLikeCode/page_ferry@0.10.0) 仍可独立安装。复验新旧网页时同时核对完整文件的摘要和定位模块的摘要。

```sh
python tools/build_offline.py
moon build --target js --release
node tools/folio-reader.mjs
node tools/folio-reader.mjs --check
node tools/folio-passages.mjs
node tools/folio-passages.mjs --check
node tools/folio-window.mjs
node tools/folio-window.mjs --check
node tools/folio-panel-counts.mjs
node tools/folio-latest.mjs --bundles repair distance workshops annual later current currentWords insideWords contextWords
node tools/folio-markup.mjs
node tools/folio-reflow.mjs --bundles new replication checks
node tools/folio-followup.mjs --bundles independent complete older
node tools/folio-transfer.mjs --bundles transfer expanded joined retained
node tools/folio-evidence.mjs
node tests/folio-strata.mjs
node tests/folio-evidence.mjs
node tests/folio-targets.mjs
node tests/folio-reply.mjs
node tests/folio-places.mjs
node tests/folio-panels.mjs
node tests/folio-window.mjs
node tests/folio-locate.mjs
node tests/folio-recovery.mjs
node tests/folio-together.mjs
node tests/folio-slips.mjs
node tests/folio-shortcuts.mjs
node tests/folio-order.mjs
node tests/folio-export.mjs
node tests/folio-paper.mjs
node tests/folio-pagination.mjs
node tests/folio-inspection.mjs
node tests/proof.mjs --folio --sample
node tests/proof.mjs --folio
python tests/inbox_check.py qa/folio-ui-sample/inbox1360.pdf qa/folio-ui-sample/inbox375.pdf
python tools/folio_package.py
node tests/folio-start.mjs
node tests/folio-mixed.mjs
node tests/folio-compounds.mjs
node tests/folio-piers.mjs
node tests/proof.mjs --folio --site --sample
python tests/inbox_check.py qa/site-ui-sample/inbox1360.pdf qa/site-ui-sample/inbox375.pdf
python tests/benchmark/folio_paired.py
```

分发版 `dist/index.html` 将试用入口放在一起。`dist/reader/PageFerry-Folio.html` 保留原框实验的入口。`dist/PageFerry-Folio.html` 用于重复计分，`dist/current/PageFerry-Folio.html` 用于复现图注对读的独立测试。`dist/PageFerry-Paired.html` 是[自动对照](revisions.zh.md)使用的网页。五份的自动定位代码摘要须一致。`folio-start.mjs` 在分发版里测试四种窗口下的文件选择和示例。`folio-window.mjs` 专门测试原框预览、明确确认、撤销、进度恢复和导出。

测试在离线、临时 Chromium 上下文运行。举例用的两版论文由 [folio-paper.mjs](../../tools/folio-paper.mjs) 生成。独立的 [MoonBit 引文库](../../citation/)对不同的编译目标使用同一批测试。PDF 解析和写入分别用 PDF.js 和 pdf-lib。

### 独立样本的准备与回读

评测工具依赖另行安装的 PyMuPDF 1.26.5。每次将环境变量 `PF_LAB` 设为新的绝对路径，置于仓库之外。不要把论文、原始导出物或读者材料提交到 Git。脚本不会访问用户的浏览器配置。

| 输入 | 在 `tests/benchmark/` 下选用的脚本 |
| --- | --- |
| 人工对照 | `folio_controls.py` 生成 3 个可放行样例与 20 个应留待核对的反例。对反例检查的是是否放行，不能把它直接解释为落点错误。 |
| 开发与诊断 | `folio_holdout.py --fetch --prepare` 分层抽取 24 篇论文，不重复先前的 32 篇。检视结果后这组用于修正算法。 |
| 独立复验 | `folio_confirm.py --fetch --prepare` 从剩余文章中抽取另外 24 篇，分层数量受剩余样本限制。 |
| 第四批 | `folio_remaining.py --fetch --prepare` 纳入同一目录剩余的 35 对论文。参见[构建与计分约定](../../tests/benchmark/folio-fourth.json)。 |
| 第五批 | `folio_volumes.py --fetch --prepare` 从另外八个论文集各抽四篇。参见[构建与计分约定](../../tests/benchmark/folio-fifth.json)。 |
| 多轮修订 | [第一稿与第三稿](../../tests/benchmark/folio_distance.py)传入 eLife 固定目录树。首次选择不需获取 PDF，使用 `--fetch` 和 `--prepare` 时分步核对文件。 |
| 修订版和第四稿 | [论文集取样](../../tests/benchmark/folio_parallel.py)及[第一稿到第四稿](../../tests/benchmark/folio_later.py)在两个新目录运行。详见[新论文与断词复查](revisions.zh.md)。 |
| 四类批注 | 按[四种标记对照](markup.zh.md)分别处理六篇论文、扩大样本和合成反例。计分时不要把轮换样本相加。 |
| 专项反例 | 分别在不同的空目录运行 `press_controls.py`、`press_counters.py`、`press_counters.py --supplement`、`leaf_controls.py`。样例和实测分开计数。 |
| 补测 | 若遇到文本含空字符的索引失败，另建 `PF_LAB`，执行 `folio_supplement.py <原目录>`。分页查找取代空字符分隔。输入 PDF 保持不变，保留最初失败的记录。 |

仅在明确允许从 [ACL Anthology](https://aclanthology.org/) 下载资料时使用 `--fetch`。已有下载可脱机执行 `--prepare`。选取和定位规则沿用[论文参照说明](../../tests/benchmark/acl-reference.md)。每组准备好后，通过 `python tests/benchmark/folio_compare.py` 分别执行两版并重新读取输出 PDF。另行搭建隔离的本机 Gamma 实例后，才可选用 `--gamma` 对照。普通阅读器不会连接该服务。

保存的批注需要页码和有序字形序列都与参照相同才能记为精确。未能建立参照的选区单列。模拟选区的比例不能推算用户平均能节约的时间，这些参照也不涵盖读者的实际意图。
