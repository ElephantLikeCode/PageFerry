# 页渡 · 跨版本批注实测数据

本包核对“批注落在何处”“笔记是否还引用旧数值”“原署名是否保留”和“文内跳转是否保留”。这些问题分别评分。所有批注为模拟，评测输入来自公开论文或自行编写的虚构练习。没有使用私人论文、真实读者笔记或登录账户资料。

## 复算

解压后运行以下命令，使用 Python 3.12 标准库，无需网络、浏览器或 PDF 库。不要使用 -O。

```sh
python recompute.py
```

可以在命令末尾加离线网页 index.html 的路径，额外核对页面版本。脚本逐项验证文件摘要、配对、分母、首次失败记录、两种评分目标和报告中的数字。summary.json 保存应得到的摘要。checksums.json 对应本包的其余文件。versions.json 记录程序、工具链和不同实验阶段的版本。重抽样使用固定随机种子，按稿件成组、有放回地抽取和原样本相同数量的稿件，重复 5,000 次。每次合并稿内的所有条目，取命中率差，报告第 125 和第 4,875 个顺序统计量。该范围描述这批样本的敏感性，不代表其他期刊或用户群。

这里只能从逐条评分复算统计。完整复现实验还需要相应版本的公开 PDF、标注生成过程、外部工具和编译器。源码包另含可离线重建的阅读器、虚构练习和两种 PDF 阅读引擎的核对测试。出于篇幅和分发权限考虑，不附论文、论文片段、四款工具生成的整篇论文副本或个人姓名。

## 样本与字段

manifest.csv 中的 group 与 paper 是样本标识。article 指向公开的 eLife 文章编号或 ACL Anthology 文档 ID。v_old、v_new 是版本号。old_public、new_public 记录原始公开稿的 SHA-256。old_test、new_test 对应评测时的两份文件。lock 是包含输入和参考信息校验值的登记指纹。部分任务需要先去除原有对象或放入模拟批注，因此公开稿和测试稿的指纹可能不同。

