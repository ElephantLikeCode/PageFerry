# 一条高亮里，两种横线

[在网页中对照两座栈桥](https://pageferry.100elephants.top/#piers)　[试用说明](README.md)　[最初的九条](revisions.zh.md)　[MoonBit 接口](../../proofread/README.md)　[只划一个词的测试](terms.zh.md)

旧稿写的是 *long-term drift in the tide gauge after recalibration*。笔记只提到东栈桥。新版有两处看似相同的文字。

- 西栈桥这句没有断行，前面却写着 *no evidence of*。
- 东栈桥这句排成三行。第一行结尾的 *long-* 和下一行开头的 *term* 之间要保留连字符。下一处 *recalibra-* 换行接 *tion*，对照旧版应拼回一个词。

在首页点「更多示例」→「两座栈桥」。先点西栈桥，点「用旧版选区查找」回到列表，再看东栈桥。点「使用选中位置」后仍要「确认这条」。导出并重开 PDF，可在东栈桥看到一条横跨三行的高亮，附原笔记。两版都是[虚构练习](../../tools/folio-piers.mjs)。

## 先区分两项任务

| 读者的操作 | 比较的版本 | 观察什么 |
| --- | --- | --- |
| 勾选自动迁移并导出 | 申报时的[存档网页](https://github.com/ElephantLikeCode/PageFerry/blob/776e92f719fc2da9cdca8d5433f3d765d80232e2/index.html)与断词修订版 | 在新版 PDF 的实际字形上落对多少，写偏多少，留待复核多少 |
| 主动点「用旧版选区查找」 | 断词修订版与加入混合查找的网页 | 能否搜到**完整选区**，模拟确认后的副本是否圈到对应的字 |

第一项比较的断词修订版对应构建文件 `dist/PageFerry-Paired.html`。第二项只增加手动查找、解释和示例。两次试验用了部分相同论文，结果不能相加。测试对象为公开出版物的实际不同版本，批注是程序生成的。实验没有调查真实读者的选择或节约的工时。

## 自动迁移的 1,060 条专项测试

从[五个 2026 年 ACL Anthology 文集](https://github.com/acl-org/acl-anthology/tree/e338cafdb85b80593a280a03b1a7ad5ba6a8764d/data/xml)符合条件的 142 对中，按[原顺序](../../tests/benchmark/folio_parallel.py)使用此前没选的 70 对。保留原试验的两个缺失编号，不把它们调到这次来。新增组中 `fy19`、`fy31` 超过大小限制，`fy66` 没有可用的选区，均未补抽。获得的 136 个版本文件按 SHA-256 去重，与此前登记的 2,490 个论文文件无重合。67 对产生 1,060 条可检验高亮。

[取样程序](../../tests/benchmark/folio_linecases.py)只找实际行末的横线，检查同一文字块中的下一行、列位置和方向。用两侧各 32 个非空白字符核定唯一对应，排除有两种可能拼法的窗口。按固定散列顺序选择单词或向两侧各延伸 12 个检索单位的选区。每种情形每篇最多 12 条，两边的选区都不得与已取选区重叠。这样能多测断词，同时会偏向原句保留、局部上下文清楚的修订。这组**不能估计**断词在一般论文中的频率。

用断网浏览器交替打开两版网页，在同一输入上点击正式控件。两个版本分别下载 66 份副本，`fy39` 两版均无可导出项，按暂缓保留。Gamma PDF 0.5.7 在本机用同样输入运行。下表每格按 **精确 / 偏差 / 暂缓** 计。精确须新版页码和高亮覆盖的有序字形完全一致。

| 情形 | 条数 | 申报版自动 | 断词修订版自动 | Gamma 默认 |
| --- | ---: | ---: | ---: | ---: |
| 两版同处换行 S | 804 | 785 / 0 / 19 | 785 / 0 / 19 | 804 / 0 / 0 |
| 旧版换行，新版连写 R | 112 | 0 / 0 / 112 | 10 / 0 / 102 | 101 / 11 / 0 |
| 旧版连写，新版换行 A | 110 | 0 / 0 / 110 | 9 / 0 / 101 | 96 / 14 / 0 |
| 断点挪动 M | 10 | 0 / 0 / 10 | 2 / 0 / 8 | 8 / 2 / 0 |
| 旧版行末横线在新版行内保留 D | 12 | 0 / 0 / 12 | 1 / 0 / 11 | 0 / 12 / 0 |
| 旧版行内横线在新版恰好位于行末 K | 12 | 0 / 0 / 12 | 0 / 0 / 12 | 10 / 2 / 0 |
| **合计** | **1,060** | **785 / 0 / 275** | **807 / 0 / 253** | **1,019 / 41 / 0** |

- 新增写准 22 条，分布在 10 篇，其余 57 篇不变。两版共同写入的范围没有变动。545 条单词级高亮只多写准 1 条，515 条延长选区多写准 21 条。断点发生实际变化的 R、A、M 共 232 条，页渡只自动写准 21 条。
- Gamma 默认写准数更多。按篇比较写准数，页渡自动在 1 篇领先、43 篇持平、23 篇落后。Gamma 有 6 条偏差在同页字形 F1 ≥ 0.90，41 条中没有只差一个行末连字符的情况。这里与[一般论文修订](revisions.zh.md)的结果不同。
- 两边都模拟接受所有首选，再导出回读。页渡为 **1,038 / 20 / 2**，Gamma 仍为 **1,019 / 41 / 0**。接受所有首选会把偏差也一起写入。不能把它当成默认模式的成绩。
- 主评分用 PyMuPDF 1.26.5。[第二次回读](../../tests/benchmark/folio_pdfium.py)用 pypdfium2 5.14.0 与 PDFium 156.0.8076.0，独立读取注释四边形和其中的字符。参照框仍来自同一份目标标记，两种读取器的相符不保证参照正确。两个引擎都判位置精确的有页渡 807 条、Gamma 1,017 条。两边引擎对 Gamma 的 2 条判定不同。
- 再要求两个引擎在旧选区和新参照框内读出的文字一致。做 NFKC 与空白归一，仅恢复 PDFium 明确标为连字符的相应控制码。页渡为 **804** 条，Gamma 为 **997** 条。页渡 3 条的提取文字不一致，其中 1 条是本次新增。没有把这类差异算成丢批注，也不把位置吻合等同于文本完全相同。

## 手动找回横线作用不同的一整句

以行内与行末互换的 25 个位置为起点，包括被重合限制筛掉的 1 个。从每处向两边寻找最近的另一处普通断词，要求在各自版本的同页、连续印刷行内。去掉横线和行隙后其他字符、大小写及标点必须相同。跨度上限 400 个检索单位，任一版不超过 440 个实际字形。[选择程序](../../tests/benchmark/folio_windows.py)只读取原文和参考位置。

另取之前登记的 **164** 对论文做跨组检查，包含第一稿到第三稿的 48 对 eLife、两批合计 97 对论文集和第一稿到第四稿的 19 对 eLife。每篇只取最短的一个合格片段。17 篇中 16 篇出自论文集，1 篇出自第一稿到第三稿。此次没有新增加 164 篇论文。

| 集合 | 未找到合格片段 | 测试片段 | 原查找返回唯一位置 | 新查找返回唯一位置 | 两个引擎都核准副本位置 | 同时显示两种拼法依据 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| [25 个起点](compounds.json) | 6 个起点 | 19 段，10 篇 | 0 | 19 | 19 | 17 |
| [另 164 对论文](compound-check.json) | 147 篇 | 17 段，17 篇 | 0 | 17 | 17 | 15 |

这是特意选择两种横线并存的片段，检验一个具体的检索盲区。两版都关闭自动迁移，选择「另找位置」或无候选时的查找入口，再点击「用旧版选区查找」。恰有一条结果时，脚本才模拟读者点选、确认并下载。初次试跑只用了有候选时的入口，漏开一项。补上无候选入口后从头重跑。**旧查找没有返回完整选区，不代表旧版没有其他候选，也不能把新查找的 36 条算成 36 条自动迁移。**

[查找核心](../../proofread/mixed.mbt)先在不含词中横线的索引上按 KMP 搜索，再逐处核对两侧印法。印在行内的横线必须有相同的对应符号。仅有版面证据的行末横线可以在比较时省略。新位置排在原有命中之后，点选时仍使用印刷坐标。不会改写原文或自动勾选。

[拼法解释](../../proofread/breaks.mbt)另看两版的原始大小写和换行。用实际输出的提示核对字形后，32 组都能在两版同一字母间找到一条保留的横线和另一处可拼接的断点。4 段只提供候选，没有两种拼法提示。专名、同处断行、大小写差异、图像文字等情形都可能缺少足够证据。片段相符不表示词义或引用结论相同。

## 怎样复查

只从分类重算时，下面的 Python 命令使用标准库，不读取 PDF。不要开启 Python 的优化模式。

```sh
python tests/benchmark/folio_linegrade.py
python tests/benchmark/folio_windowread.py
```

[逐篇分类](lineends.json)中大写为单词，小写为延长选区。五个结果字段 `before`、`after`、`gamma`、`accepted`、`gammaAccepted` 依次表示申报版、修订版、Gamma、页渡全部首选和 Gamma 全部首选。等号表示精确，点表示暂缓，波浪号表示近似，叹号表示其他偏差。`h/H` 单列少一个行末横线的近似和非近似情况。`afterView` 与 `gammaView` 记录 PDFium 的几何核验。`sourceText` 与 `targetText` 中的小写 `h` 表示恢复明确标记的横线后文字一致，其他字段含义不变。手动查找的数组依次记录入口可用性、命中数、混合命中数、三位回读码和提示数。三位依次是主评分、PDFium 位置、目标提取文字。`null` 表示没有合格片段。

在[固定工具链](../build.md)上运行网页和纯 MoonBit 测试。穷举程序对照独立枚举的 22,186 种短串组合，包含 16,410 个无相容拼法的反例。混合查找补回 2,672 个组合。它覆盖了这些构造，不构成任意真实文档的正确性证明。

```sh
moon run cmd/quote --target wasm-gc -- --breaks
moon run cmd/quote --target js -- --breaks --json
python tools/build_folio.py --test
node tests/folio-mixed.mjs
node tests/folio-compounds.mjs
node tests/folio-piers.mjs
```

若有权取得相同论文，使用仓库外的目录。最初的 XML 目录、下载限制和版本见[普通取样说明](revisions.zh.md)。把 `PF_LAB` 设为新的绝对路径 `TARGETED`。仅加入 `--fetch` 时获取出版方的文件。输入、输出及查找提示原文只保留在本机。准备环境需要 PyMuPDF 1.26.5、pypdfium2 5.14.0 和与实验一致的 PDFium 版本。

```sh
python tests/benchmark/folio_lineends.py XML_DIR --fetch
python tests/benchmark/folio_linecases.py
python tests/benchmark/folio_windows.py
node tests/benchmark/folio-paired.mjs prior.html TARGETED --line-ends PAIR_OUTPUT
python tests/benchmark/folio_linegrade.py --verify TARGETED PAIR_OUTPUT ADAPTER_OUTPUTS
```

最后一步还需要保存的 `ADAPTER_OUTPUTS/pfreader13` 与 `ADAPTER_OUTPUTS/gamma` 两套逐篇导出、摘要和运行记录。前者是带测试接口的阅读器，其自动位置逐条与网页导出核对，后者来自本机部署的独立工具。两套记录、原论文和历史网页不会随库分发。没有它们时可复算公开分类或使用合成示例。

为补充组另设空白的 `PF_LAB`。将已有三批材料分别置于 `PARENT/distance`、`PARENT/parallel` 和 `PARENT/later` 下，运行 `python tests/benchmark/folio_compoundcheck.py PARENT`。对两组分别执行下列命令。`STUDY` 表示相应研究目录，`OUT` 和 `TIPS` 为仓库外尚未创建的目录。网页脚本只读样本清单和 PDF，不读目标框。

```sh
node tests/benchmark/folio-compounds.mjs STUDY OUT
python tests/benchmark/folio_windowread.py --verify STUDY OUT
node tests/benchmark/folio-compounds.mjs STUDY TIPS --tips
python tests/benchmark/folio_tips.py STUDY TIPS
```
