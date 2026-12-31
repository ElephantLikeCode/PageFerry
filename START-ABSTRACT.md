# PageFerry · 摘要核对试用版

历史说明。请按[图注与摘要](START-HARBOUR.md)构建当前版本。

本地开发快照 0.12.0，未上传 Mooncakes。主仓库的原始构建流程仍在，下面这份说明用于复现摘要试验。根目录的 dist/index.html 是公开稳定版的固定副本，生成试用版前会比对其 SHA-256。原版代码与试用改动都在压缩包里。演示使用虚构材料。

## 月刊摘要的独立核对

[最小示例](proofread/front/README.md)中给出 MoonBit 库的输入、边界条件及用法。特殊版式才有机会进入额外核对。题名变化时，返回的是供读者判断的依据。该接口无权限写入批注。

```sh
moon test --target js
moon test --target wasm-gc
python tools/check_module.py
```

最后一个命令使用 moon package 在本机打包，再从解压的库、单独的消费工程验证示例。它不执行发布。

## 实际导出用的单文件网页

本次使用 Windows、Python 3.12、Node 22、npm 11.4.1、moon 0.1.20261218 和 moonc 1.0.0-rc3+59b6157b9。用已解析的依赖锁及固定工具链。首次安装依赖可能需联网。

```sh
npm ci --ignore-scripts --no-audit --no-fund
moon build bridge/anchors --target js --release
python tools/folio_anchors.py
moon build bridge/front --target js --release
python tools/folio_front.py
```

生成的 dist/PageFerry-Abstract-Preview.html 是实际参与对照的网页。预期 SHA-256 为 `c0b6364a1f00dd938472d4d4e4a0ffa683c72e44300af0eb72a49675b4678003`。如不一致，请先核对版本和换行符。构建器只接受固定的上一步输出。

## 浏览器、PDF 和反例

安装 Chrome 供 Playwright 调用。在隔离的 Python 环境中安装 PyMuPDF 1.26.5 和 pypdfium2 5.14.0。测试使用临时离线浏览器上下文。保留 Python 的默认断言。

```sh
node tests/folio-titles.mjs
python tests/verify_titles.py qa/paper --full
```

测试生成虚构期刊的改稿。两个题名不同时，仅比较选区本身还不够。第 2 条笔记所在句之后的时间从中午改成下午四点时，允许按篇核对第 1、3 条，第 2 条留给读者。若题名变动同时有重叠选区、重复原句、否定词、页脚文献号矛盾或既有批注，检查是否按预期退出。验证脚本用两套 PDF 引擎重新读取实际导出的批注。

根目录的其余资料记录之前的公开版本。最新的页渡、两版并排演示、许可说明、试验记录与复算脚本在本次交付包中。
