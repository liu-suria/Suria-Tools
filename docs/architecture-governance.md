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

## 验证记录

- 远程 FnOS-DX5189，基线构建后 5 个文件 SHA-256 一致。
- 远程 YD-1380，Chromium 基线。首页零 JS/CSS 请求，搜索、主题、收藏、JSON、历史、81 项初始化、390px 首页和 PNG 旋转下载通过。重置后输入法组合期间及普通 Ctrl+Enter 均执行两次，返回首页工具链接剩 0 个。回归断言预期分别为 0、1、81。

## Pending User Decisions

无。暂不改变工具集合、压缩目标容差、中文文案或静态发布方式。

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
