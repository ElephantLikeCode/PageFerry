# Language checks · 中英文补测

Run `python -I -B recount.py` in this folder. No network or dependencies.
在本目录运行以上命令可按条复算。没有文献正文、读者笔记或 PDF。

## Textbook / 单本教材

Rows are five pairs of releases of the CTeX-org Chinese LaTeX introduction. See [the plan](https://github.com/ElephantLikeCode/PageFerry/blob/v0.13.0/tests/benchmark/hanbook-plan.md) and [the releases](https://github.com/CTeX-org/lshort-zh-cn/releases). Pairs follow plan order. The 1,343 synthetic marks are drawn from one book. An independent reference exists for 1,121. This is a regression check on familiar material. Do not pool this set with paper pairs.

* `textbook.csv` records the pair number, ordinal, reference availability and grades. `measured` is the frozen reader. `zh` and `en` are the published interfaces with automatic selection enabled. The three outputs were opened in MuPDF and PDFium. Exact means the target page and glyphs. `held` means no write. `off` and `near` both miss the strict target. `near` denotes glyph F1 of at least 0.90 in the primary scorer. `unknown` is written with no reference.
* `gamma` and `first` use the archived local default and first-suggestion downloads. We verified the original hashes and reopened both files for each book. `plain` filters the default output by status and is a policy simulation. `flag` uses p for plain, r for rough, c for closest and l for lost. No policy represents the judgement of a human reviewer.
* `textbook-digests.csv` lists input locks and SHA-256 digests of the five downloaded files per pair. `builds.json` identifies the reader files. The score verifier checks aggregates from exported grades. It cannot recreate the papers or locate a passage without the original corpus.

同一本教材的五对修订稿使用互不重用的十个版本。以所在章节、页码和字形核对，落点不确定的 222 条单列。Gamma 两种实际副本沿用原先存档并复核摘要和落点。plain 仅保留普通状态条目。采纳建议不代表人工判断。三种页渡文件分别由浏览器导入和保存。

## Units / 单位写法

`units.csv` contains a separate targeted set of 96 fictional notes. A 1 indicates a designed change, a displayed alert or an explicitly confirmed edit in its respective column. The old reader ran in observation mode. For each language the new reader saved all marks and applied only explicitly confirmed edits. The source repository includes the input generator, browser exercise and two independent PDF checks in `tests/bilingual_*`. These are designed regressions, separate from the 398-pair study.

96 条是专为单位写法构造的补测。1 依列表示应当提醒、实际提示或已经确认修改。旧版只读，新版两种界面都实际导出并由两套引擎复核。不计入 398 对论文样本。
