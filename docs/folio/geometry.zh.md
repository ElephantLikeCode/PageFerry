# 行末的连字符，公式的最后一个符号

[逐项对照](https://pageferry.100elephants.top/evidence.html#expanded)　[原来的九处断词](https://pageferry.100elephants.top/evidence.html#breaks)　[边界复验](https://pageferry.100elephants.top/evidence.html#transfer/geometry)　[源码复算](../../tools/folio-transfer.mjs)

**页渡已经能自动写准原先九条待核对高亮中的六条。** 另外三条附近有改动，点开[逐项说明](reflow.zh.md)能看到为什么需要人读。这个比例来自查错用的样本。把规则放到新的修订论文上，大部分换行断词仍要核对。

[上轮对照](followup.zh.md)还发现一条数学公式虽然定位正确，却少覆盖了六个括号。这次保留了原来的失败记录，改了高亮框的投影方式，又取了 64 篇论文的第一、二版复验。合并后共 334 对新论文，16,323 条**模拟**高亮。它们与申报时用的论文、重复取样的压力测试及人工反例分开统计。

## 写准与暂缓

只统计有明确参照的 10,514 条。页码与选中的字形序列完全一致才算写准。另有 835 条改写、4,974 条无法独立确定目标，分别统计写入量。选择全收会连同可疑改写一起写出，仅用于衡量候选质量。

| 处理方式 | 写准 | 范围或位置有偏差 | 未写 | 改写处写入 | 未定目标写入 |
|---|---:|---:|---:|---:|---:|
| 页渡申报版自动 | 9,380 | 2 | 1,132 | 1 | 1,413 |
| 断词及排序更新后自动 | 9,417 | 2 | 1,095 | 1 | 1,413 |
| 本轮边界更新后自动 | 9,418 | 1 | 1,095 | 1 | 1,413 |
| Gamma PDF 0.5.7 默认 | 10,004 | 509 | 1 | 832 | 4,833 |
| Gamma 仅取无提醒项 | 9,983 | 499 | 32 | 25 | 2,908 |
| Gamma 全部可用建议 | 10,004 | 509 | 1 | 833 | 4,838 |
| 页渡全收首选位置 | 10,488 | 10 | 16 | 818 | 3,995 |

与申报版逐条配对，新增的 38 条中有 37 条原本暂缓，1 条原本只盖住部分字形。原来写准的没有退步。按论文分，28 对提高，304 对持平，2 对没有明确目标。两款工具的差距和一次复验的增益不能外推到其他文件。

**优先找回更多段落时，Gamma 默认很有优势。** 它比本轮页渡自动多写准 586 条。两边都能写准的有 8,950 条，另有 468 条只有页渡写准、1,054 条只有 Gamma 写准。Gamma 的 509 条偏差有 450 条只缺一个行末连字符，其中 448 条的同页字形 F1 仍达到 0.90。若这一个字符对阅读不重要，两者的覆盖差距会更大。无提醒项按 Gamma 的提醒筛选，未重新写出一份不同的 PDF。

## 哪些连字符该留下

逐条核对[分组规则](../../tests/benchmark/folio_hyphens.py)。只读取两版 PDF 和参照选区，完成分组后再合并各工具的结果。表中分组可以重叠，不能相加。

| 条件 | 条数 | 申报版自动写准 | 本轮自动写准 | 页渡全收写准 | Gamma 默认写准 |
|---|---:|---:|---:|---:|---:|
| [参照需要拼合断词](https://pageferry.100elephants.top/evidence.html#joined/base) | 276 | 25 | 38 | 273 | 272 |
| [目标含行末连字符](https://pageferry.100elephants.top/evidence.html#ends) | 2,050 | 1,867 | 1,879 | 2,044 | 1,587 |
| [两版都保留带连字符的词段](https://pageferry.100elephants.top/evidence.html#retained) | 1,114 | 1,006 | 1,015 | 1,113 | 1,023 |
| [其中一版恰好在该连字符处换行](https://pageferry.100elephants.top/evidence.html#relocated) | 13 | 4 | 4 | 13 | 13 |

第一行要求按印刷形式直接检索时找不到唯一参照，拼合行末断词后才找到。第二行计入目标末尾和选区中间的所有行末连字符。第三行要求选区中两边的英文词段、大小写和连字符相同，每段连续 2–40 个英文字母，至少一版完整印在同一行。这只能证明印刷形式。第四行只有 13 条，页渡还要核对 9 条，首选位置全部对齐。另看[新版才换行的六条](https://pageferry.100elephants.top/evidence.html#incoming)。

## 哪一项通过了独立复验

- 完成修复后先冻结[读写与判定版本](../../tests/benchmark/folio-transfer-lock.json)，再按预设顺序准备 64 对论文。2,738 条模拟高亮中，1,430 条有明确目标，183 条发生改写，1,125 条目标未知。64 对全部处理完，没有替补。
- [申报版与本轮](https://pageferry.100elephants.top/evidence.html#transfer/base)分别自动写准 1,164 和 1,173 条。多出的 9 条中有 3 条涉及断词。6 对论文提高，58 对持平。Gamma 默认写准 1,367 条，偏差 63 条，其中 51 条只少一个行末连字符。
- [仅看边界修复](https://pageferry.100elephants.top/evidence.html#transfer/geometry)，64 对里**没有一条触发**，不能说多出的 9 条来自这一步。两版都漏了同一条公式末尾的符号。真正检验早期断词改动的还有[另 95 对](https://pageferry.100elephants.top/evidence.html#independent)，那批自动多写准 16 条。
- 按 [MoonBit 规则](../../citation/transfer.mbt)，只有重建边界可能缩短、每个字形端点发生相同位移、原框平移后仍能选回原来的范围，且不碰相邻字形时，才保留原高亮框。上一轮共 627 组、22,412 条记录，含复用论文和人工反例。其中 9 条高亮框改变，3 条少选得到修复。除了 [fk42 第 16 条](https://pageferry.100elephants.top/evidence.html#complete/geometry)的六个括号，还有[早期 fc19 的第 59、61 条](https://pageferry.100elephants.top/evidence.html#history/geometry)中不可见的方向控制字符。这些是开发修复，原记录可查。

## 仍需看原页的地方

在 [fl01](https://arxiv.org/abs/1111.1010) 第 19 条，原版高亮包括公式末尾的并集符号。新版页面尺寸、字体度量都变了。页渡覆盖了 36/37 个参照字形，漏了最后的符号。Gamma 覆盖该符号，同时多选了下一行等内容。全收也有风险，单看 276 条断词，首选里仍有 1 条未找到、2 条位置不精确。

另查[参照不明的高亮](../../tests/benchmark/folio_witness.py)，独立的文字边界索引对页渡已写入的 1,413 条支持 1,285 条，3 条冲突，125 条无法确认。对 Gamma 写入的 4,833 条支持 2,227 条，119 条冲突，2,487 条无法确认。两个索引共享部分文字信息，旁证同样可能出错。页渡的三处冲突都来自最后 64 对。逐页查看后，fl17 第 49 条的图例高亮压成了细线，fl38 第 15、25 条中的数学重音字形与普通文字高度不同。这三条继续记作未定，不能从精确结果推断它们可靠。

## 复现步骤

已有 MoonBit 工具链与 Node.js 时，下面的命令可离线复算。这里读取逐条匿名结果，没有重新下载论文或运行 PDF 工具。

```sh
moon build --target js --release
node tools/folio-transfer.mjs fifth independent transfer expanded
node tools/folio-transfer.mjs joined ends retained relocated incoming
node tools/folio-evidence.mjs
```

按[构建说明](README.md#复验)生成和核对网页后，可加 `--bundles`。统计由 [MoonBit study](../../study/) 实现。脚本核对[首批](reflow.json)、[追加](followup.json)、[边界变化](geometry.json)和[连字符分组](hyphens.json)的摘要、成对输入指纹与条目序号。边界变化以 1 起算的编号和三项分类保存，依次为自动、首选坐标、模拟全收副本。连字符分组用位值 1、2、4、8 依次标记行末、两版保留、换行位置改变、新版才换行。类别掩码允许组合。页面导出 CSV 保留原编号。

重做 PDF 实验需遵守[首批](reflow.zh.md)和[追加](followup.zh.md)的本地隔离与版本约定。最后一组选用 [arXivEdits](https://arxiv.org/abs/2210.15067) 的训练集，按相同顺序取从零开始的 `[316,380)`。在仓库外新建单独的 `PF_LAB`，运行以下命令。首条命令显式请求下载。不要重新分发原始论文或把本地报告提交到仓库。

```sh
python tests/benchmark/folio_transfer.py <arXivEdits根目录> --fetch --prepare
python tests/benchmark/folio_compare.py --folio-only
node tools/folio-verify.mjs --reflow pflift --pdf
python tests/benchmark/folio_hyphens.py
```

`--pdf` 使用 PyMuPDF 1.26.5 提取字形与高亮框，再由 MoonBit 独立核对。只对比本地 Gamma 时使用 `--gamma-only`，核验用 `--reflow gamma --pdf`。申报版、排序版的网页摘要保存在各次记录里，必须用相应版本分别运行。网页新增的[页首数字提示](../../tests/benchmark/folio-presentation-lock.json)只影响展示，匹配与输出代码的摘要相同。
