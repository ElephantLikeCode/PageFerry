# 断在行末的词，能不能连同批注一起带走？

[新论文的普通高亮](https://pageferry.100elephants.top/evidence.html#shelf) · [单独划词](https://pageferry.100elephants.top/evidence.html#shelfWords) · [原始分类](print.json) · [早期审稿测试](reports.zh.md)

读一篇有批注的预印本，作者更改了版式。旧稿写成两行的单词，在新稿中可能正好排成一行。迁移后，标记要覆盖哪几个字形？如果删掉了「例如」，原来的笔记还适用吗？这两个问题要分开验证。

## 第一批九处断词

[逐条查看这九处](https://pageferry.100elephants.top/evidence.html#breaks)。最早的 32 对论文有 11 条需要拼合换行才能找到目标，已有 2 条自动对齐。其余 9 条经过开发后，**6 条能自动写准，3 条继续等人确认**。这九条只用来查错。

- 4 处选区本身的印法有变化，其中 *generated*、*enhancement* 自动写准。
- 另 5 处选文字面相同，邻近的换行影响了判断。其中 *assessed*、*processing*、*estimation*、*features* 自动写准。
- 余下的 *information* 在不同标题下，*opportunities* 前删去了 *For example*，*political* 之后的比较措辞从 *than* 改为 *over*。选区对得上，笔记是否仍有意义由读者判断。

通过[连续对读](https://pageferry.100elephants.top/#proofs)可以看原句、上下文变化和笔记。用已知参照模拟选入上述 3 条，另外导出两份文件。PyMuPDF 和 PDFium 回读后 3 条的位置都对齐，原先已写入的 97 条位置不变。这个操作试验无法证明用户会选对，也没有加进自动成绩。

## 再找一批没参加开发的论文

固定 Reports 与 Print 两个迁移程序，再用独立的 `gt` 组测试。每种方法都从同一份带模拟批注的旧稿出发，保存 PDF，再逐条读取新副本里的实际选区。只找到原句、只命中正确页面、只少一个行末符号都不算逐字写准。

下表每格为**逐字写准 / 有偏差 / 未写入**。每列只含有明确参照的位置。

| 导出方式 | 普通高亮，1,519 条 | 单独划词，835 条 |
| --- | --- | --- |
| 页渡 Reports 自动 | 1282 / 2 / 235 | 350 / 0 / 485 |
| 页渡 Print 自动 | 1282 / 2 / 235 | **375 / 0 / 460** |
| 页渡 Reports 全收 | 1516 / 2 / 1 | 827 / 8 / 0 |
| 页渡 Print 全收 | 1516 / 2 / 1 | **835 / 0 / 0** |
| Gamma PDF 0.5.7 默认 | **1462 / 57 / 0** | **783 / 51 / 1** |
| Gamma 全收 | 1462 / 57 / 0 | 783 / 51 / 1 |
| Gamma 只计无提醒 | 1456 / 54 / 9 | 783 / 6 / 46 |

**读表时请看两个分母。** 页渡默认逐字写准占全部明确目标的 84.40%，已写入的 1,284 条中有 2 条偏差。Gamma 默认逐字写准占 96.25%，1,519 条中有 57 条偏差，其中 46 条只漏行末连字符。想尽量省去逐条确认，Gamma 在这批普通样本上覆盖更多。无法接受漏掉一个字符时，就要同时看偏差和留审量。

「全收」是模拟接受建议。两款工具都实际导出了另一份 PDF。Gamma 接受可用的近似或最近位置，页渡取第一建议。没有建议的保持缺失。「只计无提醒」按 Gamma 的初始提示筛选，没再生成一份 PDF。这里没有人逐条评判语义。

普通高亮共 2,450 条。另有 115 条原文已改写，页渡自动写入 0 条，Gamma 默认写入 115 条。余下 816 条目标无法核定，两边分别写入 173 和 777 条。这些行只记录去向，无法据此评价正确率。全收会把两款工具中的改写位置也一起写入。

单词任务的自动写准率由 41.92% 升至 44.91%。增加的 25 条分布在 12 篇论文上，另 32 篇没有变化。以论文为单位，在每个学科内有放回重抽 5,000 轮，同一篇的多个词始终一起计入。净变化 **+2.99 个百分点**，经验 95% 区间为 +1.53 至 +4.58 个百分点。样本按印法取样，不能直接换算真实读者能省多少时间。

### 分开看横线移动的方向

| 旧稿 → 新稿 | 条数 | 页渡 Print 自动 | 页渡 Print 全收 | Gamma 默认 |
| --- | ---: | --- | --- | --- |
| [行末 → 行内](https://pageferry.100elephants.top/evidence.html#shelfInline)，两边都保留横线 | 48 | 1/0/47 | 48/0/0 | 0/47/1 |
| [行内 → 行末](https://pageferry.100elephants.top/evidence.html#shelfWrapped)，两边都保留横线 | 44 | 1/0/43 | 44/0/0 | 44/0/0 |
| 原先断开 → 连写 | 157 | 18/0/139 | 157/0/0 | 157/0/0 |
| 原先连写 → 断开 | 174 | 16/0/158 | 174/0/0 | 174/0/0 |
| 断点换了位置 | 27 | 3/0/24 | 27/0/0 | 23/4/0 |
| 两边都在同处断行 | 385 | 336/0/49 | 385/0/0 | 385/0/0 |

这六行相加正好是 835 条。自动新增的 25 条都在断开和连写互换的两行。**行末回到行内的 48 条**是需要人工核对时最值得试的一组。反方向的 44 条全部接受时两款工具都能写准，Gamma 默认便已写准。

## 导出的 PDF 也会暴露新的问题

### 一个字形，两种读法

在先导组 [gs29](https://arxiv.org/abs/2611.24991v2) 单词任务的第 16 条，MuPDF 认为高亮少盖了一个字母，PDFium 认为位置正确。字母 *ff* 共用一个印刷起点。原先重画的矩形只保留了提取器给出的宽度。现在仅在两行的字形和四周文字整体平移、没有额外覆盖其他文字时沿用原框。导出后两个引擎都读到了完整位置。先导记录 `skyFirst` 仍按当时结果计一次偏差。

| 自制样例 · 先前 | 自制样例 · 保留原高亮宽度 |
| --- | --- |
| ![第二个 f 只覆盖了一半](edge-earlier.png) | ![第二个 f 完整覆盖，右边的 date 未被选中](edge-corrected.png) |

还留着一条全收偏差。[gs42](https://arxiv.org/abs/2609.07686) 第 8 个词的目标是两行印刷的 *enforc-ing*，选中了字母，少了行末横线。默认没有写入。

### 新论文中保留的两处偏差

[gt04](https://arxiv.org/abs/2609.18909v2) 第 32 条高亮起点在 *fi* 之后。MuPDF 给第二个字符分配的宽度为零，重新计算左边界时约 0.00003 磅的差异就会改变判断。[gt13](https://arxiv.org/abs/2612.34977v2) 第 38 条是一整行，遇到下标后拆框，最后一个 *f* 没有盖全。两例里 PDFium 提取的目标文字与 MuPDF 有别。两款引擎的一次对齐也无法排除字形解释的差异。它们在这轮普通高亮统计中均保留为偏差。

## 样本、版本与复验

[先导名单](sky-plan.json)在计算语言学和星系天体物理两个方向各登记 24 篇，其中 [gs37 第二版已撤回](https://arxiv.org/abs/2612.38301v2)，下载时返回 404。`gs41` 没有适用的单词。先导组共 47 对普通副本，46 对单词副本。

- 1,746 条明确目标的普通高亮，Reports 和 Print 都为 1458/0/288，Gamma 默认 1622/124/0，其中 122 条只少行末连字符。
- 1,203 个单词，Reports 自动 425/1/777，最初固定的 Words 为 451/1/751。见过结果后继续调整得到 Print 的 480/0/723，全收 1202/1/0。Gamma 默认 1142/61/0。
- [ACL 20 对](https://pageferry.100elephants.top/evidence.html#venueWords)和 [eLife 72 对](https://pageferry.100elephants.top/evidence.html#volumeWords)也用来复测过。单词自动写准从 230 增至 249、416 增至 419。普通高亮明确目标的成绩不变。各批普通高亮和单词样本有论文重合，请勿累加当成独立论文。

[独立名单](shelf-plan.json)从上述两个方向以及物理教育、人机交互各取 12 篇，取第一版和第二版。使用 2026 年 12 月 31 日 UTC 00:46 和 01:41–01:42 的 arXiv 目录快照，在各方向最近更新的前 100 项中筛选 2024 至 2026 年且至少有第二版的文章。按 `SHA256("print-column-1/" + 文章编号)` 排序，去除先导组和已登记的编号。每组固定 12 篇。未能纳入的保留位置，不补抽。

- `gt44` 超出单份 24,000,000 字节上限，`gt33` 含嵌入附件，预检停止。剩下 46 篇都完成普通测试，其中 `gt35` 没有明确目标。`gt29`、`gt35` 都没有可抽取的单词。
- 两项任务的批注独立编号。同一论文的普通第 8 条与单词第 8 条通常无关。每篇每种单词印法最多 12 条。
- [逐条结果](print.json)只含编号、归类和校验信息。`base`、`trial` 分别指 Reports、Print，唯一例外是 `skyFirst` 的 `trial` 指 Words。`All` 后缀代表全收。`=` 逐字写准，`.` 未写入，`h/H` 只少一个行末横线，`~/!` 其他偏差。`E/U` 的 `+` 只表示写入。每次运行保留独立文件。没有把网络等待或导出失败直接算作错贴。
- 每一批单词结果都由 PyMuPDF 1.26.5 和 PDFium 156.0.8076.0 分别读取 PDF 里真正的矩形和字符位置。第二引擎独立解析，但参照框仍来自同一套选区，并非第二套人工真值。普通高亮主评分用 PyMuPDF。

执行下列命令可在没有论文、浏览器和第三方 PDF 库时重算所有表。请在仓库根目录使用 Python 3.11 或以上。

```sh
python tests/benchmark/folio_printset.py
python tests/benchmark/folio_printstudy.py
```

如需重新生成副本，先按[构建说明](README.md#复验)生成 QA 阅读器，准备[第三方依赖](counters.zh.md#从出版方文件重新回读)。遵循 [arXiv 使用说明](https://info.arxiv.org/help/bulk_data.html)，仅使用允许取得的本地版本。程序没有联网下载整套文章的功能。`INPUT` 下是按实际版本命名的文件，例如 `2609.18909v1.pdf`。登记表有摘要的版本都要提供。下列大写名称均替换为本地绝对路径。每组使用不同的仓库外新目录，勿覆盖原始输入。

```sh
# PF_LAB 指向 PAIRS
python tests/benchmark/folio_printset.py --stage shelf --files INPUT
# PF_LAB 指向 WORDS
python tests/benchmark/folio_printreader.py shelf words --prepare PAIRS
python tests/benchmark/folio_printreader.py shelf words --run
python tests/benchmark/folio_printreader.py shelf words --gamma
# PF_LAB 指向 ORDINARY
python tests/benchmark/folio_printreader.py shelf ordinary --prepare PAIRS
python tests/benchmark/folio_printreader.py shelf ordinary --run
python tests/benchmark/folio_printreader.py shelf ordinary --gamma
python tests/benchmark/folio_printstudy.py --verify shelf --inputs WORDS ORDINARY
```

`--gamma` 使用单独运行于本机的 Gamma PDF 0.5.7。对照服务有限流，需遵循返回的等待时间。只做前两条离线复算命令无需启动服务。复验先导组时将 `shelf` 改为 `sky`。要重建当时的早期结果，在 `sky` 的 `--run` 命令加 `--early`，核对时改用 `--verify skyFirst`。
