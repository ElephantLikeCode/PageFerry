# 同一句话，笔记属于哪一栏？

[试读《港湾来信》](https://pageferry.100elephants.top/#chapters) · [筛选结果与 CSV](https://pageferry.100elephants.top/evidence.html#source) · [抽样方案](chapter-plan.json) · [匿名逐条记录](chapters.json) · [计数代码](../../tests/benchmark/folio_chapterstudy.py)

在审稿意见上写「请补拍摄时间」，和在作者回信上写「校样还要再核一次」，可能划中完全相同的一句话。这里假设读者希望把批注留在原来的栏目。想追踪原话的所有引用，可以有不同的判断。

页渡先做自动迁移。遇到一组可核对的意见和回信，会另外提供**按原章节核对**。勾选哪条，由读者决定。实测中的成组确认模拟勾选每一条可以成组的建议。文中给出的是导出副本里的总数，已包含自动写入的批注。

## 只看新版仍有原位置的 244 条

| 新版原话的位置 | 页渡自动 | 页渡成组确认后 | Gamma 默认 | Gamma 接受全部建议 |
| --- | ---: | ---: | ---: | ---: |
| [两边都有](https://pageferry.100elephants.top/evidence.html#source/both)，150 条 | 26 / 0 / 124 | 122 / 0 / 28 | 103 / 47 / 0 | 103 / 47 / 0 |
| [仅在原栏目](https://pageferry.100elephants.top/evidence.html#source/same)，94 条 | 37 / 0 / 57 | 68 / 0 / 26 | 93 / 1 / 0 | 93 / 1 / 0 |
| [原栏目尚在](https://pageferry.100elephants.top/evidence.html#source/surviving)，244 条 | 63 / 0 / 181 | 190 / 0 / 54 | 196 / 48 / 0 | 196 / 48 / 0 |

每格依次为 **原栏目和字形都对 / 写入其他位置或选区有偏差 / 未写入**。同一篇可以同时有两类批注。合计只包含上面两行。下文已失去原位置的批注单列。

- **两边都有原话时**，页渡成组确认和 Gamma 默认共同写对 89 条，只有页渡写对 33 条，只有 Gamma 写对 14 条。两者都没写对的另 14 条，页渡没有写入，Gamma 写在了另一方。
- **只有原栏目保留原话时**，Gamma 默认多写对 25 条。两者都写对 68 条，另 1 条页渡未写，Gamma 有偏差。
- 合起来，Gamma 写对的总数多 6 条。按篇比较，页渡成组确认写对更多的有 16 篇，Gamma 默认写对更多的有 18 篇，32 篇持平。页渡自动模式的主要代价是留给读者的条目多。这组有意挑选了审稿引文，不能外推为整本 PDF 的表现。

## 只剩对方的原话

[另 116 条](https://pageferry.100elephants.top/evidence.html#source/other)分布在 56 篇。只能对上另一方的引用时，这里没有符合条件的落点。页渡自动和成组确认后都没写入这 116 条。Gamma 两种模式都把 115 条移到了另一方，1 条有其他偏差。**不写入也不计作写对。** 每条允许保存一次，所有模式均未观察到重复写入。

## 成组确认多做了哪些事

50 篇各需 4 次点击，从改动总览进入核对表、勾选本页并确认。每篇有 1 至 6 条可勾选，共多写对 127 条。14 篇只有一条可勾选。没有可勾选项的 16 篇中，9 篇打开总览便结束，7 篇还打开核对表。计数不含装入 PDF、阅读、检查副本、下载、测试撤销的时间。这些数据没有测量人的实际用时，也无法证明对每篇都更快。

仍有 54 条本可找回。31 条列在核对表里但不能勾选，其余 23 条不在表里。单独做的[定位诊断](../../tests/benchmark/folio-roleholds.mjs)只记录第一道未通过的检查，不修改实测分数。

| 先停在哪一步 | 条数 |
| --- | ---: |
| 前后文共同的字数或选区长度不足以成组选取 | 30 |
| 还有其他风险提示 | 1 |
| 不满足逐字候选的基础条件 | 9 |
| 比较原栏目与候选时得不到唯一合格的匹配 | 7 |
| 新位置的出处判断有冲突 | 6 |
| 原位置缺少可用的栏目或编号信息 | 1 |

文字相同也可能换了发言人。同一编号的审稿人可能已换人，栏目也不能证明语义没变。涉及结论、数量或否定词时仍应打开原页。

## 自动模式修正了哪些误放

[上一轮](voices.zh.md)在 `hr44` 同一篇里有两处跨栏误放。参考文献可能出现在回复中，只看最近的小标题会失去更早的回复边界。新版 MoonBit 的 [chapters 包](../../proofread/chapters/README.md)保留较早的标题路径。标题中断或冲突时停止自动迁移。成组确认另查审稿编号、原样选文、两侧文字、测量值变化和选区冲突。保存前再查一次，操作可以撤回。

下表把看过的两组和新的 72 对论文分开。前两组用于开发。每格为**写对 / 跨栏**，包括原位置已经消失的情况。未写入数等于该组总条数减去这两项。本表各模式没有其他偏差。

| 测试记录 | 任务数 | 原位置还在 | 上版自动 | 本版自动 | 本版成组确认后 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 开发用的 gu | 316 | 207 | 63 / 0 | 63 / 0 | 162 / 0 |
| 用于排错的 hr | 334 | 229 | 72 / 2 | 72 / 0 | 183 / 0 |
| 新抽的 jc | 360 | 244 | 63 / 3 | 63 / 0 | 190 / 0 |

在新抽的 jc 上，自动写入的变化只有 `jc53` 的第 1、2、3 条。上版把 3 条审稿批注都放到了回复里，本版让读者核对。错例来自同一篇，不能当成三篇独立证据。

## 如何抽样和复核

1. [先登记抽样](../../tests/benchmark/folio_chapterset.py)，排除研究过的 679 个 eLife 编号和 1,358 个 PDF。可用第三版较少，预先按 1→3、2→3 各 12 对及 1→2 的 48 对取样。获取 144 份 PDF 和同版的 144 份 XML。05、17、19、51、55 没有可用的章节边界，65 不满足任何分层条件。6 篇保留在登记里，未补抽。66 篇产生 360 条。
2. 沿用[前次的选取方法](voices.zh.md#测试如何约束选择)。逐字查找单行短语，要求纸面出现次数和 JATS 栏目一致。六种来源与去向，每篇每类最多两条。两款工具只获得带中性编号的旧 PDF 和新版 PDF。XML、栏目标签和正确坐标都不参与匹配。
3. [核对前固定的版本](https://github.com/ElephantLikeCode/PageFerry/commit/08d38eb9194b8c7072a79d290f901978eb64cde3)对应的阅读器 SHA-256 为 `864637c533fe60a8c906680b51acce8069c5c0a466149b0b9be9b060997accbb`。离线浏览器打开实际页面，操作按钮并保存副本，再检查撤销。没有已选批注时不会生成空文件。单独的定位诊断在评分完成后用副本重走流程，检查表内资格和初始选择与实测相同。
4. 本机 Gamma PDF 0.5.7 在首次服务检查时未就绪，未处理论文。重试后全部完成。先默认导出，再模拟逐条接受所有已有建议另存。359 条普通、1 条近似，两个模式逐条分类相同。无真人逐条纠错。
5. 用 PyMuPDF 和 PDFium 读回落点及所有候选的字形。两套回读的分类逐条相同。已写入的中性编号均保留。两种读取共享同一套参照，不能当作两批样本。这里只测英文论文中的可选文字，没有覆盖扫描件、用户真实笔记或所有审稿模板。

### 重算与复跑

仅需 Python 标准库即可运行 `python tests/benchmark/folio_chapterstudy.py`。浏览器内的[独立计数](../../study/ownership.mbt)用 MoonBit 完成。逐条记录的分类与符号沿用[上一轮说明](voices.zh.md#重算或复跑)。`eligible` 中的 g 表示可以勾选，r 表示仅对读，点号表示未列入。

完整复跑需要[测试环境](leaves.zh.md#复算)和本地 Gamma 服务。设置仓库外的全新 `PF_LAB` 目录，在 Python 模块搜索路径中加入 `tests` 和 `tests/benchmark`，保留断言。把下方的 PDF_TREE、XML_TREE 换成[论文文件树](https://api.github.com/repos/elifesciences/enhanced-preprints-data/git/trees/c5aa1efd961dbcae6131caf9ab189ad664d12ef6?recursive=1)与 [XML 文件树](https://api.github.com/repos/elifesciences/elife-article-xml/git/trees/ef40a1aee1bf9de2bd18dcca42414bf74103b6a2)的本地 JSON 路径。依次运行以下命令。Gamma 只通过本机端口 19041 访问。最后一行只用于诊断。

```sh
python tools/build_folio.py
python tests/benchmark/folio_chapterset.py PDF_TREE XML_TREE --fetch pdfs
python tests/benchmark/folio_chapterset.py PDF_TREE XML_TREE --fetch xml
python tests/benchmark/folio_rolebuild.py --chapters
node tests/benchmark/folio-chapters.mjs --previous
node tests/benchmark/folio-chapters.mjs
python tests/benchmark/folio_chapterscore.py --previous
python tests/benchmark/folio_chapterscore.py
python tests/benchmark/folio_rolegamma.py --local --chapters
python tests/benchmark/folio_rolescore.py gamma --chapters
python tests/benchmark/folio_chapterstudy.py --verify "$PF_LAB"
node tests/benchmark/folio-roleholds.mjs
```

[出版方的 PDF](https://github.com/elifesciences/enhanced-preprints-data/tree/c5aa1efd961dbcae6131caf9ab189ad664d12ef6) · [同版 XML](https://github.com/elifesciences/elife-article-xml/tree/89687cf9fe0a32e540102b8824698307dfa37bf3/preprints)
