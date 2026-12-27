# 架构治理

## 入口和边界

基线 fd89a3e。纯静态站，无 package.json、框架、服务端、Service Worker、独立 Worker、自动测试或 CI。原验收记录见 REFACTOR_AUDIT.md。构建只依赖 Node 内置模块。托管直接发布根目录，首页重新验证，按需 JS/CSS 文件名含内容哈希，WASM 需正确 MIME 和 HTTP。首页可用 file: 浏览。禁止把输入发出浏览器，外链只供用户主动跳转。

## 基线职责与优先级

| 优先级 | 基线归属和重复 | 变更目标与验收 |
| --- | --- | --- |
| P0 | home.js 在首次加载后注销监听，final.js 重建首页，home-fix、navigation-fix、recent-section、category-order 和 tool-experience 又改写导航和卡片 | 静态链接始终有效。一个控制器管理搜索、路由、主题、收藏、最近、安装和快捷键 |
| P0 | 重置、切换复用同一个 DOM 根，快捷键叠加，依赖延迟返回会覆盖新页面，失败 Promise 永久缓存 | 每次挂载有独立生命周期。重试、历史导航和中文输入法测试 |
| P0 | final.js、tools-extra.js 注册，增强层覆盖、删除和插队，构建靠模拟 DOM 挑选脚本 | 单一有序注册表，校验唯一 ID、元数据与渲染器。保留原有 81 项、9 分类及顺序 |
| P1 | 三份图片加载、编码、格式化，多份内联样式和未引用样式，旧工作台与图像实现仍打包 | 共享浏览器 I/O 和编码器，保留不同压缩策略。验证本地 WASM 与导出尺寸 |
| P1 | 构建和手工验收脱节，静态清单可过期 | 无写入构建校验、依赖边界、浏览器回归和 CI |

## 当前架构与所有权

首页只包含模板、基础样式和 home.js。首次点击或直达时加载共享脚本、对应功能模块与样式。工具链接在悬停或聚焦时可预热前两项。每个脚本通过自己的 document.currentScript 交付模块，加载先后顺序不影响路由。构建在无 DOM 的 Node VM 内执行完整注册表，投影六个可发布字段。这样保留传统静态站和根目录相对路径，避免再维护一套构建专用注册顺序。

| 所有者 | 数据和生命周期 |
| --- | --- |
| home.js | URL 和历史、搜索、分类、主题、收藏、最近使用、安装。保留 favorites、recent、usage、theme，最近存 20 条、菜单显示 10 条、首页 8 条。旧 workspaces 仅在用户重置时清除 |
| tools/registry.js | 81 个条目按展示顺序声明。名称、分类、图标、说明、关键词、示例、依赖和渲染器同处。tool-catalog.json 是输出，已删除旧的内部补丁标记 |
| tools/mount.js | 按需加载本地脚本，失败后可重试。每次重置或换页更换根节点，延迟返回先检查连接状态。统一示例、快捷键、文件信息、错误卡和结果观察 |
| tools/shared.js、image-io.js | 文本操作、转义、复制、下载、ZIP、文件上限与单位。图片解码、画布、拖放、编码器在 image-io。处理结果留在内存，页面离开时释放预览资源 |
| 工具模块 | text、qr、developer、network、time、design、calculators 按用途组织。图片工作台、拼接、编辑和 Base64 各自管理输入输出。工作台 ±200 KB 和拼接 8% 限制在 10–200 KB 的规则各自保留 |
| 样式 | base.css 定义明暗主题变量，navigation.css 持有顶栏高度。首页样式内联，工具样式独立打包。移除运行时样式注入和无入口的工作台规则 |
| 构建与检查 | scripts/build.mjs 生成首页、目录、清单、共享脚本、分模块脚本和样式包。只读校验逐字节比较。CI 在 push 和 PR 运行，只有读取权限 |

工具代码依赖方向为挂载层 → 注册表 → 各工具 → 图片 I/O → 共享函数。允许直接使用更底层的共享能力。tests/boundaries.mjs 用词法作用域核对跨文件引用，禁止工具互调、反向引用、重复声明、未知全局、直接网络与持久化调用。动态导入限图片 I/O 下的本地 vendor。此检查覆盖显式引用，不能替代实际请求拦截。Markdown 使用惰性模板，只保留明确的链接和内嵌图片，外部图片不自动加载。

## 剩余范围

P0 与 P1 的本轮目标已落实。后续新增格式或手势时优先补充对应输入及下载样本。浏览器回归覆盖全部入口和代表性操作，未穷举所有算法、设备、真实中文键盘和平台安装提示。未改 vendor 兼容入口、缓存策略、九种分类或现有链接。未新增框架、后端、埋点、运行时安装步骤或离线缓存承诺。

## 验证记录

