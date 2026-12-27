# 工具维护

在 [tools/registry.js](tools/registry.js) 对应分类内调用一次 `tool(id, cat, icon, name, desc, keys, render, options)`。条目顺序就是展示顺序。可选项 `sample` 和 `dependency` 分别提供示例和本地脚本依赖。渲染器接收当前工具的根节点，控件查询限定在该节点内。模板只接受可信标记，用户输入使用 textContent 或 esc。

相关实现和样式放在 tools/ 对应模块，新增的 .js 和 .css 会自动参与构建。渲染器用模块顶层的具名 function 或 const 声明，行首不缩进。工厂返回的渲染器先赋给 const 再注册。构建按函数引用找到所属文件，按文件拆包。共享函数在 shared.js 中定义，新增公开函数时同步更新 scripts/build.mjs 的 helpers。image-workbench.js、image-editors.js、image-stitch.js 和 qr.js 还可使用 image-io.js。跨工具复用的计算逻辑应下沉，工具之间不相互调用。不要读取首页状态、修改注册表或自行绑定路由。重置和切换会更换根节点，离开时用根节点的 dispose 事件清理持有的资源。异步结果先核对节点仍连接。

运行 `node scripts/build.mjs`。首页、tool-catalog.json、runtime-assets.json 和清单中的全部哈希文件随源码一起提交，部署不需要 Node 或安装依赖。动态导入以仓库根目录的运行包为基准。依赖必须随仓库发布，参见 [本地依赖](docs/runtime-dependencies.md)。

## 回归

在仓库根目录用 Node 24 执行。只读检查无需安装依赖。后两项的测试依赖不参与站点构建，已有 Chromium 时可用 CHROMIUM 环境变量指定可执行文件并跳过浏览器安装。

```sh
node scripts/build.mjs --check
node --test tests/contracts.test.mjs tests/perf-contracts.test.mjs tests/health.test.mjs
npm install --no-save --no-package-lock --no-audit --no-fund acorn@8.15.0 eslint-scope@8.4.0 globals@16.3.0 acorn-walk@8.3.4 playwright-core@1.61.1
node tests/boundaries.mjs
node --test tests/guards.test.mjs
./node_modules/.bin/playwright-core install chromium
node tests/browser.mjs
node tests/chunks.mjs
```

构建会清理根目录中已过期且内容哈希匹配的旧工具包。校验模式不写文件。浏览器脚本在回环地址临时提供仓库静态文件，关闭后自动释放端口。
