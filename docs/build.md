# 构建与复验

从项目根目录执行。以下命令不需要用户文档、用户数据、MoonBit365 账号或发布权限。首次下载编译器和 npm 依赖需要联网。

## 独立使用 MoonBit

```sh
moon check --target js
moon check --target wasm-gc
moon test --target js
moon test --target wasm-gc
moon run cmd/walkthrough --target wasm-gc
moon run cmd/quote --target wasm-gc
moon run cmd/quote --target js -- --breaks --json
python tools/check_module.py
```

最后一条命令用 Python 3.10 以上版本和 MoonBit 工具链生成本地模块包，检查内容，在空目录解开包，分别用两个后端运行测试和示例。它不登录或上传。示例输出应保留第一页的同句备选，同时把第二页由「需要」改成「无需」的条款交给读者判断。

MoonBit 库从 0.10.0 开始独立版本管理。保留 Desk 0.9.9 的 npm 版本和归档构建记录。模块的 [API 说明](../README.mbt.md) 与浏览器入口分开。打包范围由 [发布过滤文件](../.moonignore) 和 [独立检查](../tools/check_module.py) 共同约束。包内有核心库、白盒测试、示例、接口、说明和许可证。仓库另有浏览器桥接测试，所以完整工程和模块包的测试数量不同。

