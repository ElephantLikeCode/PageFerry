# 如何看这份实测数据

这些是公开材料和程序生成的测试记录。浏览报告看结论，在这里可以查到某一条在每种模式下的结果。没有附上论文、真实评论、手写原始轨迹和竞品的 PDF 输出。出版方的原件请从公开来源按需获取。样本的授权只适用于各自的材料。

## 先看一条

解压根目录下全部五个 Python 文件到压缩包旁，分别是 check_data.py、field_checks.py、readback_checks.py、plate_numbers.py 和 shelf_checks.py。用 Python 3.10 或更高版本运行下列命令即可重新核对。只用标准库，无需安装应用。

```
python check_data.py PageFerry-data.zip
```

打开根目录的 results.csv，筛选 group 为 confirm、id 为 ar36/case-0001。按 method 切换工具。每条记录都属于某一种输出方式。行数包含同一条标记的多次比较，不能据此声称测试过几十万名用户。文件索引 public-inputs.json 记录源文件、目标文件和评分依据的摘要。collection.json 列出包中各文件的 SHA-256 以及和报告哈希字段的对应关系。这些摘要可检查前后是否一致，未做第三方认证。

| 列 | 含义 |
| --- | --- |
| group 与 id | 试验组和条目。比较两种方式时同时对齐这两列 |
| kind、subclass、witness | 选区类别、细分条件和参考位置的依据 |
| unique_page | 1 代表有可核实的目标。0 中要区分无法确定、删除、复页和争议样本 |
| truth、prediction | 目标和实际落点的指纹，含页码和字形集合，没有原文 |
| outcome、exact | 偏差、暂缓、失败、无坐标等状态。严格相同才是 1 |
| overlap90、f1 | 所在页正确时比较字形集合重合度。只作宽松指标 |
| body_ok | 输出的注释正文是否保留。只给位置的引擎没有副本 |
| literal_copy | 重新读出的底层文字是否相同。相同词可能出现在错误的位置 |
| page_text | pdfanno 的建议页和匹配文字是否正确。有些没有可写的坐标 |
| rebuilt | 从嵌入式选区重建的输入是否仍然一致，个别适配器才有 |

## 目录

- 根目录的主账本含 15 组试验。confirm 在算法锁定后才评分。开发组 dev 和早一轮留出组 hold 用途不同，不混为同一组。candidate-059 是工程复测，gcc 是手册换版。
- readers 与 reserve 是两批公开审稿材料。reviews 取真实划线区间并统一高亮类型，对照出版件。reviewneg 另做删页、复页、换序。未核实项留在 CSV，既不算错误也不算正确。audit 是从首组未核实项里再抽的补充判读。
- 两批下面的 cleanfront 与 cleandup 检查保留类型与关联关系的对象，注释内容换为编号。glyph 另查坐标变化后是不是仍然覆盖同一批字形。render 用 MuPDF 和 PDFium 分别关掉批注层检查底页。authentic 用原始审稿附件，未改写正文，文件中只记录汇总。
- variants 对同一份样本补跑新的页渡版本和 Cloner 的其他设置。selector 记录用 Hypothesis 的定位函数返回的位置。不同工具的首选建议、自动建议以及实际 PDF 输出不可以直接当作同一种能力。
- follow-up 是独立新增的 16 对论文，内部组名仍是 hold。先前几组不含这些条目。其 selector 目录里的两种模式没有重复写进主 CSV，汇总表计入两者。contrasts 给出以多种方式为基准的成对差异。
- ink 从 UCI Pen Digits 的测试文件生成练习册。inkfront 只加封面，inkstress 重排、删页、复页并改动部分图形。ledger 和 extension 分别对应预先登记的对照和后续增补。pf063_order 由脚本提供真实的顺序判断，单列为辅助操作。不能从测试结果推断人在所有文件上都会判断正确。
- run-correction 记录本地测量脚本重名造成的失效和重跑。extra-time 在更长的运行时限下补查超时结果，用于敏感性分析，主成绩保留原时限。checks 收录表单、较大文档和选区输入等检查。

