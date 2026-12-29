# 页渡 · 引文校勘实验版

[下载预览版](https://github.com/ElephantLikeCode/PageFerry/releases/download/folio-preview-1/PageFerry-Folio.zip)　[试用说明](START-HERE.txt)　[研究结果与反例](study.zh.md)　[MoonBit 移植复验](citation-port.zh.md)　[构建基础阅读器](../build.md)　[回到项目](../../README.md)

## 先看一处可能改变结论的改动

[打开在线版](https://pageferry.100elephants.top/)，点「试读这篇论文」。离线使用时，可解压下载包，打开 **PageFerry-Folio.html**。两份 PDF 在浏览器里本地打开，观测数据、笔记和论文均为虚构。新版在方法与结果之间插入了一页。

![校样中位误差从 3.2 改为 5.2，旧版第 2 页变成新版第 3 页](comparison.png)

1. 标注第 3 条时，读者划了 *median error*。两个版本中划线文字一样，紧邻的值从 3.2 mm 变为 5.2 mm。
2. 点右箭头看第 4 条。调整后的差异是否显著，取决于新版中多出来的一个 *not*。两个位置都能找到，是否沿用旧批注仍需判断。
3. 点「导出副本」。保持初始决定时，PDF 写入 3 条批注。其余 2 条保留在复核队列里。可另存[引文对照示例](concordance.md)，查看旧版、候选和已确认的页码。
4. 回到首页，点「试迁移 360 条」。在「改动总览」点「数字有变」会筛出 5 条。这个筛选要求摘录中只有一处数字替换，也可能命中编号或年份。它不判断单位、统计含义或全文改动。

[起始页](home.png)　[窄屏核对否定词](narrow.png)　[按数字变化筛选](numbers.png)

## 哪些改变会触发核对

- **印刷页码和出版信息**。一行数字也可能是章节名。针对部分页脚，逐页检查数字在纸面的位置、连续五页的编号和两版正文。对部分论文首页，额外检查竖排预印本标识、题名开头、摘要开头和引文前后。改了论文集的页码范围时，核对出版行、连续页脚和其余页文。
- **印刷连字**。检查整页规范化文字，保留大小写和符号。遇到末尾两个字符共用一个字形框的高亮，只有在局部字形坐标完全相同、原框放到新旧两版都能反向选回对应范围时，才保留其精确边界。
- **读者的决定**。这些证据只作用于已经给出的文字候选。页渡仍检查几何、重复、冲突和输出权限。自己的文件默认不勾选自动迁移。可抽查、撤回或另选位置。
- **引文对照**。先列待核对项，另列确认保留、自动迁移和已跳过的条目。摘录会合并空白、截断长片段。它不附加批注作者、笔记或文件名，原文本身仍可能含有隐私信息。引用前要以原页为准。

## 复验

按照[构建说明](../build.md)准备固定版本的工具链并生成 Desk 和 QA 文件。下列命令在仓库根目录执行。构建器分别核对两份基础文件的 SHA-256，并检查实验阅读器和评测页中的匹配代码一致。公开 HTML 不带评测接口。复现预览版 1 时使用对应发布标签。主分支使用 0.10.0 引文模块，评测程序会按构建摘要分开保存两版结果。

```sh
python tools/build_offline.py
node tools/folio.mjs
node tests/folio-paper.mjs
node tests/proof.mjs --folio --sample
node tests/proof.mjs --folio
python tests/inbox_check.py qa/folio-ui-sample/inbox1360.pdf qa/folio-ui-sample/inbox375.pdf
python tools/folio_package.py
```

测试在离线、临时 Chromium 上下文运行。举例用的两版论文由 [folio-paper.mjs](../../tools/folio-paper.mjs) 生成。独立的 [MoonBit 引文库](../../citation/)对不同的编译目标使用同一批测试。PDF 解析和写入分别用 PDF.js 和 pdf-lib。

### 独立样本的准备与回读

评测工具依赖另行安装的 PyMuPDF 1.26.5。每次将环境变量 `PF_LAB` 设为新的绝对路径，置于仓库之外。不要把论文、原始导出物或读者材料提交到 Git。脚本不会访问用户的浏览器配置。

| 输入 | 在 `tests/benchmark/` 下选用的脚本 |
| --- | --- |
| 人工对照 | `folio_controls.py` 生成 3 个可放行样例与 20 个应留待核对的反例。对反例检查的是是否放行，不能把它直接解释为落点错误。 |
| 开发与诊断 | `folio_holdout.py --fetch --prepare` 分层抽取 24 篇论文，不重复先前的 32 篇。检视结果后这组用于修正算法。 |
| 独立复验 | `folio_confirm.py --fetch --prepare` 从剩余文章中抽取另外 24 篇，分层数量受剩余样本限制。 |
| 补测 | 若遇到文本含空字符的索引失败，另建 `PF_LAB`，执行 `folio_supplement.py <原目录>`。分页查找取代空字符分隔。输入 PDF 保持不变，保留最初失败的记录。 |

仅在明确允许从 [ACL Anthology](https://aclanthology.org/) 下载资料时使用 `--fetch`。已有下载可脱机执行 `--prepare`。选取和定位规则沿用[论文参照说明](../../tests/benchmark/acl-reference.md)。每组准备好后，通过 `python tests/benchmark/folio_compare.py` 分别执行两版并重新读取输出 PDF。另行搭建隔离的本机 Gamma 实例后，才可选用 `--gamma` 对照。普通阅读器不会连接该服务。

保存的批注需要页码和有序字形序列都与参照相同才能记为精确。未能建立参照的选区单列。模拟选区的比例不能推算用户平均能节约的时间，这些参照也不涵盖读者的实际意图。
