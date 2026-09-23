# 工具维护

现有工具注册方式不变，`tools-extra.js` 中可使用 `X(id, category, icon, name, description, keywords, render)` 添加工具。

修改后运行：

```sh
node scripts/build.mjs
node --check home.js
```

构建时执行工具注册源码生成目录，不执行工具页面或业务处理。新注册模块需要加进 `scripts/build.mjs` 的 `js` 列表；有意触碰页面的模块应排除出构建时的注册执行列表。

`index.html`、`tool-catalog.json`、`runtime-assets.json`、`runtime.<hash>.js` 和 `tools.<hash>.css` 是生成文件。不要直接编辑，也不要单独修改旧脚本后漏掉构建。部署上传整个仓库静态内容，不需要服务端运行 Node。

工具运行时在首次点击时加载，随后调用 `window.startSuriaTools()`；工具页面增强监听 `suria:ready`。不要依赖已经发生的 `DOMContentLoaded` 来初始化按需脚本。

发布前应检查首页不请求工具包、搜索/收藏/主题、URL 直达/前进后退、移动端布局、工具初始化，以及至少一个文本处理与一个图片处理流程。新工具依赖应保持本地且按需加载。
