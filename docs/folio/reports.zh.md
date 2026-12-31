# 当审稿人的原话出现在作者回复里

[试读《灯塔来信》](https://pageferry.100elephants.top/#letters) · [查看逐项记录](reports.json) · [后来一轮的结果](print.zh.md)

在论文上给审稿人写了一条「这句值得回应」。新版里作者引用了同一句话。即便框的位置和文字完全吻合，把这条笔记带到回复里，读者也可能误解它的对象。

## 用两页原稿检查一次

1. 打开《灯塔来信》，找到一条仍在待办中的笔记。旧版和新版都有 *the second crossing*。
2. 点「对照标题原页」。旧版第 2 页是 *Public reviews*，新版第 2 页已是 *Author response*。切到第 4 页，还会看到 *Reviewer #2*。可以放大标题或看全页。
3. 关掉窗口，先不确认。导出副本后重开，只有第 1 页那条已经写入。两页的标题预览不会替读者选位置。

这个例子使用自制文件。[浏览器测试](../../tests/folio-reports.mjs)也实际打开标题、切换页面、下载副本、核对页码和笔记。拿自己的论文试时，请先保留原件。

## 为什么自动写入变少了

在前一次的 [72 篇 eLife 论文](counters.zh.md)中，我们发现一批高亮从评审区去了作者答复区。按原页码和字符打分，有些甚至是满分。我们加了一项独立检查，再比较两个固定版本 Counters 和 Reports。

| 普通高亮 | Counters | Reports | 随后公布的 Print |
| --- | ---: | ---: | ---: |
| 原 72 篇，明确目标共 1,528 条，自动逐字写准 | 1,310 | 1,277 | 1,277 |
| 同组从评审区写入作者回复的信号 | 43 | 0 | 0 |
| 另取 72 篇，明确目标共 1,588 条，自动逐字写准 | 1,367 | 1,339 | 1,339 |
| 同组从评审区写入作者回复的信号 | 34 | 1 | 0 |

前两列来自 [reports.json](reports.json)，最后一列来自 [print.json](print.json)。上下两类计数有交集。**跨区信号不等于确认错贴。** 它包含位置明确和目标未知的高亮。读者可能确实想把笔记带到回复里。没有真实笔记意图，就只报告写到了哪里。

- 原 72 篇 `gd` 用于发现问题。43 条分布在 23 篇，其中 29 条按原参照逐字对齐，14 条目标未知。改后有 36 条原本写准的高亮改为待核对，新增写准 3 条。2,000 条目标未知的写入从 341 降到 324。
- 独立取样的 72 篇 `gl` 在固定 Reports 后使用。27 条有目标、7 条目标未知的跨区信号共 34 条。Reports 仍把 `gl67` 第 52 条写到了作者答复里。原文在参考文献结束后再次出现审稿人标题。进一步检查标题先后顺序后，这条留待核对。Print 的调整用过这批数据。
- 实际成本在第二组也看得到。明确目标的写准数下降 28 条，净变化 −1.76 个百分点。按版本分层、以整篇论文重采样得到的 95% 区间约为 −2.92 至 −0.80 个百分点。这里没有把拦下的跨区条目当成加分。
- 较早的 `fz59` 第 50 条仍与原参照不符。旧标记在第 21 页，阅读器选了第 24 页的评审文字，参照指向第 26 页作者回复中的引用。记录保留为偏差。只拦截从评审区进入回复区，无法解决所有有多个出处的问题。

## 对照工具和取样

下表是固定 Reports 后的结果。每格依次为**逐字写准 / 有偏差 / 未写入**。每篇可能抽到多条。普通高亮和单独划词用同一批论文的不同副本，编号各自独立。全收另行导出，模拟接受每条可用的第一建议。它无法检验人工判断对错。

| 取样 | Counters 自动 | Reports 自动 | Reports 全收 | Gamma PDF 0.5.7 默认 | Gamma 全收 | Gamma 仅无提醒 |
| --- | --- | --- | --- | --- | --- | --- |
| eLife 普通，72 对 | 1367/0/221 | 1339/0/249 | 1585/3/0 | 1568/20/0 | 1568/20/0 | 1539/13/36 |
| eLife 单词，71 对 | 403/0/327 | 416/0/314 | 729/1/0 | 596/134/0 | 596/134/0 | 596/43/91 |
| ACL 普通，20 对 | 805/0/35 | 805/0/35 | 839/1/0 | 781/59/0 | 781/59/0 | 781/59/0 |
| ACL 单词，20 对 | 230/0/150 | 230/0/150 | 372/8/0 | 378/2/0 | 378/2/0 | 378/0/2 |

Gamma 无提醒是根据初次运行提示筛选的分析结果。eLife 单词样本中页渡自动新增 14 条写准，另 1 条原本写准的回到待核对。净增 13 条，约 1.78 个百分点，按论文重采样的区间约为 0.45 至 3.31 个百分点。ACL 普通高亮中，Gamma 的 59 条偏差有 58 条只少一个行末连字符。ACL 单词中，Gamma 写准数超过当时页渡的全收结果。

未进表的 eLife 275 条改写位置上，Reports 自动写入 0 条，Gamma 默认写入 275 条。1,966 条目标不明处分别写入 290、1,787 条。ACL 30 条改写位置分别写入 0、30 条，124 条目标不明处分别写入 74、121 条。无法仅据写入数判断正误。

## 复算和查证

来自 [eLife 固定出版数据](https://github.com/elifesciences/enhanced-preprints-data/tree/c5aa1efd961dbcae6131caf9ab189ad664d12ef6)的三个版本组合各 24 篇。先排除此前登记的 463 篇文章及 926 个文件，再按文章编号的摘要排序。`gl11` 没有符合选取规则的单词。ACL 的 20 对来自 [Anthology](https://aclanthology.org/info/corrections/) 四个 2025 年会议目录的其他卷，要求前两版不同，排除撤回、撤稿以及此前比较过的四个主卷。各组保留原有空项。

[独立检查程序](../../tests/benchmark/folio_reportaudit.py)通过 PyMuPDF 从两份 PDF 读出页码、垂直位置和单行标题，再读导出高亮的起点。它不调用页渡的章节解析或候选排序。作者回复下的小标题可能也写着 Reviewer。只有物理次序能辨认的区段才会被计数。这项检查不覆盖所有刊物、语言及嵌套引文。

只需仓库和 Python 3.11 或以上，在根目录运行下面两条命令。第一条重算前两列和各组比较，第二条重算后续产品测试。任何输入摘要不符都会停止。

```sh
python tests/benchmark/folio_reportstudy.py
python tests/benchmark/folio_printstudy.py
```

要从 PDF 开始，请先按[构建与试用说明](README.md#复验)生成 QA 阅读器，并准备[复验环境](counters.zh.md#从出版方文件重新回读)。下面用 eLife 为例，`TREE` 是上述提交的递归 Git 树 JSON。`PAIRS`、`WORDS`、`ORDINARY` 均为互不包含的仓库外新目录。只在允许获取论文时使用 `--fetch`。Gamma 对照需要本地服务。若遇限流，按提示等待，复用已成功的记录。

```sh
# PF_LAB 指向 PAIRS
python tests/benchmark/folio_reportsset.py journal TREE --fetch
# PF_LAB 指向 WORDS
python tests/benchmark/folio_reportreader.py journal words --prepare PAIRS
python tests/benchmark/folio_reportreader.py journal words --run
python tests/benchmark/folio_reportreader.py journal words --gamma
# PF_LAB 指向 ORDINARY
python tests/benchmark/folio_reportreader.py journal ordinary --prepare PAIRS
python tests/benchmark/folio_reportreader.py journal ordinary --run
python tests/benchmark/folio_reportreader.py journal ordinary --gamma
python tests/benchmark/folio_reportstudy.py --verify journal --inputs WORDS ORDINARY
```

复验会议数据时换三个目录，使用 `meetings` 和包含四份原始 XML 的目录，代替 `journal` 和 `TREE`。[登记程序](../../tests/benchmark/folio_reportsset.py)列出了文件名和摘要。公开结果只含编号、摘要、印法和结果分类。
