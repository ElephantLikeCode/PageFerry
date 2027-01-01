# 页渡 · 引用核对与合校

本页描述 0.13.0 双语阅读器 R2和用于对照的冻结实测版。源码包含完整的前端、MoonBit 代码、人工编写的练习和离线检查。网页没有调用外部 PDF 服务。线上部署、比赛报送和发布到月饼包管理器均不在构建步骤内。

先在首页「跟着示例做一遍」，也可以进入[三步练习](https://pageferry.100elephants.top/#guide)。要处理自己的文献，请在首页直接选文件。切换语言会打开另一份阅读器，请先保存手头的工作。

## 用一分钟检查三种情况

1. **正文变了，笔记还引用旧数字。** 打开“核对笔记”。旧稿高亮的是词，笔记写了 18 分钟，新稿句子变成 12 分钟。点提示看前后原句。历史记录可以照原文保留。需要引用新数值时，先试填，复核后保存。黄色选区表示高亮范围，文字变化和笔记是分开的。
2. **同一句话有两处。** 在“示例库”里看“江岸手记”，也可以试“三人合校”。“核对审稿原文”并列标出同一编号下的审稿原文和作者回复里的引文。勾选要留在审稿原文的条目，核对后再整组加入。若想批在回复上，可以回校样逐条选。两种意图都可能合理。
3. **几个人合看一份稿。** 下载新稿副本后点“按署名核对”，核对谁的笔记被带过去、哪一条改了内容、哪几条没写入。可按人导出交接单，默认用组号和页码。署名相同的批注归在一起，不能据此认定作者身份。

自己的文件也能用这些功能。先选带文字批注的旧 PDF 和修订后的新 PDF，再点“打开校样”。已有的自动迁移选项默认关闭。仅在证据足够时显示相应的核对入口。个人文件不会套用示例中的说明文字。原文件不变。默认的校样、并排和旁注可以互相切换。

请保留原件。PDF 副本会保留署名，即使你改写了笔记。分享改写内容前应说明改动并征得相关人员同意。**引用核对单**会列出文件名、笔记和原文，适合自用。**交接单**默认省略这些信息和署名，仍会包含组号、页码、处理状态等。即使没有提示，也请检查重要数字和定位。复杂公式、多个数字同时变化、无文字层、权限和缺页等都会影响效果。

## 核对匹配项

打开校样时，页渡会列出适合一起处理的批注。点「核对匹配项」查看新稿选区、新旧页码和旧笔记。勾选只在预览中生效。点「选入」后才计入校样的已选数，最后另存 PDF。取消勾选会让该项继续待定。关闭预览会放弃本轮勾选。「撤销」可整组恢复。

R1 的预览改动仅影响读者操作、说明和界面计数。可通过下方的完整测试重跑中英文交叉打开、交换文件、重选和下载，以及六选五的换页练习。结果在 qa/bilingual01/files 和 qa/bilingual01/matches。PDF 页面与选区、署名和笔记分别由两套 PDF 库回读。

## R2 的自动定位

新版增加了三种需要额外证据的定位。编号标题要核对目录与正文，跨版本的短引文要能通过完整语句和适用范围的核对，署名里只改了标记时还要比对标题与摘要。涉及署名、页码或版本的笔记可能仍需人工判断。对中文句号后紧跟的引号或左括号，只有两稿的字形边界和选框都支持时才调整。默认关闭自动迁移，保留逐条核对。

[第 06 节的逐项记录](docs/review-0.13.0/placement/)列出旧网页 R1、原实验、当前 R2 与 Gamma 默认导出的结果。R2 对应中文阅读器的 SHA-256 为 54830c51514a2466977ad4cd4c3a3cb8dcff12e5621f613825515a97d313e22e，英文为 2648b9bfd5cd44c8bd607cfcc6e98e29c586b3fbb7ec422088f79eb103dd6efa。这一改动只用于网页和完整离线包，独立的 Mooncakes 库仍为 0.13.0。

## 重建本次网页

使用干净解压目录，保持源码原有换行。验证环境为 Windows、MoonBit CLI 0.1.20261218 (6ec65ea)、Node.js 22.11.0、Python 3.12.14、Chrome、PyMuPDF 1.26.5、pypdfium2。Node.js 的 PDF 读写库和 Playwright 版本由 package-lock.json 锁定。复现时请使用匹配的工具链和本地 Chrome。运行测试前在隔离的 Python 环境安装 PyMuPDF 和 pypdfium2。编译器更换可能使内嵌代码校验值变化。本快照会核对每一层父版本，构建失败时请先检查版本和换行。

```sh
npm ci --ignore-scripts
python -B tools/edition/build.py
node tests/edition-placements.mjs dist/edition
node tests/edition-report.mjs dist/edition qa/reader2-report
moon test --target js
moon test --target wasm-gc
python -B tools/test_citation_review.py qa/review01
python -B tools/test_edition.py qa/bilingual01
```

将最后一个参数改为新的输出目录即可重复测试。输入文件都是虚构作品和生成的练习。测试运行本机 Chrome，检查默认入口、三种读法、旧稿与新稿实选、引用核对、中文标题歧义、同句两处、编辑、撤回、保存恢复和署名分组，最后用两个阅读引擎核对导出的 PDF。

发布版网页为 `dist/edition/index.html` 和 `dist/edition/en/index.html`，可以双击使用。`dist/edition/proof` 下有两种语言的实测报告及可独立复算的三组数据。完整版下载额外附历史报告和对应构建的源码快照。开发版构建不访问 GitHub，不会凭空补齐历史附件和 `source.zip`。

`dist/PageFerry-Review.html` 是主对照实测版，SHA-256 为 `6d2b13a23ccd2fb48288f0570f23fe2ad3e9fd1e0828635f921e6b0d4aa098e7`。第 01–04 节的构建摘要只对应它。`dist/index.html` 是更早的校样版。兼容构建保留了当时的私有 npm 清单。网页和库的版本见 `moon.mod`。重建基线请使用新的检出目录。带有旧资源的目录可能触发父版校验。

```sh
python -I -B docs/review-0.13.0/results/recompute.py dist/PageFerry-Review.html
python -I -B docs/review-0.13.0/languages/recount.py
python -I -B docs/review-0.13.0/placement/recount.py
```

## Build the English and Chinese readers

Start from a clean checkout using the versions listed above. The commands in the first block build the readers, run the library tests and exercise the PDF controls in local Chrome. Use a new QA folder on each run. The second block checks the study tables from the standard library alone. See [the study notes](docs/review-0.13.0/) for test scopes.

Open `dist/edition/en/index.html` for English or `dist/edition/index.html` for Chinese. The build does not publish anything. The release bundle separately includes the matching source snapshot and older study attachments. Both readers embed their own original exercises. `tools/edition` pins the source reader before localising interface literals. Document-recognition expressions and user strings keep their original language. English reading lists use the new MoonBit function `notes_markdown_en`.

The R2 comparison is [separate](docs/review-0.13.0/placement/). Reader-specific MoonBit code under the editionlinks bridge and its browser adapter check headings, sentence context, byline symbols and punctuation boundaries. The packaged library remains at 0.13.0. The report test uses local Chrome at four widths to exercise the group selector in each language and verify the downloaded data.

## 代码导航

| 功能 | MoonBit | 网页衔接 |
| --- | --- | --- |
| 新旧句边界与引用值 | inspection/bounds、bridge/bounds | tools/enclose.js、note-claims.js、note-panel.js |
| 重复审稿原文的选择 | inspection/reviewcopy、bridge/reviewcopy | tools/reviewcopy.js |
| 审稿编号、断词和小节边界 | inspection/sections、bridge/sections | tools/sections.js |
| 目录证据、署名标记和标点边界 | bridge/editionlinks | tools/edition/placement.py、contents.js、sentence.js、byline.js、edge.js、memos.js |
| 英文摘录 | inventory_english.mbt、bridge/excerpts | tools/edition/english.py |
| 新手练习与示例库 | 复用正式版定位、保存和回读 | tools/edition/lesson.js、companion.js |
| 分组和交接统计 | inspection/handover、bridge/handover | tools/handover.js |

pairedvalues 和 parallel-frame.js 为多数值实验保留。正式构建选用单个明确变化的规则，未把实验模式加入当前网页。父版本的说明见 [PROOF-SITE.md](PROOF-SITE.md)。许可证和依赖声明见 [LICENSE](LICENSE)、[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。对照实验使用外部工具的独立安装，本源码和离线包不分发它们的程序、评测论文或个人文件。
