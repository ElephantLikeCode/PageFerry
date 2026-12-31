# 同一句话，该回到审稿意见，还是作者回复？

[先在浏览器试一条](https://pageferry.100elephants.top/#tidelog) · [样本登记](voices-plan.json) · [逐条分类](voices.json) · [计数代码](../../tests/benchmark/folio_rolestudy.py)

这里记录的是修正前的版本。[后续独立测试](chapters.zh.md)保留失败案例，另取 72 对论文检查新版本和成组确认。

读者在意见上做了笔记，后来作者在回复里引用了那句话。两边的文字可能完全相同。这次约定**保留原来批注的栏目和字形**。想把笔记移到最新引文的读者可能作出不同选择。

这是对一个固定版本的困难测试。这里的“自动”只说明当时没有人逐条选位置。两款工具都没有得到栏目标签或正确位置。后来修改程序时也保留这两张表，不改动原来的[普通高亮和单词测试](leaves.zh.md)。

## 如果只剩另一方的原话

在 47 篇论文的 105 处，新版找不到原来栏目下的同一句话。批注移到另一处可以逐字相符，但不满足这里的保留栏目要求。

| 模式 | 写到另一方 | 写在其他位置 | 没有写入 |
| --- | ---: | ---: | ---: |
| 页渡默认 | 1 | 0 | 104 |
| 页渡全收首选 | 98 | 7 | 0 |
| Gamma 默认 | 104 | 1 | 0 |
| Gamma 逐条接受建议 | 104 | 1 | 0 |

页渡未写入的 104 条中，96 条能从「改动总览 → 核对出处」打开，另 8 条没有这项提示。**未写入数和提示数都不计为写对。** 「全收」和「逐条接受」是模拟操作。没有人拿着原文逐条判断。

## 如果原来的位置还在

| 新版的情况 | 模式 | 保留栏目和原字形 | 写到另一方 | 其他偏差 | 未写入 |
| --- | --- | ---: | ---: | ---: | ---: |
| 两边都有，129 条 | 页渡默认 | 15 | 1 | 0 | 113 |
| | 页渡全收首选 | 86 | 41 | 2 | 0 |
| | Gamma 默认或接受全部建议 | 85 | 43 | 1 | 0 |
| 只有原栏目，100 条 | 页渡默认 | 57 | 0 | 0 | 43 |
| | 页渡全收首选 | 97 | 0 | 3 | 0 |
| | Gamma 默认或接受全部建议 | 99 | 0 | 1 | 0 |

**Gamma 在有目标时找回更多。** 229 条中，Gamma 写对 184 条，页渡默认写对 72 条，页渡全收首选写对 183 条。两边都保留原话时，接受全部建议容易把批注贴到另一方。若只有一个原位置，Gamma 在这批样本上明显占优。观察仅限于这批特意筛出的引文。

页渡默认的两条跨栏目错误集中在同一篇论文 `hr44`。其中一条从第 27 页的审稿意见到了新版第 43 页的回复。另一条从第 29 页的回复到了新版第 26 页的审稿意见。两条都能在错放处读到原话。作者的回复里有参考文献，紧邻段落的标题可能已经丢失或变回原审稿人编号。只在最后一个小标题附近查找会漏掉回复开头。

## 测试如何约束选择

- 开发试验沿用以前见过的 72 篇论文，65 篇产生了 316 条。数据文件中的 `pilot` 只保存页渡结果，单独统计。
- 新样本事先排除前 607 个 eLife 文章编号和 1,214 份文件，按固定次序抽 72 组。三个版本组合 1→2、1→3、2→3 各 24 组。144 个 PDF 和 144 份同版 XML 均已取得。7 组没有建立符合条件的章节边界（06、16、17、32、38、40、69），保留在名单中，不补抽。余下 65 篇产生 334 条。
- 在旧版选取单行英文短语，每组每种情况至多两条，源位置和所有新版备选位置互不重叠。要求纸面位置和 XML 中的出现次数与栏目一致。原始意见用 `referee-report`，回复引用用 `author-comment` 内的 `disp-quote`。标点、大小写、断词和数字差异不会被当作同一短语。这里没有评估改写、公式、扫描件、非英语文档或个人真实使用偏好。
- 给原 PDF 写入中性编号的模拟高亮，重新读取字形位置。页渡只取得两份 PDF。临时离线浏览器打开清单，逐条进出提示，再保存副本。默认模式保存的高亮与测量接口逐条核对。没有已选位置时不生成空副本。Gamma PDF 0.5.7 在本机运行，先直接导出，再逐条接受已有建议并另存。331 条普通、3 条有近似标记，接受建议前后位置分类相同。
- 用 PyMuPDF 和 PDFium 分别重读副本和全部候选落点，检查页面和选中字形。两套回读对这四种结果逐条一致，写入的中性编号均保留。两者共用原始位置参照，不能当作两次独立抽样。实测网页 SHA-256 为 `33ae1283352bdbecb7903780a3bc7af0e7f880485ce50e40dc62558a3566c4fe`。

## 重算或复跑

只数匿名结果可直接运行 `python tests/benchmark/folio_rolestudy.py`。分类形如 `R-QR`，连字符前是原栏目，后面是仍能找到原话的栏目。R 代表意见，Q 代表回复内引文。读回符号 `=` 是原栏目和字形都对，`X` 是另一方的原话，`!` 是其他偏差，`.` 是未写入，`+` 表示一条写了多次，`?` 表示无法独立核验。出处清单的代码见[原稿核对](origins.zh.md)。Gamma 依次用 P、A、C、L 表示普通、近似、另有最近位置、丢失。

完整复跑使用[论文测试环境](leaves.zh.md#复算)。把 `PF_LAB` 设为仓库外的新目录，把 `PDF_TREE` 和 `XML_TREE` 换成已保存的[PDF 文件树](https://api.github.com/repos/elifesciences/enhanced-preprints-data/git/trees/c5aa1efd961dbcae6131caf9ab189ad664d12ef6?recursive=1)与 [XML 文件树](https://api.github.com/repos/elifesciences/elife-article-xml/git/trees/ef40a1aee1bf9de2bd18dcca42414bf74103b6a2) JSON 路径。在 Python 模块搜索路径中加入仓库的 `tests` 和 `tests/benchmark`，保留断言。后两条 Gamma 命令要求本机对照服务仅在 `127.0.0.1:19041` 运行。所有原稿、临时文件、导出结果都留在本地。

```sh
python tools/build_folio.py
python tests/benchmark/folio_roleset.py PDF_TREE XML_TREE --fetch
python tests/benchmark/folio_rolebuild.py
node tests/benchmark/folio-roles.mjs
python tests/benchmark/folio_rolescore.py pf
python tests/benchmark/folio_rolegamma.py --local
python tests/benchmark/folio_rolescore.py gamma
python tests/benchmark/folio_rolestudy.py --verify "$PF_LAB"
```

[出版方的 PDF](https://github.com/elifesciences/enhanced-preprints-data/tree/c5aa1efd961dbcae6131caf9ab189ad664d12ef6) · [同版 XML](https://github.com/elifesciences/elife-article-xml/tree/89687cf9fe0a32e540102b8824698307dfa37bf3/preprints)
