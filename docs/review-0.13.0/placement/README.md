# 207 对新修订稿 · Reader 2 placement study

[中文交互报告](https://pageferry.100elephants.top/proof/compare.html?v=0.13.0-r2#reader2) · [English comparison](https://pageferry.100elephants.top/proof/compare.en.html?v=0.13.0-r2#reader2) · [English notes](#english-notes)

## 结论和适用范围

本轮所说的命中只指自动放回正确的页和印刷字形。所有批注均为模拟。真实用户的阅读意图、笔记是否仍然成立和愿意花多少时间复核都没有用这个分数衡量。

| 新修订稿上的实际导出 | 精确 | 偏差 | 暂缓 | 精确覆盖率 |
| --- | ---: | ---: | ---: | ---: |
| 旧线上版 R1 | 5,266 | 4 | 1,358 | 79.45% |
| 原实验版 | 5,288 | 4 | 1,336 | 79.78% |
| 当前阅读器 R2 | 5,297 | 2 | 1,329 | 79.92% |
| Gamma 默认 | 6,300 | 328 | 0 | 95.05% |
| Gamma 只取普通标记的模拟筛选 | 6,064 | 69 | 495 | 91.49% |

- 分母固定为 6,628。页码相同但多选标点、少了印刷连字符或两套引擎意见不同都算偏差。R2 写入且有参照的 5,299 条中，5,297 条精确，约 99.96%。这个条件比例不能推广到所有输出。
- 旧版 R1 与 R2 按文件和批注编号配对。15 对文件贡献全部 31 条新增命中，其中 29 条从暂缓变成命中，2 条原来多选标点。原有命中没有减少。R2 比原实验版多命中 9 条，差异都出现在开发集。留出集内两者的已知目标结果相同。
- 以 Gamma 默认为对照，双方都命中 5,160 条，仅 R2 命中 137 条，仅 Gamma 命中 1,140 条。R1 暂缓、Gamma 放对的 1,161 条中，R2 找回 23 条。还有 1,138 条 Gamma 放对、R2 暂缓。其中首选建议与参照同页且去空白后文字相同的有 1,101 条。968 条在该页文本层只出现一次，另 133 条不止一次。这个检查没有比较建议的选框。Gamma 只取普通标记的行使用同一次默认导出的状态进行筛选，未让真人逐一核对。
- 13,460 条里还有 6,250 条无可靠目标和 582 条改写项。前一组 R1 写入 997 条，原实验版和 R2 各写入 998 条。后一组页渡三个版本都未写入。对这两组不判对错。原始参照不齐，工具倾向写入的难度也不同。不能据此推断哪一款在任意文档中更准确。

## 选材与分组

| 子集 | 文档对 | 可判定 | R1 精确 | 原实验精确 | R2 精确 | Gamma 默认精确 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 开发集 | 103 | 3,340 | 2,709 | 2,723 | 2,732 | 3,155 |
| 冻结代码后验证 | 104 | 3,288 | 2,557 | 2,565 | 2,565 | 3,145 |
| 中文论文 | 19 | 859 | 624 | 624 | 631 | 806 |
| 英文论文 | 149 | 3,574 | 3,075 | 3,083 | 3,083 | 3,523 |
| 教材 | 5 | 410 | 296 | 300 | 301 | 326 |
| 技术手册 | 29 | 1,785 | 1,271 | 1,281 | 1,282 | 1,645 |
| 语种切换或中文文本层不足 | 5 | 0 | — | — | — | — |

前两行按开发阶段分，其余按文档类型分。两种拆分各覆盖全部 207 对。它们不能相加。每篇文献里的批注相关，教材也有同源版本。没有把一条批注当成一个独立读者。

1. [eLife](https://github.com/elifesciences/enhanced-preprints-data/tree/c5aa1efd961dbcae6131caf9ab189ad664d12ef6) 的 144 对公开版本分为两个 72 对组。另有 ACL Anthology 的 7 对 CCL 和 SIGHAN 修订稿。中文论文的七条新增来自[同一篇](https://aclanthology.org/2022.ccl-1.48/)，英文论文的八条来自六篇。
2. 另取 22 对 arXiv 修订稿。17 对中文正文的 677 个已知目标，三版页渡都是 453 条精确、224 条暂缓。ar17 首次按中文句号无法取样，改用半角句点，独列为 tbook。ar05、ar06、ar19、ar20 双侧可读汉字不足，和 ar22 的语种变化均保留在无参照记录里。不能据此宣称支持跨语言迁移。
3. 教材来自《南瓜书》、Hello 算法的三个语种或字形版和《动手学深度学习》。技术手册由 TeX Live 2020 和 2024 存档取得。ma09、ma12 的原件字节完全相同，评测前排除。所有有效来源和摘要在 sources.csv。TeX Live 链接指向包含相应 PDF 的公开归档。
4. 单独保留 24 对中文模拟重排，8 对旧手册复查以及 418 对旧数据的回归。模拟重排在 24 篇 CCL 论文的文本上重新排版，792 个已知目标中，R1 和实验版各命中 213 条，R2 命中 242 条，Gamma 默认命中 792 条。另有 168 条被删除或故意设置歧义的控制项，R2 未写入，Gamma 默认写入 168 条。不能把它们当作 168 处判错。
5. 8 对旧手册的 848 个已知目标中，R1 精确 608 条，实验版与 R2 各 615 条，三版均无已知偏差。Gamma 默认精确 751 条、偏差 97 条。另见下一节的单词复核。

## 原始记录之外查到了什么

- **bk07 第 21 条**。GNU Fortran 手册中高亮的单词是 Options。[13.4 版](https://gcc.gnu.org/onlinedocs/gcc-13.4.0/gfortran.pdf)第 24 页的标题挪到了[14.3 版](https://gcc.gnu.org/onlinedocs/gcc-14.3.0/gfortran.pdf)第 25 页。标题顶端相对书签的距离从 5.725 磅变为 24.654 磅，超出取参照的 24 磅范围。独立核对唯一目录目标、标题编号、下一句和七个字母的位置。R1 暂缓，实验版、R2 和 Gamma 都选中了新版字形编号 46–52。保留最初的 U 标记。
- **jh02 第 2 条**。两侧较短的上下文在旧稿重复。用两侧各 82 个字符的完整上下文与两段独立定位的前后文分别寻找。两者都指向第一页编号 2181–2186 的字形。R1 暂缓，其余三版写入的位置均吻合。对全部 144 对 eLife 做同类扩展后，与原有 2,512 个可复核目标均吻合，另得到 62 个补充目标。R2 写入 27 条，25 条吻合，2 条页码不同。Gamma 默认 34 条吻合、24 条页码不同、4 条字形不同。
- **ar21 第 68 条**。在 22 对 arXiv 的 834 条无原始目标记录上，以两种上下文办法补查。对 100 条找到附加参照。R1 和实验版此处将第 140 页句号后的左括号带入，R2 去掉了多出的括号。在页渡写入的 20 条里，R2 有 16 条通过附加参照，余下 4 条逐一用原件和邻近字形复查，均能对应。此检查不涵盖全部 998 条无参照写入。
- **重复引文**。jh36 第 50 条原文在旧稿第 34 页。预定目标是第 45 页回复内的转引，三个页渡版本都选了第 41 页的评审原文，Gamma 命中预定目标。补查中的 jh23 第 48 条、jh66 第 51 条也遇到重复，四者全选了评审原文，补充参照指向回复。页码偏差照记。另一处主表偏差是 ma20 第 107 条的逗号边界，两种引擎未能同时确认。
- **额外的反例**。另做 19 份输入变体、43 个检查点。R2 没有自动选入 27 条与署名或位置有关的笔记。原实验版放行了两条，分别提到旧页码和图号。8 条一般性笔记有 7 条被选入。保留刻意选进来的标点，临界位置略向左的两个对照暂缓。42 对旧压力测试里仍有 368 条需谨慎的控制项，0.13.0 初版、R1 和 R2 都写入 112 条。这一局限仍在，不能把笔记中的所有问题视作已解决。

## 假如直接接受首选位置

另做一次事后操作测试。从上面的文献中选 42 对，包括全部 19 对中文论文、5 对其他 CCL 与 SIGHAN、两组 eLife 各 5 对、两组手册各 3 对和 2 对教材。组内按公开旧稿的 SHA-256 排序截取。该测试有意多取中文材料，不能用来比较四个工具的总体表现。

原版网页 R2 打开自动迁移后，脚本在校样里逐页点选尚未选入、直接提供第一位置的单选按钮，最后保存副本。真实读者并未逐条检查。这 42 对有 3,157 条批注，其中 1,837 条有目标。自动模式命中 1,423 条、偏差 0、暂缓 414 条。模拟点选后为 1,719、4、114。新增的 780 条中还有 426 条无参照与 54 条改写项。不能把点选后的数字并入自动得分。

最初的界面测试脚本误用了读取计数的接口，第一份输入未完成。修正脚本后，原定 42 对全部完成。第一次补充判分时发现 6 份导出里有 7 个额外的跨页续标。核对对象顺序、续标名、相邻页和两个引擎的条数后，按主批注计一次。一个有单页目标却写到两页的断词项记偏差，余下 6 条保持无参照。主评测的阅读器、数据和判分程序均未因此改变。

另外，arXiv 的补查中 PDFium 返回 18 个含 UTF-16 代理对的选区。补查脚本最初不能直接转换为 UTF-8。严格按 UTF-16 合并代理对后继续，没有用替换字符充当匹配证据。

## English notes

The comparison uses the earlier deployed reader (R1), the unchanged experiment, the new browser build (R2) and a local guest export from Gamma. PageFerry started with automatic selection off and we enabled it for this experiment. No user files were used. All comments are simulated. This measures position, not the reader’s intentions or the continued validity of a note.

The table above counts exact, off and held against the same 6,628 targets in 207 new public revision pairs. The last line is a filter on Gamma’s default status, with only plain marks kept. It does not simulate a human who corrects individual mistakes. Full references were unavailable for 6,250 other marks and we kept 582 editorial cases separate. R2 placed 998 ungraded marks. A 99.96% match rate among the 5,299 scorable marks actually written cannot be applied to all marks or documents.

The study includes 144 eLife papers, 7 revised CCL and SIGHAN papers, 22 arXiv pairs, 5 textbook pairs and 29 manuals. Within arXiv, we retained five language shifts or pairs with little extractable Chinese as unscored. One sample used ASCII stops on a second, source-only pass. Two byte-identical manual pairs were dropped before scoring. Three of the textbook pairs represent the same work in different editions or scripts. The sampled documents and the marks inside them are correlated. We report counts, not a population estimate.

Changes were limited to the browser edition. The new MoonBit bridge checks chapter links, changes to individual byline symbols and the exact geometry of adjoining CJK punctuation. The browser checks sentence context, title and abstract identity, note wording, duplicates and other eligibility constraints. No thresholds were relaxed during the held-out comparison. R2 kept all previous exact matches. Its 31 gains came from 15 document pairs, including eight gains on five of the 104 pairs held out until the build was frozen. On this held-out panel the experiment and R2 tied on the known targets. Of 1,161 earlier holds that Gamma placed exactly, R2 recovered 23. Gamma placed 1,003 more marks exactly overall and recorded 326 more deviations than R2.

Three previously unscored marks changed physically. The GNU Fortran heading on page 25 missed the reference window by 0.654 points. We confirmed all seven letters in the mark “Options” with two independent PDF engines. A wider passage located a six-letter fragment in jh02. R2 removed a spurious parenthesis on ar21. They stay outside the main denominator. We also report specific cases where the reviewer’s original and a quotation in the authors’ reply conflict. We preserved the original targets even when a different passage seems plausible.

A further 24 controlled reflows, eight manual rechecks and 418 historical pairs are separate. Neither the negative controls nor the held-out subset should be added to the primary totals. The two paper sets also contain numbered marks without real prose notes. We tested 43 additional cases on 19 modified inputs, including explicit page or authorship references. R2 held all 27 at risk. The experiment selected two despite the wording in the note. The controls do not cover every phrasing.

A separate interface trial selected the first directly available proof option on 42 pairs by script. Of 780 additional marks, 296 were exact, four deviated, 426 lacked targets and 54 involved editorial changes. The seven additional continuation stripes across six PDFs were checked as parts of their original marks. These results stay outside the automatic comparison. The diagnostics also preserve valid UTF-16 surrogate pairs reported as separate code units in one engine.

## 如何复算 · Verification

解压整个目录，用 Python 3.10 或更新的版本运行下方命令。脚本只依赖标准库。它核对文件校验值、两种引擎的记录、逐项配对和分组统计，不能从摘要重建论文、原始选框或任何人的阅读意图。解压目录应保持原样。

Extract the whole directory and run the following command with Python 3.10+ and assertions enabled. It verifies the recorded counts and local checksums. It does not reconstruct third-party PDFs or run a new migration.

~~~sh
python -I -B recount.py
~~~

| 文件 / Files | 范围 / Scope |
| --- | --- |
| sources.csv | 239 对来源、语言、阶段、原件与测试输入的 SHA-256。文件链接可能指向存档。重排组只有旧文献来自公开来源。 |
| first.json · study2-lock.json | 最初读者、实验版、评分程序和本机 Gamma 镜像摘要，及在留出组处理前固定的正式候选与输入摘要。研究记录里的 web、lab、study2 在表中分别叫 baseline、experiment、candidate。 |
| decisions.csv · readers.csv | 按 group、document 和从 1 开始的 case 一一配对。P 为保留字形或目录参照，J 为断词，U 为未知，E 为改写或对照。仅 P 与 J 计入精确、偏差和暂缓。readers.csv 每串符号前有 v/，去掉前缀后按编号读取。两种引擎都标为等号才算精确。点号为未写入，加号为写入但不评分，其他字符都表示未通过严格标准。 |
| attempts.csv | 本轮 Gamma 的首次结果和采用的尝试。运行失败不记为定位偏差。 |
| locations.csv · delta.csv · locale-replay.json | 按真实导出的页码、类型、署名、颜色、不透明度、顶点与矩形汇总摘要。对 23 对 R2 有变化的文档和另外 9 对做双语复验，2,575 条决策和 1,495 条导出记录一致。 |
| held.csv | 对 R2 暂缓的 1,329 条已知目标的诊断。读取首选建议的页码与去空白文本，未实际确认。相同页和文字不证明框选了同一次出现，也不计为命中。 |
| evidence-8.json · journal-fragment.json | 手册短词与英文论文片段的补充证据。PDF 页码一般从 1 开始，journal-fragment 内部 page 和字形索引从 0 开始。 |
| journal-followup.csv · journal-coverage.json · repeated.csv · public-review.json | 英文论文的补查与重复引文所在部分。body 指作者回复之前的评审内容，reply 指回复里转引的评审。 |
| followup.csv · inspection.csv | arXiv 无参照条目。先用上下文补查，再单列四条原件检查。没有覆盖全部无参照条目，主表不改。 |
| ux-plan.json · ux-diagnosis.json · ux-stress.csv | 42 对事后操作试验的选材、统计和各条判分。trial 为点选后的输出。 |
| probes.csv | 19 份输入变体。matched 表示预定页和文字吻合。需回看的笔记即使文字吻合也应暂缓。 |
| regression.csv · history-audit.json | 旧数据分别取 0.13.0 初版归档、实验版归档和本轮 R2。初版与 R1 是不同网页构建。另复测 R1 的 42 对压力组。旧数据不补造 Gamma 成绩。 |
| summary.json · checksums.json | 双语实测页共用的统计与本目录内容摘要。摘要用于检验意外变化，未做第三方签名。 |

We paired the same inputs by document and one-based case number. P and J are scorable. E and U record writes only. Remove the v/ prefix from each string in readers.csv. Only a double exact mark from PyMuPDF 1.26.5 and PDFium 156.0.8076.0 counts. Scripted checks used local Chrome, with real PDF downloads. The anonymous ledgers include no document bodies or user notes. The historical baseline refers to the original 0.13.0 measurement in that archive. We also replayed its stress controls with R1. The secondary evidence is diagnostic and leaves the primary results unchanged.
