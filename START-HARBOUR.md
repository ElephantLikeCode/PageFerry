# 页渡 · 对读版 0.12.5

[在线试读](https://pageferry.100elephants.top/#maps) · [实测报告](docs/review-0.12.5/) · [构建环境](docs/build.md)

网页在本机读取两份 PDF，导出带批注的修订稿。示例中的故事和人名均为虚构。构建使用[已校验的 0.11 输入](tools/reader/)，最终阅读器是 `dist/PageFerry-Check.html`。

## 一条命令生成完整阅读器

在下文指定的环境准备好 npm 依赖后，用 `python tools/reader_kit.py` 构建 dist/PageFerry-Check.html。要同时跑完整库测试及浏览器检查，可用 `python tools/reader_kit.py --run first`。再次验证请换一个新的测试目录名。

## 0.12.5　分开核对三种选区

构建后从「更多示例」打开《地图抽屉》，也可以在文件地址末尾加 `#maps` 直接对读，或加 `#maps-index` 先看分组。第 1 条的借展许可变了，第 2 条只是 inventory 跨行，第 3 条的数量从 18 改成 81。依次选「稍后」「选入」「核对差异 → 稍后」，再确认本组。导出的修订稿应该只在第 2 句有一条批注，笔记是「补充索引中的馆藏编号。」原文件仍保留全部三条。

连续对读每次最多 8 条。点击「改动总览」，可以对读全部，也可以只打开原字相同、断词写法不同或其他差异中的一组。每一组都需要逐条选择，未确认组中的选择可直接取消。对读中遇到其他差异，要再核对两版完整选区才能选入。仍可回到原页单独处理。相同只指选区，前后句、所在位置和笔记的适用性仍由读者判断。

新增的 MoonBit 接口在 `inspection/sheet/selection.mbt`。它只决定对读时怎样展示，不接触定位和写入。保留符号、大小写与数字。把常见的空格、制表和换行归为一个分隔符。若单个小写英文词在行末带连字符，先检查两版是否都保留该连字符，再试一次合并。合并成立也单独呈现。过长、空白、隐藏控制符等输入均交给人核对。

构建会先生成上一版 `dist/PageFerry-FieldGuide.html`，再嵌入新的分组代码。若需复验单项功能，请在新目录名下运行下列命令。

```sh
node tests/folio-checkpoint.mjs dist/PageFerry-Check.html maps
python tests/verify_checkpoint.py qa/maps
node tests/folio-sheet.mjs dist/PageFerry-Check.html groups
```

第一项在 6 种窗口宽度下验证示例、分组、返回、取消、双击保护、撤回和另存，并检查 12 组特意改过的文字。第二项由 MuPDF 与 PDFium 读回 18 份导出文件，逐条比对高亮、中文笔记与页面文字。第三项回归检查原有的分组与重叠候选。生成文件的 SHA-256 为 `293237f0b2adaa23ba1928279e9bc7840ec8025172eb0d2944999540268dcaee`。阅读器的「论文实测」链接需要将[离线包](https://pageferry.100elephants.top/PageFerry-Folio.zip)中的 `实测对照.html` 和附件 放在同一目录。阅读和导出可以独立运行。

## 0.12.4 的前后文核对

在「更多示例」打开《海岸记录》。第四页高亮看起来一样，但前一句新增了 not。高亮和笔记都应留在待办。用下面的片段打开其它情景。所有例子都用随包的虚构期刊，不会取代正在处理的文件。直接试读不会默认同意任何批注。

| 地址末尾 | 改动 |
| --- | --- |
| `#shore` | 前文加入 not |
| `#shore-time` | 记录时间 7 点变成 8 点 |
| `#shore-reverse` | 后文删去 never |
| `#shore-both` | 记录时间和后文均有改动 |
| `#shore-wrap` | 仅改变换行，保留印刷的连字符 |

高亮两侧原本只保证至少 64 个 UTF-16 代码单元。同一句较远处仍可能出现决定含义的短词。新判据从最短范围继续查到附近标点或当前页文字的边缘，每侧上限 320。无法找到合格边界时不使用这条自动规则。规则只针对有印刷连字符且满足多个独立条件的候选，不能保证理解完整段落。两侧核对不跨页。

`tools/folio_desk.py` 只为处于核对状态的候选补上相邻文本。单页索引用于显示，无权确认批注。`tools/folio_exhibit.py` 加入合成样本和入口，并将「论文实测」指向同目录的 `实测对照.html`。实测附录可从随包数据单独重建。源码重建的阅读器本身无需附录就可使用。

## 保留连字符与图注节选

有些复合词原本就有连字符。旧版恰好在连字符处换行，新版把词排在一行，连字符仍然存在。新的 MoonBit 判断会检查完整选区、两端句子、字符形状和全文唯一性。网页还核对两版页脚中的文章标识、递增版次与页码，只在唯一风险为断行排版且无其他冲突时允许纳入自动迁移。仍须主动勾选。无法核实就保留原来的处理方式。请另外核对图表和结论。

图注附近有很长的改写时，先核实紧贴高亮的完整上下文，再把节选里能确定的那几个词标回原页。省略部分不画线。这个预览不改变批注状态。

下方命令生成的是各步中间文件。构建完 dist/PageFerry-InkStage.html 后可依次运行以下命令。中间版本和最终文件的 SHA-256 均由 `tools/reader_kit.py` 核验。

```sh
moon build bridge/margins --target js --release
moon build bridge/transcript --target js --release
python tools/folio_fragments.py
python tools/folio_transcript.py
python tools/folio_desk.py
python tools/folio_exhibit.py
```

0.12.4 中间文件的 SHA-256 为 `679a77b3befd959fcf789a238df0fb92757de0e5fa23a2c78b483de5b1c826c1`。

## 0.12.2 的原页定位

这一版在双页对读上增加了词语快捷定位。试读《潮汐簿》后直接点有下划线的 *southern*，两版 PDF 会分别对准旧词和新词。也可用 Tab 和回车。没有可靠坐标时仅显示原页与提示，不会凭一个重复词猜位置。这一步使用 `python tools/folio_ink.py`，校验值为 `645d4ecb97b240a74d3b497cd56cd565c481a4fb31f6c3f2601ee1aaab6256a3`。下文列出分步构建顺序。所有版本的自动迁移统计都与后续手动动作分开。

## 从原页核对改动

双页对读是完整阅读器的上一步构建。先按下文重建 PageFerry-Reader.html，然后运行这两条命令。

```sh
moon build bridge/spreads --target js --release
python tools/folio_spreads.py
```

打开 dist/PageFerry-Spreads.html，点「试读《潮汐簿》」→「对照原页」→「southern → northern」。桌面并排显示两张原页。手机可切换上方的稿件名。红色下划线只在预览出现，点改动词可放大。黄色指原高亮，蓝色指新版位置。返回文字对照后再决定是否确认。仅切换与缩放不会写入 PDF。

这层视图用 [MoonBit 页内定位](inspection/sheet/README.md)把附近改动投回原页。普通高亮旁有数字或否定词的提示时，也有机会看到「在原页看改动」。只有完整、唯一的片段才能画线。受保护的文档、缺页、排版不确定、单词缺失或仅有短片段时都可能没有连线。只确认一个位置不会连带确认其他内容。

构建器验证上一版摘要值，检查回退所有视图改动后字节完全一致。生成的双页对读 SHA-256 为 `8dad062313dbac6deae9817237f60f0d180e82a2bfe5648f314d51ba482c0269`。原始三组匹配测量与之后的原页预览测试分别保存。请勿把查看一次改动当成确认。

## 先读一张图

打开生成的网页，点「试读《潮汐簿》」。南岸变成了北岸，旧笔记还适用吗？接着点「看摘要改写」，看结论的语气如何改变。再点「看图 2」，比较 *obser-↵vations* 和 *observations*。↵ 表示原稿的换行。这三个入口只显示原文，读完无需撤销。

用自己的文件时，先选带高亮的旧 PDF，再选新稿。「自动迁移」需要主动勾选。打开批注总览，符合条件时可点「图注断词」和「摘要改写」。并排显示的句子是节选。没有提示的段落也可能有改动。选区的位置可以确认，原笔记的结论仍须结合原图和全文判断。已有签名或保护策略的文件，优先保留原件。

## 用 MoonBit 检查两种问题

- [图注](citation/README.md)负责记录词形、图号、上下文和版面依据。
- [摘要](proofread/front/README.md)能在原句没变的情况下，把两边的改动单独取出来。题名核对组只收通过另一套条件的条目。
- 运行以下命令可独立测试库和示例。最后一步在临时目录里打包、解压、编译另一个工程。它不发布模块。

```sh
moon fmt --check
moon test --target js
moon test --target wasm-gc
python tools/check_module.py
```

## 重建实测版

固定版本为 moon 0.1.20261218、moonc 1.0.0-rc3+59b6157b9、Node 22.11.0、Python 3.12，使用源码中的 npm 锁文件。首次安装 npm 依赖可能联网。保留 LF 和 Python 断言。工作目录为源码根目录。

```sh
npm ci --ignore-scripts --no-audit --no-fund
moon build bridge/anchors --target js --release
moon build bridge/chapters --target js --release
moon build bridge/front --target js --release
moon build bridge/plates --target js --release
python tools/folio_anchors.py
python tools/folio_verify_reader.py PageFerry-Reader
```

PageFerry-Reader.html 的 SHA-256 应为 `d3c487b741ff5a7f63f5409b2e015e82c60f2603ea3613e965a3a056b097beb7`。构建以已验证的公开单文件为起点。命令会拒绝覆盖不同版本。其他 START 文件保留各次历史试验的说明和校验值。

## 用合成论文复验

需要 Chrome 和 npm 锁定的 Playwright。另在隔离的 Python 环境安装 PyMuPDF 1.26.5 和 pypdfium2 5.14.0。以下流程不需要下载任何论文。

```sh
node tests/folio-harbour.mjs dist/PageFerry-Reader.html harbour
node tests/folio-caption.mjs dist/PageFerry-Reader.html captions
python tests/verify_captions.py qa/captions
node tests/folio-titles.mjs dist/PageFerry-Reader.html titles
python tests/verify_titles.py qa/titles --full
```

第一组在 320、375、768、1024 和 1360 像素下试读并检查网络请求、切换、退出及批注数量。第二组用重复图号、补充图号、行距、前后文数字和否定词等反例检查图注，第三组检查题名核对和撤回。两套独立引擎读取导出的 19 份图注副本和 22 份题名副本，核对页面、原生高亮、笔记和字符位置。这些测试验证支持范围，不能推断实际文档的准确率。

使用双页对读版时，再用下列命令。从生成的图注样本中取原 PDF，在六种窗口大小下试读双页、切换方向、取消、放大、单独确认及撤销。测试只将虚构样例的下划线像素提交给本机核对脚本。另用十对没有期刊页眉的文件检查数字与否定词。每次复测用新的 qa 子目录。

```sh
node tests/folio-sheets.mjs dist/PageFerry-Spreads.html spreads
python tests/verify_sheets.py qa/spreads qa/captions
node tests/folio-outside.mjs dist/PageFerry-Spreads.html field
```

阅读器最终文件再运行以下检查。前两行核对正常例子、反例、是否勾选、撤销与 10 份导出副本，最后一行检查试读、文件选择和正在处理的文档不会相互覆盖。

```sh
node tests/folio-shore.mjs dist/PageFerry-Check.html shore
python tests/verify_shore.py qa/shore
node tests/folio-example.mjs dist/PageFerry-Check.html menu
```

实际论文与个人资料均不参与上述构建。基线网页中的 PDF 引擎及字体等仍按各自许可分发，详见仓库的第三方说明。