0.10.0 归档内的 [README.moon.md](https://github.com/ElephantLikeCode/PageFerry/blob/1226d3995ef48b626163a61dbf6e0ecb16890f56/README.moon.md) 可以直接阅读。该文件名在 `moon.mod` 中指定，仍未进入文档生成器的首页字段。0.12.5 改用 `README.mbt.md` 和各子包的 `README.md`。打包后从临时目录运行 `moon doc`，逐一比较生成的 `resource.json` 中的 `readme_content` 和 15 份原文。生成结果为空或不完整会让检查失败。

## 构建 0.12.5 阅读器

复现发布文件使用 Windows 上的 moon 0.1.20261218、moonc 1.0.0-rc3+59b6157b9、Node 22.11.0 和 Python 3.12。保留 Git 的 LF 行尾，开启 Python 断言。使用代码库根目录里的 `package-lock.json`。这里的 npm 版本号仍属于早期基础阅读器。

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run build:reader
python tools/check_review.py
```

打开 `dist/PageFerry-Check.html#maps` 可复现三条笔记的例子。在文件管理器里可以先打开 HTML，再点「更多示例」。阅读器文件的 SHA-256 为 `293237f0b2adaa23ba1928279e9bc7840ec8025172eb0d2944999540268dcaee`。网站将它按原字节部署为 `index.html`。

构建从[固定的 0.11 网页](../tools/reader/)出发，重新编译八个 MoonBit 桥接模块，核对每一页的中间产物。它不会读取先前的 `dist/index.html`，也不需要下载论文。遇到编译器输出差异时会中止，请先核对版本和工作目录。若旧产物与目标不同，请用新的检出目录构建。编译网页不生成实测附件，完整阅读器、报告和复算回执可从[离线包](https://pageferry.100elephants.top/PageFerry-Folio.zip)获取。

部署前用 Chrome、PyMuPDF 1.26.5、pypdfium2 5.14.0 做导出复验。完成上述依赖准备后运行 `python tools/reader_kit.py --run first`。重跑时换一个未用过的目录前缀。[分步说明](../START-HARBOUR.md)列出各样例和预期结果。[数据复算](review-0.12.5/)只使用标准库，和重新抽样、运行浏览器是两个独立检查。

## 历史 Folio 构建

下文的 Folio、Desk 等命令记录各自版本的流程。需要复刻历史版时请在[对应的旧仓库快照](https://github.com/ElephantLikeCode/PageFerry/tree/77ffcacb6e5ef6bf60945b20f36fd5829a103620)中操作。

使用下文的 Windows 工具链，在仓库根目录执行。安装依赖之后不需要联网。加上 `--test` 可在本机 Chrome 上离线检查开始页、短公式、两座栈桥、审稿与回复、值班日志和论文实测页，还会对混合断词做穷举对照。

```sh
npm ci --ignore-scripts --omit=optional --no-audit --no-fund
python tools/build_folio.py --test
```

[构建脚本](../tools/build_folio.py)按顺序重建基础版、校样、读回统计和分发包。这套旧构建的网页是 `dist/index.html` 和 `dist/evidence.html`。离线包是 `dist/PageFerry-Folio.zip`。包里的 `PageFerry-Folio.html` 与 `dist/index.html` 相同。已经生成的网页在其他平台上无需重新编译。

## 基础阅读器

```sh
npm ci --ignore-scripts --omit=optional --no-audit --no-fund
npm test
npm run build
node tests/desk.mjs
```

最后一项用本机 Chrome 离线读取两版虚构的社区服务指南，检查 12 条复用原句的改写、候选切换、导出记录和带批注副本。可设置 `PAGEFERRY_BROWSER=msedge`。PowerShell 若不允许调用 npm 脚本，可用 `npm.cmd`。

`dist/PageFerry.html` 是 0.9.9 基础阅读器。双栏版在此基础上加入若干经独立核查的扩展。`dist/PageFerry-Desk.html` 和后续的 Folio 都提供 360 条内置交接记录。`qa/` 下的文件带测试接口，请勿分发。

## 重现离线双栏版

已安装锁文件依赖时，可直接运行下列命令。它会执行下面的编译和扩展步骤，额外构建单份 PDF 自测页，最后产出 `dist/PageFerry-Desk.zip`。压缩包只包含两个核验过的 HTML、使用说明、许可证与摘要清单。浏览器验收测试需要另行执行。

**在 Linux 上**，推荐运行上面的核心库与基础阅读器流程。第一次 [Ubuntu 自动构建](https://github.com/ElephantLikeCode/PageFerry/actions/runs/52441302686) 中基础版导出测试通过，但构建摘要与 Windows 有差异。双栏版的固定构建按下方 Windows 环境复现。使用已打包的 HTML 时无需 MoonBit 工具链。

```sh
python tools/build_offline.py
```

记录环境为 Windows x64、Moon 0.1.20261218 (6ec65ea)、moonc v1.0.0-rc3+59b6157b9、Node.js 22.11.0、npm 10.9.0 和 Python 3.12。先按上一节安装依赖。源码和所有中间产物均按原有摘要核对。若其他版本的编译器或压缩库产生不同字节，扩展构建会停止。可独立构建基础阅读器。保留原摘要，避免把其他构建的结果当作已测版本的证据。

```sh
moon build --target js --release
node tools/pack.mjs
node tools/pack.mjs --qa
python tools/experiments.py
node tools/reader.mjs
node tools/zotero.mjs
node tools/print.mjs
node tools/plate.mjs
node tools/guard.mjs
node tools/letters.mjs
node tools/proof.mjs
node tools/desk.mjs
node tests/proof.mjs --desk --sample
```

安装 [研究依赖](../tests/requirements.txt) 后可以通过另一套 PDF 实现检查导出副本。推荐使用独立的 Python 虚拟环境。此步不需要获取外部论文。

```sh
python tests/inbox_check.py qa/desk-ui-sample/inbox1360.pdf qa/desk-ui-sample/inbox375.pdf
python tests/trybook.py
node tests/trybook.mjs --proof
python tests/trybook.py --proof --check
```

同一份演示在两个窗口分别执行。每次导出应有 310 条位置和文字均匹配。待办的 50 条中有 10 条内容改写、16 条目标重复、16 条目标缺失，另有 8 条可定位但被留待核对。这是同一份虚构样例的回归测试。

自测页对虚构材料执行六种变换，同页复制和页渡各有六行。测试会检查每一行的计数。图像化且位置不变时，同页复制在六条中全部命中，页渡全部暂缓。这个反例有助于判断什么时候应直接保留原坐标。

## 引文校勘版与复算器

在上面的离线构建完成后，生成 Folio 的正式页面与测试页面。打包步骤验证待分发页面的完整摘要。故障注入只在测试脚本中发生，模拟重复写出、回复指向错误、可见性改变等情况。历史实验固定了 `package.json` 的内容，这里单独运行新增测试。

```sh
moon build --target js --release
node tools/folio-reader.mjs
node tools/folio-reader.mjs --check
node tools/folio-passages.mjs
node tools/folio-passages.mjs --check
node tools/folio-window.mjs
node tools/folio-window.mjs --check
node tools/folio-panel-counts.mjs
node tools/folio-latest.mjs --bundles repair distance workshops annual later current currentWords insideWords contextWords
node tools/folio-markup.mjs
node tools/folio-evidence.mjs
node tests/folio-places.mjs
node tests/folio-panels.mjs
node tests/folio-window.mjs
node tests/folio-locate.mjs
node tests/folio-recovery.mjs
node tests/folio-slips.mjs
node tests/folio-together.mjs
node tests/folio-evidence.mjs
node tests/folio-export.mjs
node tests/folio-paper.mjs
node tests/folio-inspection.mjs
node tests/proof.mjs --folio --sample
python tests/inbox_check.py qa/folio-ui-sample/inbox1360.pdf qa/folio-ui-sample/inbox375.pdf
python tools/folio_package.py
node tests/folio-start.mjs
node tests/folio-counters.mjs
node tests/proof.mjs --folio --site --sample
python tests/inbox_check.py qa/site-ui-sample/inbox1360.pdf qa/site-ui-sample/inbox375.pdf
python tests/benchmark/folio_paired.py
python tests/benchmark/folio_linegrade.py
python tests/benchmark/folio_termresults.py
python tests/benchmark/folio_counterresults.py
python tests/benchmark/folio_windowread.py
```

公式原框测试的入口为 `dist/reader/PageFerry-Folio.html`。从它加上[首页示例目录](../web/folio-examples.html)，核对定位段和整页摘要后生成 `dist/PageFerry-Paired.html`，保留这份自动迁移复验的网页。再加入[混合断词手动查找](folio/lineends.zh.md)、横线解释和练习，生成 `dist/PageFerry-Piers.html`。加上[审稿与回复](folio/terms.zh.md)后保留 `dist/PageFerry-Reviews.html`。最终阶段同时构建 `qa/PageFerry-Counters.html` 与发给读者的 `dist/index.html`，并逐字节比较定位代码。测试页有专用测试接口，不会进入分发包。保留计分基准 `dist/PageFerry-Folio.html` 和图注对读版 `dist/current/PageFerry-Folio.html`。[图注构建](../tools/folio-passages.mjs)和[公式预览构建](../tools/folio-window.mjs)分别还原上一份文件，并检查自动定位代码相同。打包文件 `dist/PageFerry-Folio.zip` 还包含 `evidence.html`、使用说明与第三方许可。单独运行 `tools/folio.mjs` 只能生成历史起点。请使用 [folio-reader.mjs](../tools/folio-reader.mjs) 顺序构建，它在临时目录用固定来源重现旧接口，再添加新的候选对读和选区查找。独立运行的测试见[阅读器复验](folio/README.md#复验)。

[章节归属测试](folio/chapters.zh.md)可用 `python tests/benchmark/folio_chapterstudy.py` 重算。`dist/evidence.html#source` 里的四种筛选由 MoonBit 独立计数。核对脚本会同时检查屏幕上的计数和下载的逐条 CSV。

[此前的独立测试](folio/counters.zh.md)可以用 `python tests/benchmark/folio_counterresults.py` 复算全部匿名记录，也可打开 `dist/evidence.html` 查看单词和普通取样的对照。只有从 PDF 回读才需要额外的研究依赖。

复算历史匿名逐条记录时，无需 PDF、Python、浏览器或第三方 npm 包。下列命令会在本机使用 MoonBit 和 Node.js 打印结果。原有数据及局限见[跨稿复查](folio/revisions.zh.md)，原方法见[复验报告](folio/validation.zh.md)。

```sh
moon build study --target js --release
node tools/folio-latest.mjs repair distance current currentWords insideWords contextWords
node tools/folio-markup.mjs
node tools/folio-recount.mjs fifth
node tools/folio-recount.mjs --json
```

独立检查实际高亮范围时，用 PyMuPDF 1.26.5 读取保留的副本并设置 `PF_LAB`。运行 `node tools/folio-verify.mjs pfreadback --pdf`，由 [MoonBit 字形索引](../glyphs/)从原始坐标重新计分。参考[目录准备与复验](folio/validation.zh.md#直接从高亮框重新计分)。

## 研究记录

运行 `node tools/results.mjs`、`node tools/brief.mjs`、`node tools/workload.mjs` 可以从仓库内的结果生成三份离线报告。原始出版物、个人文件及第三方程序不随仓库发布。逐项说明见[研究目录](../tests/benchmark/README.md)。

[自动检查](../.github/workflows/verify.yml) 在 Linux 上使用当前稳定编译器，覆盖核心、模块包、JS 接口、基础版的离线 PDF 导出及历史源文件校验。双栏版的固定构建和两种视口下的独立读回是发布前的额外检查。