- 远程 FnOS-DX5189，基线构建后 5 个文件 SHA-256 一致。
- 远程 YD-1380，Chromium 基线。首页零 JS/CSS 请求，搜索、主题、收藏、JSON、历史、81 项初始化、390px 首页和 PNG 旋转下载通过。重置后输入法组合期间及普通 Ctrl+Enter 均执行两次，返回首页工具链接剩 0 个。回归断言预期分别为 0、1、81。

基线命令

```sh
t3-remote-test --light 'hostname && node -v && sha256sum index.html runtime-assets.json tool-catalog.json runtime.*.js tools.*.css > /tmp/suria-baseline.sha && node scripts/build.mjs && sha256sum -c /tmp/suria-baseline.sha'
t3-remote-test --medium --browser 'hostname && npm install --no-save --no-package-lock --no-audit --no-fund playwright-core@1.61.1 && CHROMIUM=$(find "$HOME/.cache/ms-playwright" -name chrome-headless-shell -type f | sort -V | tail -1) node tests/browser.mjs'
```

首批在远程 t3-gcp-tw-8c 通过。去掉内部 __uxPatched 后元数据一致，重置后快捷键 0/1，保留 81 链接，其他基线通过。远程只同步输入，本机 dev-ubuntu 运行 `node scripts/build.mjs` 写入随 Git 发布的文件，两个文件名与远端一致。

```sh
t3-remote-test --medium --browser 'hostname && cp tool-catalog.json /tmp/suria-old.json && node scripts/build.mjs && node -e '\''const normalize=p=>require(p).map(({__uxPatched,...t})=>t);require("node:assert/strict").deepEqual(normalize("./tool-catalog.json"),normalize("/tmp/suria-old.json"))'\'' && hostname && npm install --no-save --no-package-lock --no-audit --no-fund playwright-core@1.61.1 && CHROMIUM=$(find "$HOME/.cache/ms-playwright" -name chrome-headless-shell -type f | sort -V | tail -1) node tests/browser.mjs'
```

第二批。远程 YD-1380 构建、目录对照与依赖检查通过。Ubuntu-YD7989 浏览器通过 81 个工具、PNG 旋转、九宫格 ZIP 和 JPEG WASM 下载。末尾新增的 Markdown 隐私探针拦截到一次自动外部图片请求，单独修复。dev-ubuntu 用 `node scripts/build.mjs` 落盘，产物名和两台远程相同。

```sh
t3-remote-test --light 'hostname && cp tool-catalog.json /tmp/suria-old.json && node scripts/build.mjs && node -e '\''const normalize=p=>require(p).map(({__uxPatched,...t})=>t);require("node:assert/strict").deepEqual(normalize("./tool-catalog.json"),normalize("/tmp/suria-old.json"))'\'' && npm install --no-save --no-package-lock --no-audit --no-fund acorn@8.15.0 eslint-scope@8.4.0 globals@16.3.0 && node tests/boundaries.mjs'
t3-remote-test --medium --browser 'hostname && node scripts/build.mjs && hostname && npm install --no-save --no-package-lock --no-audit --no-fund playwright-core@1.61.1 && CHROMIUM=$(find "$HOME/.cache/ms-playwright" -name chrome-headless-shell -type f | sort -V | tail -1) node tests/browser.mjs'
```

第三批。Ubuntu-YD7989 复测 Markdown 内嵌图片、外链、运行包与 YAML 失败重试、延迟依赖、裁剪和异常文件通过。拼接测试最初误等图片而超时，改为点击实际下载按钮并检查文件头。单测和声明检查通过。下一轮九宫格按钮一次超过 7 秒，未确认原因。YD-1380 定向跑图片流程通过，包括 32×48 拼接下载。完整验收保留输出断言，九宫格等待上限为 15 秒，并记录失败页面状态。

```sh
# Ubuntu-YD7989
t3-remote-test --medium --browser 'hostname && node scripts/build.mjs && hostname && npm install --no-save --no-package-lock --no-audit --no-fund playwright-core@1.61.1 && CHROMIUM=$(find "$HOME/.cache/ms-playwright" -name chrome-headless-shell -type f | sort -V | tail -1) node tests/browser.mjs'
t3-remote-test --light 'hostname && node scripts/build.mjs && node --test tests/contracts.test.mjs && npm install --no-save --no-package-lock --no-audit --no-fund acorn@8.15.0 eslint-scope@8.4.0 globals@16.3.0 && node tests/boundaries.mjs'
t3-remote-test --medium --browser 'hostname && node scripts/build.mjs && node scripts/build.mjs --check && npm install --no-save --no-package-lock --no-audit --no-fund acorn@8.15.0 eslint-scope@8.4.0 globals@16.3.0 acorn-walk@8.3.4 playwright-core@1.61.1 && node tests/boundaries.mjs && CHROMIUM=$(find "$HOME/.cache/ms-playwright" -name chrome-headless-shell -type f | sort -V | tail -1) node tests/browser.mjs'
# YD-1380
t3-remote-test --medium --browser 'hostname && npm install --no-save --no-package-lock --no-audit --no-fund playwright-core@1.61.1 && export CHROMIUM=$(find "$HOME/.cache/ms-playwright" -name chrome-headless-shell -type f | sort -V | tail -1) && sed -e '\''/^  await page.goto(origin);/,/^  await page.setViewportSize/{ /^  await page.setViewportSize/!d; }'\'' -e '\''/^  await page.goto(origin + .*json.*);/,/^  await open(.image-crop.)/{ /^  await open(.image-crop.)/!d; }'\'' tests/browser.mjs | node --input-type=module'
```

