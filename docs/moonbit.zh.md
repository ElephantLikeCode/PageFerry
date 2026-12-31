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

## 找回断在两行的词

0.12.5 提供 [proofread](../proofread/README.md)。在 `moon.pkg` 中导入 `"ElephantLikeCode/page_ferry/proofread"`，把带真实换行的单页原文传给 `@proofread.find_on_page`。这个接口不需要预先生成 PDF 字形坐标。

```moonbit
test "保留原文坐标" {
  let page = "🌊 calibra-\r\n  tion results"
  guard @proofread.find_on_page(page, "calibration") is Ok(found) else {
    fail("请检查输入")
  }
  assert_eq(found.hits.length(), 1)
  let first = found.hits[0]
  assert_true(first.joined)
  assert_eq(page[first.start:first.end].to_owned(), "calibra-\r\n  tion")
}
```

用 UTF-16 单元从 0 计，右端不含在范围内。实际换行、缩进和连字符仍能从原文取回。`joined` 表示合并过疑似断词，`unknown_letter` 提醒有一个不可读字母，`truncated` 表示还有其他候选。默认保留前 20 处，可通过 `limit` 设置到 80。英语连字符是否有意义需对照原页。网页使用同一底层定位器，另外核对版面和字形。

## 认出同一句里作用不同的两条横线

```sh
moon run cmd/quote --target wasm-gc -- --breaks
moon run cmd/quote --target js -- --breaks --json
```

[两座栈桥](https://pageferry.100elephants.top/#piers)的文字版有两处命中。第一处提到西栈桥。第二处在东栈桥，跨三行。输出分别保留 *long-term* 的连字符、拼回 *recalibration*。起点从 0 计，结束位置不含在区间内。`earlier` 为真时，横线位置相对旧选区，否则相对新版整页。

传入自己的单页文字可用 `--breaks --quote OLD_EXCERPT --after NEW_PAGE`，保留真正的换行。带敏感信息的文本可在进程内调用 [`find_with_compounds` 与 `explain_compounds`](../proofread/README.md)，避开命令行历史。遇到多个候选时，程序不会代选。两处都在同一位置断行时，解释里不会猜测那条横线是否属于原词。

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

使用 `moon add ElephantLikeCode/page_ferry@0.12.5` 安装带抽样、导出核对、字形范围和[选区分组](../inspection/sheet/README.md)的库。早期的 [0.10.0](https://mooncakes.io/docs/ElephantLikeCode/page_ferry@0.10.0) 对应[首次发布时的源码](https://github.com/ElephantLikeCode/PageFerry/tree/1226d3995ef48b626163a61dbf6e0ecb16890f56)。复算器在研究目录独立构建，不随核心包发布。

## 看两幅图共用的句子

[重复段落接口](../proofread/README.md)直接处理原引文与 2 至 12 个不同位置。给 `@proofread.repeated_passages` 传入旧选区、候选及各自的前后文，返回结果保留候选顺序、两端的连续相同字数和可见的括号标记。只找到一处时返回 `None`，不能据此断言全文唯一。调用方仍需核对原页。

[网页样例](https://pageferry.100elephants.top/#panels)里两个位置都能读到 *tide line*。旧笔记写的是东栈桥。匹配的长度和邻近的 (A)、(B) 帮助人对照章节，读者决定哪一处属于原来的图。

## 核对公式原框

[原框预览](../proofread/frame.mbt)的 `@proofread.preview_frame` 接受新旧选中文字、字形网格、旧框坐标和两个灰度图块。由 MoonBit 检查两版字形的相对位置，确认两边的笔画都能在另一张图中找到对应。网页负责渲染图块，在两版完整页面上反查框内字形，向读者显示[对照示例](https://pageferry.100elephants.top/#formula)。这项检查只决定能否提供预览。

## 检查独立模块

```sh
moon check --target wasm-gc
moon test --target js
moon test --target wasm-gc
moon package --list
python tools/check_module.py
```

最后一条从仓库运行，使用 Python 标准库检查实际打包文件，逐个比对原文件。在临时目录解包后用 `moon doc` 生成 API 文档，逐一校验 8 份说明是否进入 `readme_content`，然后再次测试两个目标，运行命令行，再建立一个独立 MoonBit 模块，编译并运行[库说明](../README.mbt.md)里的四段用例以及断词检索、重复段落的两段示例。此过程不登录、不上传。

[打包清单](../.moonignore)只包含模块描述、根包和五个子包（`citation`、`glyphs`、`inspection`、`plaintext`、`proofread`）、命令行和演示、MoonBit 测试、生成的接口、说明与许可证。浏览器、评测脚本和实验材料留在仓库里，供应用开发和复验使用。

[项目首页](../README.md) · [浏览器校样](folio/README.md) · [移植复验](folio/citation-port.zh.md)
