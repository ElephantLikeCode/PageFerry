# 组件、参考与对照

[English overview](english.md) · [工程设计](architecture.md) · [随附许可](../THIRD_PARTY_NOTICES.md)

## 阅读器与库

页渡的 MoonBit 核心独立实现文本匹配、证据与冲突检查、选区几何、编辑差异和笔记清单。核心只依赖 MoonBit 标准库。浏览器版使用下列组件读取和写出 PDF。下载文件不需要在运行时安装这些组件。

| 来源 | 许可与使用范围 |
| --- | --- |
| [Mozilla PDF.js](https://github.com/mozilla/pdf.js) 5.6.205 | [Apache-2.0](https://github.com/mozilla/pdf.js/blob/master/LICENSE)。读取、渲染、字体与字符表。[打包脚本](../tools/pack.mjs)修改工作线程以保留字形位置、选区、批注标识及绘图信息。独立核对图章时会用到额外的渲染路径。 |
| [pdf-lib](https://github.com/Hopding/pdf-lib) 1.17.1 | [MIT](https://github.com/Hopding/pdf-lib/blob/master/LICENSE.md)。写入带批注副本和构造练习材料。 |
| [Independent JPEG Group](https://www.ijg.org/) 9f | [原始说明与许可](../tools/codec/IJG-README.txt)。局部栅格核对，保留[封装源码](../tools/codec/verify.c)、[重建说明](../tools/codec/rebuild.py)与[运行库声明](../tools/codec/runtime.txt)。 |
| [Noto Sans SC](https://github.com/notofonts/noto-cjk) | SIL OFL 1.1。在部分虚构样例 PDF 内嵌字体子集。[字体与运行依赖声明](../THIRD_PARTY_NOTICES.md)。 |

基础版与 Desk 的区别见[构建说明](build.md)。软件许可证可以从离线阅读器的「使用说明」中查看。仓库根目录的 Apache-2.0 适用于页渡项目代码，各项外部资源按其随附许可使用。

## 只在个别实验中使用的资源

- 英文行尾断词实验使用 [TeX 美式英语断词模式](https://github.com/hyphenation/tex-hyphen/blob/5684c0f51c0b81133db2efbe60a408b4155a3ff5/hyph-utf8/tex/generic/hyph-utf8/patterns/tex/hyph-en-us.tex)，保留[源文件声明](../tests/benchmark/hyph-en-us.txt)。
- 拼写验证实验使用 [CMUdict](https://github.com/cmusphinx/cmudict/tree/74790861f652b15e4ac49015a90074ad62a27690) 的英文词形，已移除发音数据。[许可](../assets/word-lookup/cmu-en-license.txt)随派生词表提供。
- [Playwright](https://github.com/microsoft/playwright) 在开发阶段驱动浏览器测试。[PyMuPDF](https://github.com/pymupdf/PyMuPDF) 和 [pypdf](https://github.com/py-pdf/pypdf) 用于本地生成或读回测试文件，均不随阅读器分发。

## 论文修订资料与定位思路

- [ACL Anthology 修订说明](https://aclanthology.org/info/corrections/)与[公开卷目](https://github.com/acl-org/acl-anthology/tree/e338cafdb85b80593a280a03b1a7ad5ba6a8764d/data/xml)提供版本与校验信息。论文按各自来源许可使用。
- [eLife 公开评审稿数据](https://github.com/elifesciences/enhanced-preprints-data)提供另一批实际修订稿，并有不同的审稿意见和作者回复版式。[arXivEdits](https://arxiv.org/abs/2210.15067)用于选取跨版本预印本。网页不在线读取这些出版物。
- [W3C Web Annotation](https://www.w3.org/TR/annotation-model/#text-quote-selector)定义了用原句及两侧文本描述目标的办法。页渡结合逐页的文字与几何核对，研究程序另生成模拟标记。参见[计分和限制](folio/reader.zh.md)。

## 外部对照

下列工具分别运行，用于比较迁移建议、写出文件或读回字段。它们的应用代码不随阅读器或 MoonBit 模块分发。没有把它们移植成页渡。不同工具参加的实验和输入条件见[逐组对照](review05.zh.md)。实验适配层、版本和数据获取步骤见[复现说明](../tests/benchmark/README.md)。

| 对照对象 | 参考范围及许可入口 |
| --- | --- |
| [Gamma](https://github.com/tim4431/gamma) | 默认、无警告和逐项复核流程。[AGPL-3.0](https://github.com/tim4431/gamma/blob/main/LICENSE) |
| [Zotero PDF Update](https://github.com/bpiwowar/zotero-pdf-update) | 推荐位置。[AGPL-3.0](https://github.com/bpiwowar/zotero-pdf-update/blob/main/LICENSE) |
| [MarginCarry](https://github.com/0then0/margincarry) | 推荐规则与不同字形输入的敏感性。[Apache-2.0](https://github.com/0then0/margincarry/blob/main/LICENSE) |
| [Hypothesis](https://github.com/hypothesis/client/blob/1c9d82c8beed244d42cb2f685ae17fdf4824ad70/src/annotator/anchoring/pdf.ts) | 文本锚定建议，未测 PDF 写回。[许可与子组件](https://github.com/hypothesis/client/blob/1c9d82c8beed244d42cb2f685ae17fdf4824ad70/LICENSE) |
| [Zotero document-worker](https://github.com/zotero/document-worker/tree/ce942b01a54c0dedc343799a0f1f1221f01cbb74) | 署名、标签与选区的读写互操作验证。[AGPL-3.0](https://github.com/zotero/document-worker/blob/ce942b01a54c0dedc343799a0f1f1221f01cbb74/COPYING) |
| [PDF Annotation Cloner](https://github.com/Hypercub3/pdf-annotation-cloner) | 位置、页面对齐与相关输出。未确认独立再分发许可，未捆绑其代码。 |
| [maforn](https://github.com/maforn/pdf-annotations-transfer) 与 [pdfanno](https://github.com/youngfly93/pdfanno) | 批注转移与版本定位对照。分别按上游 GPL-3.0 和 AGPL-3.0 系列许可获取。 |

样例手册为虚构材料。研究用的论文、软件手册、原始读者笔记和第三方应用需分别按来源许可获取。公开统计不能代替实际文档上的人工复核。