首轮治理整包在远程 Ubuntu-YD7989 通过。构建与两份哈希资源一致，15 个工具脚本 151 个顶层声明通过分层检查，6 项测试通过。负例在临时目录中验证过期文件、重复 ID、跨工具依赖和联网调用确实被拒绝。Chromium 在 1366×850 与 390×844 下运行，81 项逐个打开，检查初始无 JS/CSS 请求、收藏提示、历史、IME、JSON、YAML、Markdown、加载恢复、PNG/JPEG WASM、ZIP、裁剪和拼接。拦截器未报告站外请求。本机 dev-ubuntu 使用 `node scripts/build.mjs` 落盘并用 Git 对照目录，产物为 runtime.829bbc68d9b7.js、tools.7a85f4d5fb2e.css。远端只同步工作区输入，不回传生成文件。

```sh
t3-remote-test --heavy --browser 'hostname && node scripts/build.mjs --check && npm install --no-save --no-package-lock --no-audit --no-fund acorn@8.15.0 eslint-scope@8.4.0 globals@16.3.0 acorn-walk@8.3.4 playwright-core@1.61.1 && node tests/boundaries.mjs && node --test tests/*.test.mjs && CHROMIUM=$(find "$HOME/.cache/ms-playwright" -name chrome-headless-shell -type f | sort -V | tail -1) node tests/browser.mjs'
```

## 独立终审第一轮修复

在 0f74742 上，远程 Ubuntu-YD7989 的 Chromium 先复现两类问题。测试延后一次真实编码或文件读取的返回，换图后旧裁剪仍能下载，信息表回到 A.png，清空后又出现一个图标。Markdown 点击页内链接、后退和前进都把草稿重置为示例，并额外计入 3 次使用。

- 选图时递增序号，解码和 EXIF 读取完成后再次确认选择有效。裁剪在编码前固定文件名和格式，过期结果不写入下载状态。图标生成在最后一次编码完成后统一发布，换图、清空和重新生成都会使旧任务失效。
- 历史导航只在解析出的工具 ID 变化时重新挂载。浏览器自行处理同页锚点，保留输入和使用计数。

远程 t3-gcp-tw-8c 构建、只读校验、15 个脚本的依赖检查、6 项测试和 Chromium 全套回归通过。81 个工具均成功打开。切换到 60×40 的 B.png 后，旧裁剪没有重现，新下载 B-crop.png 的文件头为 48×32。信息表保留 B.png，清空后图标为 0 项，重新生成可下载 B-32x32.png。锚点三次导航均保留草稿且未增加使用次数。本机 dev-ubuntu 用相同命令生成 Git 所需文件，运行包 runtime.e49e08fe0cdf.js 和样式 tools.7a85f4d5fb2e.css 与远端一致，目录未变。

```sh
# Ubuntu-YD7989，修复前，预期失败
t3-remote-test --medium --browser 'hostname && npm install --no-save --no-package-lock --no-audit --no-fund playwright-core@1.61.1 && CHROMIUM=$(find "$HOME/.cache/ms-playwright" -name chrome-headless-shell -type f | sort -V | tail -1) node tests/browser.mjs'
# t3-gcp-tw-8c，修复后
t3-remote-test --medium --browser 'hostname && node scripts/build.mjs && node scripts/build.mjs --check && npm install --no-save --no-package-lock --no-audit --no-fund acorn@8.15.0 eslint-scope@8.4.0 globals@16.3.0 acorn-walk@8.3.4 playwright-core@1.61.1 && node tests/boundaries.mjs && node --test tests/*.test.mjs && CHROMIUM=$(find "$HOME/.cache/ms-playwright" -name chrome-headless-shell -type f | sort -V | tail -1) node tests/browser.mjs'
# dev-ubuntu，写入工作树
hostname && node scripts/build.mjs && git diff --exit-code -- tool-catalog.json
```

## Pending User Decisions

无。尚未合并、推送或部署。线上缓存头及 GitHub 托管的工作流未在本轮执行。
