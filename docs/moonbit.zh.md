# 用 MoonBit 核对一条引文

旧版和新版都提到了 *median error*。如果只搜索划线的这两个词，就会错过紧跟在后面的数字从 3.2 变成了 5.2。下面用纯文字重现这一条校样，再看看怎样处理重复原文。

## 先试两段话

安装 [MoonBit 工具链](https://www.moonbitlang.com/download/)，在模块根目录运行。这个例子使用标准库，无需安装 PDF 解析器。

```sh
moon run cmd/quote --target wasm-gc
```

程序把旧版第 1 页的选区对应到新版第 2 页，列出两段原文。两边的〔〕标出同一句引文。它仍计入待核对项。

```text
数字有变　3.2 → 5.2

    旧版　At the inlet, the 〔median error〕 was 3.2 mm.
    候选　At the inlet, the 〔median error〕 was 5.2 mm.
```

再试一个选区没变、结论可能改变的例子。

```sh
moon run cmd/quote --target wasm-gc -- --before "The difference was significant after adjustment." --after "The difference was not significant after adjustment." --quote "significant after adjustment" --json
```

`normalized_exact` 为真，说明检索文字命中。`difference` 是 `EditedContext`，说明选区本身一样，但附近有变化。检查返回的 `excerpt` 可以看到多了一个 *not*。工具只提示文字差异，结论由读者判断。

## 同一句原文出现两次

```sh
moon run cmd/quote --target wasm-gc -- --before "North gate: 14 days. South gate: 14 days." --after "South gate: 21 days." --quote "14 days" --prefix "South gate: "
```

试着去掉 `--prefix "South gate: "`。此时旧版有两处命中，程序会提示补充上下文并以状态码 2 退出。前缀和后缀是紧贴引文的原文，空格也要对应。整页文字可重复传入 `--before` 和 `--after`，每个参数值代表对应版本的一页。

命令行可能保留输入历史。处理私密原文时，建议在应用内调用 [纯文本接口](../plaintext/pkg.generated.mbti)，或在浏览器本地打开 PDF。演示文字均为虚构。

## 读懂接口结果

- `Document::select` 在旧版原文定位，拒绝跨页拼接、首尾空白、无效字符边界和有歧义的原句。已有原文选区时也可用 `Range` 直接调用 `inspect`。
- 页和偏移从零开始，范围包含起点、不含终点。纯文本接口的偏移以原文 UTF-16 单元计，保留空格和换行。底层定位接口使用检索文本的偏移，二者类型不同。
- `SameWindow` 只表示所选原文与有界窗口一致。`EditedSelection` 包括选区内的空格改动。`SplitPage` 同时返回首段和 `continuation`，不会把换页处擅自补成空格。
- `Inspection::entry(index=0)` 只把一个候选放入待核对清单。没有候选时调用 `entry()` 可保留原文并注明未定位。文字接口没有图形和权限信息，不会改写 PDF。
- 每版最多 1,700 页、400 万个 UTF-16 单元，引文和各侧锚点各不超过 1,600 个单元。数字提示只标记一处独立替换，不会换算单位，年份和编号也可能命中。

## 从原文到 PDF 副本

| 工作 | 实现 | 可复验的入口 |
| --- | --- | --- |
| 原文与检索位置互转、处理同句多处出现 | [MoonBit 纯文本适配](../plaintext/) | [文字与换页测试](../plaintext/reflow_test.mbt) |
| 比较候选、上下文和跨页位置 | [MoonBit 定位](../locate.mbt) 与 [跨页处理](../breaks.mbt) | [错位原句示例](../cmd/walkthrough/main.mbt) |
| 核对数字、出版行、五页实测页脚、生成引文对照 | [MoonBit 引文库](../citation/) | [页脚与图形测试](../citation/series_test.mbt) |
| 用字形坐标反选文字、处理冲突 | [MoonBit 几何](../geometry.mbt) 与 [复核](../review.mbt) | [底层接口](../pkg.generated.mbti) |
| 核对会议日期、卷名、首尾页号及首页全文 | [印刷页核对](../citation/leaf.mbt) | [日期与卷次反例](../citation/leaf_test.mbt) |
| 分批抽样、撤回与统计 | [抽样](../inspection/sampling.mbt) | [抽样测试](../inspection/sampling_test.mbt) |
| 回读副本，检查重复、缺项、内容和坐标 | [导出清单](../inspection/export.mbt) | [故障测试](../tests/folio-export.mjs) |
| 按篇比较精确、近似、待办和未知 | [复算器](../study/score.mbt) | [匿名数据与读法](folio/validation.zh.md) |
| 解析 PDF、交互、部分版式规则、写出副本 | [浏览器端](../web/)与 [MoonBit 桥接](../bridge/folio/)，使用 PDF.js 和 pdf-lib | [离线阅读器测试](../tests/folio-paper.mjs) |
| 对比目标范围和实际高亮框内的有序字形 | [矩形和字形](../glyphs/glyphs.mbt) | [重叠、双栏和错序](../glyphs/glyphs_test.mbt) |
| 不读取原始分数，复核已导出的 PDF | [MoonBit 回读](../study/readback.mbt)及 [PDF 提取](../tests/benchmark/folio_rectangles.py) | [核验方法](folio/validation.zh.md#用新导出的副本复验) |
| 构造样例、历史实验、独立回读 | [Python 和 JavaScript 复验程序](../tests/benchmark/) | [复验说明](folio/README.md) |

主分支的抽样、导出核对、字形范围和扩展引文检查使用 0.11.0 开发版。已发布的 [0.10.0](https://mooncakes.io/docs/ElephantLikeCode/page_ferry@0.10.0) 对应[首次发布时的源码](https://github.com/ElephantLikeCode/PageFerry/tree/1226d3995ef48b626163a61dbf6e0ecb16890f56)。复算器在研究目录独立构建，不随核心包发布。

## 检查独立模块

```sh
moon check --target wasm-gc
moon test --target js
moon test --target wasm-gc
moon package --list
python tools/check_module.py
```

最后一条从仓库运行，使用 Python 标准库检查实际打包文件，逐个比对原文件。在临时目录解包后用 `moon doc` 生成 API 文档，逐一校验 7 份说明是否进入 `readme_content`，然后再次测试两个目标，运行命令行，再建立一个独立 MoonBit 模块，编译并运行[库说明](../README.mbt.md)里的三段用例。此过程不登录、不上传。

[打包清单](../.moonignore)只包含模块描述、根包和四个子包（`citation`、`glyphs`、`inspection`、`plaintext`）、命令行和演示、MoonBit 测试、生成的接口、说明与许可证。浏览器、评测脚本和实验材料留在仓库里，供应用开发和复验使用。

[项目首页](../README.md) · [浏览器校样](folio/README.md) · [移植复验](folio/citation-port.zh.md)
