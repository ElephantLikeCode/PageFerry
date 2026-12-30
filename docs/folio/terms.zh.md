# 只划了一个词，能照搬到新版吗？

[试读审稿与回复](https://pageferry.100elephants.top/#reviews)　[第一次遇到的九条断词](revisions.zh.md)　[含整句的横线测试](lineends.zh.md)　[匿名逐条结果](terms.json)

在原先的专项测试中，多带一些上下文更容易自动写准。这次另找了 **60 篇未参与选规则的论文**，把批注缩到读者可能单独划下的一个词。另在同一批论文里照常取样。两次都用实际 PDF 的不同版本，笔记和选区由程序生成。两组不能相加，也没有测量真实读者的用时。

**版本说明**　下表保留第一次试验的程序和结果。后来加入了连续三页的页码核对和完整复合词检查。这 60 篇已成为开发样本，见[新的独立测试](counters.zh.md)。

## 少写和写偏的代价不同

下文每格依次为 **逐字写准 / 写入有偏差 / 没写入**。要求副本上的批注与预定页码和目标字形集合完全对应。多圈、少圈、位置不同都记作偏差。未写入保持空白，留给读者判断。

| 操作 | 单词 635 条 | 普通取样中有明确目标的 1,610 条 |
| --- | ---: | ---: |
| 页渡勾选自动迁移 | 416 / 0 / 219 | 1,481 / 1 / 128 |
| 页渡试验规则 | 419 / 0 / 216 | 1,481 / 1 / 128 |
| Gamma PDF 0.5.7 默认 | 549 / 86 / 0 | 1,556 / 54 / 0 |
| 页渡模拟接受所有首选 | 630 / 5 / 0 | 1,603 / 7 / 0 |
| Gamma 模拟接受所有首选 | 549 / 86 / 0 | 1,556 / 54 / 0 |

模拟全收表示把软件给出的第一个候选都写入 PDF，没有候选就留空。主动核对后选择其他位置的人可能得到不同结果。单词实验中两款软件的自动写准数和写入数均用 PDFium 再核对过，和 PyMuPDF 的判定一致。两种实现仍使用同一套参考位置。

### 哪种单词最容易被搁置

| 旧版到新版的印法 | 数量 | 页渡自动 | 页渡全收 | Gamma 默认 |
| --- | ---: | ---: | ---: | ---: |
| 两版在同处断行 S | 436 | 410 / 0 / 26 | 436 / 0 / 0 | 435 / 1 / 0 |
| 断行改为连写 R | 22 | 1 / 0 / 21 | 22 / 0 / 0 | 22 / 0 / 0 |
| 连写改为断行 A | 10 | 0 / 0 / 10 | 9 / 1 / 0 | 10 / 0 / 0 |
| 两版断点不同 M | 2 | 0 / 0 / 2 | 2 / 0 / 0 | 0 / 2 / 0 |
| 行末横线移到行内，仍有横线 D | 83 | 2 / 0 / 81 | 82 / 1 / 0 | 0 / 83 / 0 |
| 行内横线移到行末 K | 82 | 3 / 0 / 79 | 79 / 3 / 0 | 82 / 0 / 0 |

Gamma 在 K 方向全部写准，反过来的 D 方向却没有一条逐字写准。页渡的候选往往能找回这两个方向，但自动写入的只有 5 条。仅凭这组数据无法把某种错误归因于另一软件的内部实现。

[试验规则](../../tests/benchmark/folio-terms.js)要求两边都是有完整边界的同一个词，候选在同一页，首选的上下文有足够优势，再检查周围文字、拼法和行末几何。它只在 `fz09` 增加 3 条，恰好是 R、A、M 各 1 条，另 59 篇的结果未变。普通样本也没有增益。**保留这条规则供复现，未纳入本次发布的阅读器。**

### 普通样本中还有哪些风险

在 3,185 条普通批注中，1,610 条有明确位置。Gamma 的 54 条偏差中，38 条只少圈了一个行末横线。另有 192 条附近内容已改，页渡自动写入 0 条，Gamma 默认写入 190 条。其余 1,383 条目标不确定，分别写入 263 和 1,257 条。后两类只统计是否写入，不能推算准确率。

页渡自动的一条偏差值得打开原页看。编号 `fz59` 的第 50 条来自 [eLife 98031 第一版第 21 页](https://raw.githubusercontent.com/elifesciences/enhanced-preprints-data/c5aa1efd961dbcae6131caf9ab189ad664d12ef6/data/98031/v1/98031-v1.pdf#page=21)。[第二版第 24 页](https://raw.githubusercontent.com/elifesciences/enhanced-preprints-data/c5aa1efd961dbcae6131caf9ab189ad664d12ef6/data/98031/v2/98031-v2.pdf#page=24)是审稿人的意见，[第 26 页](https://raw.githubusercontent.com/elifesciences/enhanced-preprints-data/c5aa1efd961dbcae6131caf9ab189ad664d12ef6/data/98031/v2/98031-v2.pdf#page=26)在作者回复里再次引用。两处最近的小标题都写着 *Summary*。两款工具选了第 24 页，事先确定的参照在第 26 页。两个位置都有道理，统计仍按原参照扣分。

这个例子促成了「对读」里的**同页上文**。打开「更多示例」中的「审稿与回复」，可以看见两段相同的话由不同标题引出。点「去这里核对」可切换位置，只有确认后才写入这条待办。示例是[虚构的潮位观测稿](../../tools/folio-reviews.mjs)。自己的文件可以从「改动总览」的「多处匹配」找候选。若已自动写入，请先看对照，必要时退回这条再选。

[MoonBit 的标题提示](../../proofread/sections.mbt)只读每处选区前的同页完整行，最多 48 行、4,800 个 UTF-16 单元。只有至少两处新版候选有可区分的标题才显示。不推断作者，不改变候选次序或自动决定。双栏、跨页和文本层读取顺序异常时，请打开原页核实。

## 复核

- [抽样程序](../../tests/benchmark/folio_termset.py)先固定版本与名单。`fz01–12` 来自 [ACL Anthology 的四个文集](https://github.com/acl-org/acl-anthology/tree/e338cafdb85b80593a280a03b1a7ad5ba6a8764d/data/xml)。`fz13–36` 与 `fz37–60` 分别是 [eLife](https://github.com/elifesciences/enhanced-preprints-data/tree/c5aa1efd961dbcae6131caf9ab189ad664d12ef6) 的第二版至第三版和第一版至第二版。每批 24 篇，排除之前的 271 个 eLife 编号和相应版本。120 个文件按 SHA-256 查重，与已核对的 2,490 份历史文件和 136 份横线专项文件没有重合。
- [两项任务](../../tests/benchmark/folio_termcases.py)分开生成。单词按每篇每种印法最多 12 条抽取，不向两边加字。普通样本沿用[旧方案的参照规则](revisions.zh.md)。挑战性分层的比例不能代表任意论文中的出现频率。
- [匿名记录](terms.json)中同一行按批注编号排列。`base`、`trial`、`gamma` 是三个自动模式，`All` 表示全收首选。`=` 是逐字命中，`.` 是未写，`h/H` 只少末尾横线，`~/!` 是其他偏差。小写 h 与波浪线标记接近的结果。P、J 是有明确位置的原印法与换行拼接，E、U 是改动和未知，只用 `+` 记录写入。全收模式里页渡另有 3 条未知目标跨两页，已核实续页框和正文分别保存，按 3 条笔记计一次。
- 只需 Python 就能从记录复算表格。普通样本和单词样本须各自计算。用 `--verify` 会从原论文和实际导出重算。需要保留两套完整的本机数据及运行记录，仓库不附论文、批注正文或第三方软件。

```sh
python tests/benchmark/folio_termresults.py
python tests/benchmark/folio_termresults.py --verify WORDS ORDINARY
```

若可合法取得相同版本，按[构建说明](../build.md)准备依赖和 QA 阅读器。在仓库外设空白目录 `PAIRS`，将环境变量 `PF_LAB` 设为它的绝对路径。仅 `--fetch` 步骤会从出版方获取论文。准备 `XML_DIR` 和 `ELIFE_TREE` 时使用上面的固定版本。

```sh
python tests/benchmark/folio_termset.py XML_DIR ELIFE_TREE --fetch acl
python tests/benchmark/folio_termset.py XML_DIR ELIFE_TREE --fetch journal
```

分别把 `PF_LAB` 切换到新的 `WORDS` 与 `ORDINARY` 绝对路径，各执行一组。复验还依赖 PyMuPDF 1.26.5、pypdfium2 5.14.0 与 PDFium 156.0.8076.0。

```sh
python tests/benchmark/folio_termcases.py PAIRS words
python tests/benchmark/folio_termreader.py --run words
```

```sh
python tests/benchmark/folio_termcases.py PAIRS ordinary
python tests/benchmark/folio_termreader.py --run ordinary
```

以上两组命令生成页渡的导出。若已单独安装本机 Gamma 0.5.7，且服务在 `127.0.0.1:19041` 上运行，可分别在两套目录下将 `--run` 换成 `--gamma`。这个选项只用上面核过摘要的公开测试输入，保留已有记录。遇到服务限流请按服务提示等待，未完成时保留异常与已有文件。缺少这些导出时，请使用第一条复算命令和[离线示例测试](../../tests/folio-reviews.mjs)。
