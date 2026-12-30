# 从断词追到作者回复

页渡迁移的是一道高亮和它旁边的笔记。位置对了，笔记仍可能不适用。在[断词示例](https://pageferry.100elephants.top/#break)里，`calibration` 在新版断成两行。点下一条，旧版的 3.2 变成了 5.2。前者可以直接带过去，后者需要读者判断。

## 先问是哪一处，再问能不能写

[申报时的九处记录](https://pageferry.100elephants.top/evidence.html#breaks)来自 32 对论文的 1,789 条模拟高亮。其中 1,485 条有明确目标，原版自动写准 1,455 条。九条都曾留待核对。

| 原稿里的词 | 实际导出 | 判断依据 |
| --- | --- | --- |
| features、generated、estimation、assessed、processing | 自动写准 5 条 | 断行位置、完整拼写、选区和上下文可以相互核对 |
| enhancement | 自动写准 1 条 | 只在一版找到完整拼写。两版各有独立词干及共同的另一词形，前后各 144 个字符一致 |
| information | 保留首选 | 断点移动，附近标签从 Crowdsource 变为 Crowdsourced |
| opportunities | 保留首选 | 附近删去了 For example |
| political | 保留首选 | 上下文中的 than 和 over 等措辞有变化 |

在后三条上，模拟确认首选、再打开导出的 PDF，三处都落在预期页码和字符上。自动写准数只增加 6 条，达到 1,461 条。不能从这九条推算其他论文的表现。没有把原句中的连字符统一删除。显式复合词、数字范围、重复段落、否定词和章节变化均有独立检查。

## 没看过的 162 对论文

这是 [proof 这一版](../../tests/benchmark/folio-proof-lock.json)的前瞻测试。先锁定构建物，再按之前的规则取 72 对 [eLife 预印本](https://github.com/elifesciences/enhanced-preprints-data)，另取 2023 和 2025 年 [Findings 勘误版本](https://aclanthology.org/info/corrections/) 91 对。其中 1 对超出取样限制，保留编号，不拿其他论文替换。后续版本已经知道这批结果。

这些论文是真实的，划线是程序生成的。与 [前一轮](press.zh.md)一样，评分器独立确定目标并重新打开导出文件，逐页逐字检查。另用 MoonBit 对字形坐标复算。8,955 条里有 6,041 条位置明确、392 条对照文字经过改写、2,522 条没有可靠目标。后两类只列写入量。

| 策略 | 明确目标写准 | 范围或页码有偏差 | 未写 | 改写处写入 | 未知处写入 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 页渡自动 | 5,691 | 1 | 349 | 0 | 672 |
| Gamma PDF 默认导出 | 5,727 | 314 | 0 | 392 | 2,433 |
| Gamma 只计无提醒项 | 5,672 | 310 | 59 | 19 | 1,467 |
| 页渡接受全部首选 | 6,036 | 4 | 1 | 392 | 1,988 |
| Gamma 接受全部首选 | 5,727 | 314 | 0 | 392 | 2,435 |

Gamma 默认多写准 36 条。其 314 处偏差中有 297 处仅少了一个行末连字符。若阅读目的允许这一处差异，Gamma 可用的位置会增加到 6,024 条。54 条需要拼合行末断词才能确定目标，Gamma 默认写准 54 条，页渡只自动写准 4 条。这一组里 Gamma 更省操作。Gamma 采用本地部署，在服务提示等待后从第一份未运行的文件继续，已经保存的结果不重选。

页渡那处自动偏差来自证明末行。旧版上方的高亮框碰到了下一行的黑方块，导出副本多选了符号。在模拟接受全部首选时，另有两次错页、一次选区过长和一次未写。逐条人工判断可能纠正其中一部分。这里没有让真人操作或计时。

## 确认时能少切几次页面

[同页核对](https://pageferry.100elephants.top/#together)只把符合条件的候选放在一次视图里。各条仍有各自的选择框，初始均不勾选。原文及两侧各 48 个字符要相符，顺序、章节变化和候选数量还要通过检查。改过数字的条目会留下单独核对。

在 162 对里，有 26 条能放在 8 组中看。把前 550 对也算进来，总共 47 对论文提供 58 组、151 条。这些位置全部在模拟确认后对齐。组数不等于节省的点击数或时间，也不能代替原文含义的判断。

## 在本机复算

```sh
moon build --target js --release
node tools/folio-proof.mjs follow referees findings followWords
node tools/folio-proof.mjs fifth overall --json
```

命令从[匿名增量记录](proof.json)重建这个历史版本。[eLife 选样](../../tests/benchmark/folio_referees.py)、[Findings 选样](../../tests/benchmark/folio_findings.py)、[回读评分](../../tests/benchmark/grade.py)和[行末缺字符复核](../../tests/benchmark/folio_omissions.py)可供检查。公开记录不包含读者的 PDF 和笔记。
