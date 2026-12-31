# 页渡 · 参考文献与作者回复

历史说明。请按[图注与摘要](START-HARBOUR.md)构建当前版本。

本地开发版 0.12.1。测试使用虚构的两份稿子。在已编号的审稿意见下碰到参考文献时，常规匹配仍在这里结束。如果两版都有这样的书目，其中一份被引入作者回复，新接口会返回两侧的标题。它只提醒读者核对，不能给任何候选添加自动写入许可。

## 直接用 MoonBit 检查

[接口示例和边界条件](proofread/chapters/README.md)包括一个带子标题的例子。实际使用时按原页的阅读顺序传入文本。页码、行号从零开始。将不可读的页保留为空数组，以免跨越缺页推断。

```sh
moon test --target js
moon test --target wasm-gc
python tools/check_module.py
```

最后一个命令只在本地打包、解压并从独立项目调用示例。它不会执行发布。使用未关闭断言的 Python 3.12。复验时使用 moon 0.1.20261218 和 moonc 1.0.0-rc3+59b6157b9。其他版本可能生成不同的 JavaScript，请按脚本报错检查构建产物。

## 复现离线页面

打开现成的网页无需安装依赖。开发时用 Node 22、npm 11.4.1 和包内锁定的依赖。命令从这个目录执行。首次安装可能需要连接 npm。

```sh
npm ci --ignore-scripts --no-audit --no-fund
moon build bridge/anchors --target js --release
python tools/folio_anchors.py
moon build bridge/front --target js --release
python tools/folio_front.py
moon build bridge/chapters --target js --release
python tools/folio_reference_guard.py
```

| 文件 | 用途 | SHA-256 |
|---|---|---|
| dist/index.html | 原来发布的网页，作为构建起点 | `864637c533fe60a8c906680b51acce8069c5c0a466149b0b9be9b060997accbb` |
| dist/PageFerry-Compound-Preview.html | 单词核对 | `18a84098f9180440676f27baeeeddb16ee1b3ed1794b36967d12ba292de8ed67` |
| dist/PageFerry-Abstract-Preview.html | 摘要及题名核对，0.12.0 | `c0b6364a1f00dd938472d4d4e4a0ffa683c72e44300af0eb72a49675b4678003` |
| dist/PageFerry-Source-Preview.html | 新增书目出处核对，0.12.1 | `f84beb028fdf792cc66b0c2007828256e01d48f7d0a0f1da9974c8882516e062` |

如果早期构建脚本需要旧版章节模块，请使用原来的开发快照。本地试用版以归档的稳定读者为起点，以上顺序可以避免重建过往的全部实验。其余历史资料描述各自的里程碑。

## 真实浏览器与导出副本

请在隔离的 Python 环境中安装 PyMuPDF 1.26.5、pypdfium2 5.14.0，并使用系统安装的 Chrome。Playwright 打开临时离线上下文，不使用登录资料。

```sh
node tests/folio-sources.mjs
python tests/verify_sources.py
node tests/folio-titles.mjs
python tests/verify_titles.py qa/paper --full
node tests/folio-chapters.mjs dist/PageFerry-Source-Preview.html
```

第一组会打开《潮汐表》的四种情境，检查手动确认、撤销和导出，用两套引擎重读原生高亮。第二组检验副标题改动和单条排除。第三组检验重复引文的章节选择。生成文件只留在 qa 目录。

实际论文及人工资料不含在源码包内。外层交付包的 records 目录另含可独立复算的匿名记录及方法说明。
