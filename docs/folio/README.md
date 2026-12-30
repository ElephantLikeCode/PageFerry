# 页渡 · 引文校勘实验版

[当前离线版](https://pageferry.100elephants.top/PageFerry-Folio.zip)　[试用说明](START-HERE.txt)　[断词与 165 对新论文](reflow.zh.md)　[早期反例](validation.zh.md)　[早期 48 篇](study.zh.md)　[MoonBit 移植复验](citation-port.zh.md)　[构建基础阅读器](../build.md)　[回到项目](../../README.md)

## 先看一处可能改变结论的改动

[打开在线版](https://pageferry.100elephants.top/)，点「试读这篇论文」。离线使用时，可解压下载包，打开 **PageFerry-Folio.html**。两份 PDF 在浏览器里本地打开，观测数据、笔记和论文均为虚构。新版在方法与结果之间插入了一页。

![校样中位误差从 3.2 改为 5.2，旧版第 2 页变成新版第 3 页](comparison.png)

1. 标注第 3 条时，读者划了 *median error*。两个版本中划线文字一样，紧邻的值从 3.2 mm 变为 5.2 mm。
2. 在「改动总览」选「用词与符号」，看第 4 条。新版中多出来的一个 *not* 改变了报告的统计结论。两个位置都能找到，是否沿用旧批注仍需判断。
3. 点「导出副本」。保持初始决定时，PDF 写入 3 条批注。其余 2 条保留在复核队列里。可另存[引文对照示例](concordance.md)，查看旧版、候选和已确认的页码。
4. 回到首页，点「试迁移 360 条」。在「改动总览」点「数字有变」会筛出 5 条。这个筛选要求摘录中只有一处数字替换，也可能命中编号或年份。它不判断单位、统计含义或全文改动。

[起始页](home.png)　[手机上找到新增的 not](wording.png)　[原页对照](narrow.png)　[按数字变化筛选](numbers.png)

## 看一次跨行高亮

在试读论文的「改动总览」里筛选断词，点第 2 条。旧版的 *calibration* 在新版行末断成 *calibra-*，下一行从 *tion* 开始。两处都保留了印刷原貌，↵ 只用来标出换行。打开新版原页，可以看到同一条高亮分成两个框。导出时不改动页面上的文字。

![手机上查看跨行高亮，箭头标出了在新版中移动的断点](line-break.png)

页渡会核对选区两侧的字、段落位置、完整拼写和实际行距。只要有标题或语义变化的线索，仍需看原页。即使高亮在正确的位置，旧的笔记也可能不再适用。[原来没能自动写入的九处断词](https://pageferry.100elephants.top/evidence.html#breaks)可以逐条查看。

离线包中的 **evidence.html** 可直接查看测试记录和下载 CSV，无需导入论文。它只包含公开实验的匿名结果，无法访问你在阅读器中打开的文件。[334 对论文的对照](geometry.zh.md)分别检查换行断词、原有连字符和数学公式的边界。[排序实验](followup.zh.md)保留了候选位置变化前后的记录。

若两版都能从连续三页的首行读到与页序相同的数字，会在「改动总览」中单列「页首数字」。点开一条，可直接比较划线所在的句子。页首数字也可能是章节号，页渡会保留你的决定权。

看到「两侧相符」时，可比较保留原文的段落与另一处改写。本次调整只改变待核对候选的排列。恢复旧进度时，先前明确选过的位置仍按页码和选区查找。

个别文件的字形框没有面积。无法按原样写出的候选会从可选位置中移除，其他有效批注可以照常导出。打开以前的进度时，也会重新核对这些位置。请留意待核对条数和副本清单。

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
node tools/folio.mjs
node tools/folio-reflow.mjs --bundles new replication checks
node tools/folio-followup.mjs --bundles independent complete older
node tools/folio-transfer.mjs --bundles transfer expanded joined retained
node tools/folio-evidence.mjs
node tests/folio-strata.mjs
node tests/folio-evidence.mjs
node tests/folio-targets.mjs
node tests/folio-order.mjs
node tests/folio-export.mjs
node tests/folio-paper.mjs
node tests/folio-pagination.mjs
node tests/folio-inspection.mjs
node tests/proof.mjs --folio --sample
node tests/proof.mjs --folio
python tests/inbox_check.py qa/folio-ui-sample/inbox1360.pdf qa/folio-ui-sample/inbox375.pdf
python tools/folio_package.py
```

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
| 专项反例 | 分别在不同的空目录运行 `press_controls.py`、`press_counters.py`、`press_counters.py --supplement`、`leaf_controls.py`。样例和实测分开计数。 |
| 补测 | 若遇到文本含空字符的索引失败，另建 `PF_LAB`，执行 `folio_supplement.py <原目录>`。分页查找取代空字符分隔。输入 PDF 保持不变，保留最初失败的记录。 |

仅在明确允许从 [ACL Anthology](https://aclanthology.org/) 下载资料时使用 `--fetch`。已有下载可脱机执行 `--prepare`。选取和定位规则沿用[论文参照说明](../../tests/benchmark/acl-reference.md)。每组准备好后，通过 `python tests/benchmark/folio_compare.py` 分别执行两版并重新读取输出 PDF。另行搭建隔离的本机 Gamma 实例后，才可选用 `--gamma` 对照。普通阅读器不会连接该服务。

保存的批注需要页码和有序字形序列都与参照相同才能记为精确。未能建立参照的选区单列。模拟选区的比例不能推算用户平均能节约的时间，这些参照也不涵盖读者的实际意图。
