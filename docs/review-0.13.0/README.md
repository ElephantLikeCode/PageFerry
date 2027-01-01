# 页渡 0.13.0 · Study notes

[中文交互报告](https://pageferry.100elephants.top/proof/compare.html) · [English report](https://pageferry.100elephants.top/proof/compare.en.html) · [构建步骤 / Build](../../CITATION-REVIEW.md)

## 阅读器 R2 · Reader 2

[新文献的逐条记录与方法](placement/) · [中文对照](https://pageferry.100elephants.top/proof/compare.html?v=0.13.0-r2#reader2) · [English comparison](https://pageferry.100elephants.top/proof/compare.en.html?v=0.13.0-r2#reader2)

另取 207 对公开修订稿，按事先确定的 6,628 个可判定目标对照真实导出。旧网页 R1、原实验、现行 R2 和 Gamma 默认依次命中 5,266、5,288、5,297、6,300 条。四者偏差为 4、4、2、328 条。R2 在 104 对留出文献中比 R1 多放对 8 条，与实验版在这个子集持平。补充核对、构造样例、旧数据回归和无法判定的位置都单独记录。

Section 06 compares exports on 207 new public revision pairs. The 104 held-out pairs are a subset. R2 kept every R1 match, moved 29 marks out of review and corrected two punctuation boundaries. Gamma placed more marks overall. [Download the anonymous evidence](https://pageferry.100elephants.top/proof/placement.zip) and run the standard-library checker below. No tested papers are included.

## 校样里的匹配预览

以下记录的是 R1 的操作测试。用桌面 Chrome 模拟 320、390 和 1280 像素宽的窗口，中英文界面交叉处理两份不同语言的公开练习稿。先将新旧文件选反再交换，改写第一条笔记，撤销、重选并保存。两套 PDF 库分别回读全部 12 份副本，36 条批注的原文、署名和预期笔记一致。

另用 6 条模拟高亮检查批量预览。新版增加一页，在预览中取消一条，先返回，再选入并撤销，重新确认后下载。两种语言与两个宽度的 4 份副本均只有勾选的 5 条，落在新稿第 2 页。可用完整的双语检查复验。这两项属于操作测试，未计入自动匹配成绩。

## 原始实测 · 手动核对与自动迁移分开计算

主实验用真实公开修订稿和模拟批注。自动迁移在页渡中默认关闭，定位实验专门开启。Gamma 为本机访客导入、换附件和默认导出。MarginCarry 在同一输入上运行推荐逻辑，只评建议框。maforn 读取实际输出。不要把自动选择、候选建议、确认后导出和真人判断合成一个分数。

| 问题 | 样本 | 结果与边界 |
| --- | --- | --- |
| 自动落点 | eLife 216 对，5,153 条有可靠参照 | 页渡精确 4,333，偏差 2，暂缓 818。Gamma 默认精确 5,077，偏差 76。两者都精确 4,290，仅页渡 43，仅 Gamma 787，都未命中 33 |
| 换一批文献 | ACL 83 对，4,141 个目标 | 严格计分页渡 4,015，Gamma 3,836。允许少一个行末连字符时 Gamma 为 4,135。标准会改变结论 |
| 旧笔记引用的数值 | 398 对论文，751 条笔记 | 158 条有变化，提示 120 条，漏掉 38 条。593 条对照未见误报。另检查 74 份逐条确认后保存的副本，86 处修改经过两个引擎回读 |
| 重复引文 | 另设的 218 条审稿原文目标 | 页渡自动 57 条。模拟在面板确认 143 条后共 200 条。作者回复里的转引也可能是读者真正想标记的地方 |
| 署名 | eLife 主对照中实际写入的批注 | 页渡带回 5,384 条原署名。Gamma 本机访客路径把 11,539 条写成相同访客名。两者写入总量不同。此结论限于所测导入方式 |
| 中文教材 | 同一本书，五对修订，1,121 个目标 | 页渡精确 1,035，暂缓 86。Gamma 默认精确 901，模拟只留普通状态精确 765，采纳首选建议精确 900。另有 222 条无可靠参照 |
| 完整单位和混排 | 另写的 96 条模拟笔记 | 48 个变化全提示，48 条对照无误报。旧版漏掉其中 24 条。两种语言的界面均实际下载并复核。此组用于检查已知问题 |

各组论文、教材与定向练习之间有重叠或不同的选取条件。不能相加得到独立样本总数。原评测记录保留了首次运行失败和补测。新发现的错误不会通过删除输入来消除。

## 复算

从仓库根目录运行以下三条命令即可复算，Python 标准库足够。第一个脚本可额外传入 `dist/PageFerry-Review.html` 核对当时的实测版。请勿传入新版首页。

```sh
python -I -B docs/review-0.13.0/results/recompute.py
python -I -B docs/review-0.13.0/languages/recount.py
python -I -B docs/review-0.13.0/placement/recount.py
```

- [主实验的逐条数据、范围和摘要](results/README.md)保留原始口径。这里所称离线实测网页指 `6d2b13a2…`。首次失败和补测分别登记。
- [双语补测](languages/README.md)包括逐条分类、输入和副本摘要及单位提醒。教材抽样方法见[原计划](../../tests/benchmark/hanbook-plan.md)。
- [新手练习和双语复验](../../tools/test_edition.py)通过浏览器实际导入、确认和保存，独立使用 MuPDF 和 PDFium 读取位置、文字和署名。

## Reading the evidence

Run the three commands above from the repository root to verify the anonymous tables, or run each script inside its own downloaded directory. The checkers use the Python standard library. They verify recorded observations. They cannot regenerate third-party papers or infer a reader’s intent.

Sections 01–04 of the online report refer to the frozen reader built as `dist/PageFerry-Review.html`. Section 05 adds a single-book check and a controlled unit-spelling exercise on the bilingual readers. File digests for these editions are [listed separately](languages/builds.json). Automatic selection was enabled for placement tests. Explicitly confirmed edits and simulated selections are reported separately. No private PDFs or real readers’ notes are included.
