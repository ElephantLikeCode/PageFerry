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
python tools/check_module.py
```

最后一条命令用 Python 3.10 以上版本和 MoonBit 工具链生成本地模块包，检查内容，在空目录解开包，分别用两个后端运行测试和示例。它不登录或上传。示例输出应保留第一页的同句备选，同时把第二页由「需要」改成「无需」的条款交给读者判断。

MoonBit 库从 0.10.0 开始独立版本管理。保留 Desk 0.9.9 的 npm 版本和归档构建记录。模块的 [API 说明](../README.mbt.md) 与浏览器入口分开。打包范围由 [发布过滤文件](../.moonignore) 和 [独立检查](../tools/check_module.py) 共同约束。包内有核心库、白盒测试、示例、接口、说明和许可证。仓库另有浏览器桥接测试，所以完整工程和模块包的测试数量不同。

0.10.0 归档内的 [README.moon.md](https://github.com/ElephantLikeCode/PageFerry/blob/1226d3995ef48b626163a61dbf6e0ecb16890f56/README.moon.md) 可以直接阅读。该文件名在 `moon.mod` 中指定，仍未进入文档生成器的首页字段。开发版改用 `README.mbt.md` 和各子包的 `README.md`。打包后从临时目录运行 `moon doc`，逐一比较生成的 `resource.json` 中的 `readme_content` 和 7 份原文。生成结果为空或不完整会让检查失败。

## 基础阅读器

```sh
npm ci --ignore-scripts --omit=optional --no-audit --no-fund
npm test
npm run build
node tests/desk.mjs
```

最后一项用本机 Chrome 离线读取两版虚构的社区服务指南，检查 12 条复用原句的改写、候选切换、导出记录和带批注副本。可设置 `PAGEFERRY_BROWSER=msedge`。PowerShell 若不允许调用 npm 脚本，可用 `npm.cmd`。

`dist/PageFerry.html` 是 0.9.9 基础阅读器。双栏版在此基础上加入若干经独立核查的扩展。只有 `dist/PageFerry-Desk.html` 对应首页展示的 360 条内置交接记录。`qa/` 下的文件带测试接口，请勿分发。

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
node tools/folio.mjs
node tests/folio-export.mjs
node tests/folio-paper.mjs
node tests/folio-inspection.mjs
node tests/proof.mjs --folio --sample
python tests/inbox_check.py qa/folio-ui-sample/inbox1360.pdf qa/folio-ui-sample/inbox375.pdf
python tools/folio_package.py
```

仅复算匿名逐条记录时，无需 PDF、Python、浏览器或第三方 npm 包。下列命令会在本机使用 MoonBit 和 Node.js 打印结果。完整资料和局限见[复验报告](folio/validation.zh.md)。

```sh
moon build study --target js --release
node tools/folio-recount.mjs fifth
node tools/folio-recount.mjs --json
```

独立检查实际高亮范围时，用 PyMuPDF 1.26.5 读取保留的副本并设置 `PF_LAB`。运行 `node tools/folio-verify.mjs pfreadback --pdf`，由 [MoonBit 字形索引](../glyphs/)从原始坐标重新计分。参考[目录准备与复验](folio/validation.zh.md#直接从高亮框重新计分)。

## 研究记录

运行 `node tools/results.mjs`、`node tools/brief.mjs`、`node tools/workload.mjs` 可以从仓库内的结果生成三份离线报告。原始出版物、个人文件及第三方程序不随仓库发布。逐项说明见[研究目录](../tests/benchmark/README.md)。

[自动检查](../.github/workflows/verify.yml) 在 Linux 上使用当前稳定编译器，覆盖核心、模块包、JS 接口、基础版的离线 PDF 导出及历史源文件校验。双栏版的固定构建和两种视口下的独立读回是发布前的额外检查。
