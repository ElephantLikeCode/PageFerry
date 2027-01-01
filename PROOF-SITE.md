# 页渡 · 在线校样版

[打开页渡](https://pageferry.100elephants.top/)　[实测对照](https://pageferry.100elephants.top/proof/report.html)　[项目仓库](https://github.com/ElephantLikeCode/PageFerry)

选择带批注的旧稿和修订后的新稿，点“打开校样”。浏览器在本机读取文件。校样只列出与批注相关的页面，不为整份论文做文字校对。自动迁移要另行勾选。单份 PDF 可以单独摘录笔记。

- **校样** 默认把同一页的批注分成一到两条一组。旧稿选区和原笔记分别显示。虚线框提示待选的位置，不会写入 PDF。选择“带到新稿”后，笔记和署名也会复制过去。选择“仅留旧稿”或不做选择，这条就不会写入。
- **并排** 适合比较两版的实际文字、重新选择位置或手动定位。**旁注** 可以在原句旁阅读笔记。手机上先显示笔记。切换时保留选择、编辑过的笔记和撤销记录。
- **导出** 生成一份新的 PDF。原文件不变。复杂批注、无文字层、签名和权限限制会影响可写范围。分享副本时请核对笔记、回复和署名。切换文件或关页前可在“导出与进度”里保存进度。恢复时需要同两份文件。
- 常规文件根据已选批注生成并回读真实副本。新稿大于 9 MiB、超过 120 页或已选多于 60 项时，先在原页用方框定位，点“预览写入后的副本”生成完整预览。已选位置显示实线框。框线仅供定位，不会出现在副本里。当前组外的批注可在导出预览中核对。

内置练习是虚构的论文。三种入口分别为 [校样](https://pageferry.100elephants.top/#leaf)、[并排](https://pageferry.100elephants.top/#study) 和 [旁注](https://pageferry.100elephants.top/#margin)。只有这组练习会展示编写好的讲解。个人文件的摘录和改动提示来自实际文件。

## 从源码构建

源码包以仓库的 0.12.5 为基础，包含 R3 和在线版的顺序构建步骤。原版的说明分别保存在 README.md 和 PROOF-READER.md。按项目说明准备 MoonBit、Node、Python 及依赖，在项目根目录运行以下命令。程序不会发布包或提交到远程仓库。

```sh
npm ci --ignore-scripts
python tools/proof_reader.py
python tools/build_proof_site.py
```

生成的 `dist/index.html` 可以在 Chrome 或 Edge 直接打开。页脚的实验页面和源码下载链接在网站上提供。如需核对这一版的输出，可以用 `dist/Trial-R3.html` 重建，生成程序会先核对父版本的校验值。新界面的代码保存在 `tools/proof-sheet.html`、`tools/proof-sheet.css`、`tools/proof-routing.js`、`tools/proof-render.js` 和 `tools/proof-sheet.js`。

## 回归测试

需要 Chrome、Playwright、PyMuPDF 和 pypdfium2。使用尚未创建的输出目录，在项目根目录执行。

```sh
node tests/proof-site.mjs dist/index.html qa/proof01
python tests/verify_site.py qa/proof01 dist/index.html
```

浏览器测试使用合成 PDF。覆盖 320、375、390、1180、1280 和 1440 像素宽度下的不同流程，包括导入、切换版式、旋转页、改选高亮、编辑、重复确认、撤回自动迁移、批量确认、保存与恢复、下载。第二条命令以两种 PDF 引擎核对下载结果。测试文件与个人文件互不接触。

实测对照页保留既有 R2 / R3 匹配实验的统计口径。在线版另用四篇公开论文的八组输入检查自动迁移结果，242 条测试批注中有 85 条自动写入，与原 R3 的已保存结果逐条对照了页码、类型、位置、署名和笔记。这个检查只验证一致性。