## 方法名

pf058 为页渡 0.5.8，其他版本同理。_all 表示接受待核对的首选，_top 是首选定位，_plain 按程序提示过滤建议，_guided 需要正确页码。gamma 为 Gamma 默认导出。cloner、align、exactmap 使用 Cloner 自动找页，再分别按内容、页面框、原坐标放置，fixed 固定页码。maforn 为 pdf-annotations-transfer。zotero 与 margin11 分别是 PDF Update 和 MarginCarry 的原阅读器定位代码。margin 使用另一套文字提取方式。hypothesis 与 quote 是选择器的两种输入。pdfanno 用 diff 输出。

## 边界

确认次数是脚本执行的决策数，未做真人耗时调查。图文附件和手写本的对照有人工构造的新版。数字笔迹来自 E. Alpaydin 和 F. Alimoglu 的 Pen-Based Recognition of Handwritten Digits，1996，[UCI](https://doi.org/10.24432/C5MG6K)，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 标注。轨迹经缩放和重新排版。论文对齐来自 [arXivEdits](https://github.com/chaojiang06/arXivEdits)。期刊的出版链接见 readers 和 reserve 内的索引。可复查的评分脚本在配套源码的 tests/benchmark 下。

## 本轮增补

- `additional/` 下有多批相互独立或重用原件的对照。每组以自己的登记、输入摘要和方法列表为准。最早的试验用 0.5.8，后续的 0.9.9 及扩展各有记录。软件名下出现 failed、empty、extra 时分别查运行、是否产出和几何匹配，不要合成一个错误率。
- `library` 和 `supplement-sheets` 是带原生批注的公开 PDF。加封面、缩放和删重页复用原标记。`clean-pages`、`surfaces`、`retention` 是补做的定位、字形与作者核验。比较初次和复测时不要从中逐条挑最佳值。
- `guides-cn`、`proceedings`、`bind40` 和 `python-manuals` 中的版本来自出版物，分数用的选区由程序添加。正文变更、重复与未核实各有状态。`review40` 只模拟理想重选。不要把有参考答案的成绩称作自动定位。
- `zotero-study` 内的 zotero 表示页渡勾选导出专用字段，standard 表示同一应用未勾选，reader 为校对版。这里的 zotero 与论文定位表里的 PDF Update 含义不同。四份上游带注文件和一份自制的 96 条原件分开核实。PDF 位置数、实际读入的条数、属性齐全的条数不等价。
- 原始运行记录只发布匿名指标和摘要。未提供手写原图、人物姓名、私有路径和 PDF。代码和计数能校验统计一致性，单凭压缩包不能独立恢复每个选区。

## 后续材料

- `additional/annual`、`additional/checked`、`additional/follow` 对应三批相互不重叠的美国联邦法规年版节选。编号是节选，多个节选出自同一卷。先看 `public/ledger.json`、`public/positions.csv`，再看 `second` 的读回。新版续页程序在第二批做的补查与最后一批独立比较分开。
- `additional/keys-check` 是段号变化后的补充判据。`additional/annual-delay` 单独记录把两件限时任务放宽到 1,500 秒的结果。两者都保留原始统计。
- `additional/desk-notes-v2` 记录完整 Desk 的网页操作和下载回读。关、开各 3 份文件，在两种宽度重复。几何位置需一一对应，再看读入的笔记与署名、标签和引文。读回摘要不含这些字段的原文。
- `additional/desk-fixtures` 和 `additional/desk-renewed` 是上游原件和另两套笔记的 Desk 下载结果。z06 没有适用字段，两次都没有开关可选。原读入工具能识别 14 条，原始 PDF 有 17 条。
- 交互式复核量模拟来自 review05.json 的 trials.fields.workload，分组代码由 field_checks.py 对照原始条目重建。按原顺序和反向选择相同条数，检查两侧残留偏差、还要处理的条数和已经重选的首选。不要把重选次数解释成分钟数。