- eLife 论文来源为 [enhanced-preprints-data](https://github.com/elifesciences/enhanced-preprints-data) 和 [elife-article-xml](https://github.com/elifesciences/elife-article-xml)。ACL 来源为 [ACL Anthology](https://aclanthology.org/)。读取编号时建议作为字符串导入。
- cw、dw 为既有样本，ew 为在算法固定后打开的 72 对新样本。三组合称主要对照。gw、sw、aw、bw 是其他四组既有样本。ek 是 ew 的另一种行末测试。acl 是 83 对跨来源样本。上述 7 组 eLife 正文共 504 个文章编号，各组 72 篇。
- notes 是六对虚构中英文练习。cite、user 是 39 对开发用的公开论文，user 只是历史分组代号。context、proof、ux、guard 组成首批 238 对数值核对样本。stress、fragments、csv 是追加的 160 对。两轮共有 398 个不同的文章编号。与 504 篇定位测试重合 110 篇，其中与主要对照重合 68 篇，不能直接相加。
- 每一行使用 group、paper、number 配对，number 从 1 开始。组内同一份文件有多条批注。统计稿件数量时，先按 group 和 paper 分组。没有逐条开展真实读者计时、能力或偏好调查。

## 固定位置

places-core.csv 包含 216 对论文的 11,576 条记录。previous.csv 将先前成绩与当前算法逐条配对，acl.csv 为 ACL 两版重测。ek.csv 只看断词专项。gamma-attempts.csv 保留 215 次首次成功和 wc29 一次网络错误以及它的补测凭据。gamma-mismatches.csv 分解 76 条严格位置偏差。原先其他项目的运行异常不进入这些分数。

- kind 为 P 或 J 时，才有可计分的固定落点。P 使用印刷文字，J 使用合并断词参照。U 缺少可靠参照，E 文字有改动。后二者只记是否写入。
- current 为原在线校样，final 是先固定的新版自动路径。previous.csv 的 prior 对应原校样。保留表中的技术列名便于追查。交付版用 shipping-check.csv 逐稿复核。Gamma 使用本机 0.5.7 临时访客导入、换附件、默认导出。maforn 采用原样 CLI。MarginCarry 单独测试分析代码推荐的矩形，不写入 Zotero，不把推荐当作已导出。
- 两个字符分别记录 MuPDF 与 PDFium。== 是两端均命中页码和非空白字符集合，.. 是未写入或无推荐，++ 表示写入但缺乏固定参照。第一位 h 或 H 表示只漏了一个印刷行末连字符，H 没有达到近似匹配阈值。第一位 ~ 表示其他 F1 至少 0.90 的非精确重合。! 表示该端的未命中。严格口径只接受 ==。交互表里放宽的项目仅为单个行末连字符。
- gamma_flag 中 p、r、c、l 分别为普通、近似、最接近提示和丢失状态。标记和实际写入分开记录。不能推论用户确认后仍会选择同一位置。MarginCarry 的 m_first 是诊断信息，主表只用 margin 推荐结果。落点偏差既可能是少一个符号，也可能是跨页。
- attribution.csv 只比较署名与笔记正文，第一位为署名，第二位为正文。“=”表示与原件相同，G 表示变成访客名，F 表示添加模糊匹配前缀，.. 为未写入。计数分母是每种方法实际写入的全部条目，包含 U 和 E。保留署名不验证身份。
- team.csv 为“三人合校”的独立虚构练习。每条都用两个引擎复查所在页与选中文字。original 是原署名组号，reader 和 gamma 分别是页渡明确确认后的组号和 Gamma 访客默认导出后的组号，G 代表同一个访客。reader_text 的 edited 表示用户有意确认的改写。各行的校验值指向对应输入和导出副本。为便于查证，虚构输入文件在源码包 examples/reviewers-old.pdf 和 reviewers-new.pdf。

## 额外问题

1. positions-by-role.csv 和 role-transfer.csv 分别覆盖 165 条探索样本及 218 条结构专项追加样本。问题是明确希望把旧批注留在同编号的审稿原文时，副本上最终落在哪里。review 为原文，reply 为回复引文，other 为其他位置，omit 为没有写入。final 只开启自动，prior 是初版原文面板加确认，assisted 是新版面板加确认。suggestions 只给出 G 组接受可用位置建议的另一次实验。没有由此推算 Gamma 完全人工纠正的成绩。
2. selected-all.csv 记录面板确认后比自动写入多出的每条批注，含不属于上述 383 条专项样本的条目。inset=1 表示在专项中。这里的 prior 和 assisted 仍然使用原先固定落点代码。left、right 为额外位置所在段落，primary_text 只指忽略空白后的文字相同，不能因此判为正确。shipping-check.csv 只记录每份稿件的计数和校验结果。identical 为字节一致，readback 为重新打开文件后高亮、页码、坐标、笔记、署名及页面内容一致，减号表示没有相应副本。
3. citations-main.csv、citations-followup.csv 与 citations-experimental.csv 中的 notes 是同一组练习，请勿重复计算。后两张的 309 条公开论文笔记一一配对，experimental 是未采用的多数字实验。changed 为先后数值不同，form 只有写法变化，equal 数值相同。TP 要求笔记引用的数值、新旧正文数值和两端校验的位置一致。FN 是漏报，TN 为正确保持安静。advice 只起提醒作用，表内 comparison 为 direct、adjacent 或 threshold，分别对应直接核对、同句还有其他改动、比较符号需注意。auto 是自动加入记录。generic 是不结合笔记的普通周边数字提示，不代表旧产品全部决策。
4. controlled.csv 包含 144 条虚构练习。ui-citations.csv 中的 398 对公开稿通过实际试用版的个人文件入口打开。测试读取最终界面和下载的本地核对单，将页码、批注、数值与之前的评分逐条比对。matched-notes.csv 是回看实验，选取七组中至少有一条实质数值变化的 119 对稿件，将对应 345 条记录交给四个工作流程。reader 为页渡开启自动。gamma_note 和 maforn_note 表示副本中笔记是否与原值一致。位置匹配标志不是专业数值审核能力的评分。
5. navigation.csv 从同批文件中读取实际副本。common=1 表示三个写 PDF 的工具均生成了副本。按读取引擎分别计算，两个引擎不相加。jump 为内部目标页，uri 为外部地址，heading 为可解析到页的目录项，label 为未解析出目标页的目录文字。jump 和 uri 比对所在页、矩形（坐标保留两位小数）及目标页或原始地址。heading 比对级别、标题和所在目标页。input、output、same 是输入数、输出数及能按多重集合对应的数量，ordered 另看顺序是否一致。没有打开外链，也不保证远程网站可达。目录指向的精确缩放和页内滚动位置未作评分。
6. paired.csv 记录同编号配对后的结果。common 为共同评估数。both、first_only、second_only、neither 依次表示双方命中、仅第一种、仅第二种、均未命中。暂缓不当作迁错，但不能算命中。advisory 的命中为数值变化分类符合参照，role 与 cohort 开头的表使用审稿原文目标，其他行使用严格固定落点。请保留各自的分母。

## 后续复查 · 在真实修订页上保存修改

reopened.csv 保留数值变化的全部 158 条，按 group、paper 和 number 与 matched-notes.csv 逐行对齐。这是同一批文件的后续操作，不能当成独立新测试。数值在公开论文的版本之间确有变化，笔记由程序生成。没有改写任何原始论文，也没有读取私人笔记。

使用已经打包的相同网页，从选择文件开始，打开所有 97 对至少有一条提示的稿件。这次保持自动迁移关闭。每条提示都先跳到校样位置。页面提供“试填新值”时，脚本照原样接受试填，未改动其他内容。没有试填按钮时保留待定。每篇只有至少一条被选中才下载副本。运行时不传入期望位置、数值或正确决策。读回时才将实际结果与原先留存的参照对齐。

- outcome 的 saved 代表试填且经脚本确认后写入，manual 代表只提示未写入，miss 代表未提示。不能把后两类当作已写错。comparison 的 direct 说明两稿单一数值对应，并不保证高亮的位置选择唯一。
- choices 为前一阶段的候选位置数。仅对漏报另记 observation。unselected 表示尚无选定位置，window 表示有选定位置但一侧或两侧未形成可核对的上下文，unresolved 表示两侧都有上下文仍未提示。按此顺序归类。该列是诊断记录，不能证明漏报的唯一原因。
- width 为离线 Chrome 的窗口宽度。receipt 为从实际操作中产生的本地记录摘要。pdf 是保存条目所在副本的 SHA-256。同份稿件里有多条保存时只计算一份副本。为避免重新分发论文，原始文件和含正文的输出留在本机。
- glyphs_both 要求 MuPDF 和 PDFium 各自从新副本读到的高亮落点，与原参照页及非空白字符集合匹配。byline 核对模拟署名。other_text 要求实际笔记与点确认时的预览一致、数值两侧的文字原样保留，并按前述数值规则与新稿中的目标值对齐。另外逐页比较新稿与副本的页面内容流。只对真正写入的条目给这三列赋值，其余留空。
- 复算摘要的 copies_after_review 包含按类型和状态分组的结果。recompute.py 仍只复算数值表，不加载论文。versions.json 记录 final_real.mjs、read_final_real.py、attach_columns.py 三个阶段的脚本指纹。真实读者应根据笔记目的决定要不要更新数字。
