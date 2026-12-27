# Suria Tools 性能审计

## 复现

在仓库根目录用 Node 24，按 [工具维护](../TOOL_DEVELOPMENT.md) 安装测试依赖和 Chromium。保留同一浏览器和进程参数。首次运行前将固定提交导出到空目录，勿将副本随站点发布。

```sh
mkdir .perf-base && git archive a2257c9b1b06e3eaceefcadca3cc588c684cb8e8 | tar -xf - -C .perf-base
node scripts/perf.mjs --baseline --focus
node scripts/perf.mjs
```

第一条 Node 命令只跑基线热点。第二条在同一个 Chromium 进程中串行轮换原版、原版副本和当前工作区，每组 5 次，每次新建浏览器上下文。两个原版入口指向同一只读输入，使用不同 URL。计时包含以下范围。

- 回环 HTTP，文本 gzip，Chromium CDP 设为 125000 B/s、300 ms 延迟。冷首页测 FCP。等首屏后直接点击 JSON，测到工具栏插入 DOM，统计已传输的 JS 和 CSS 响应体字节。无悬停预热。随后解除限速，重新直达 JSON。拦截并拒绝站外请求。
- 81 个工具，30 个收藏，20 条最近记录。按输入顺序过滤中英文关键词和清空共 45 次。搜索和文本计时截至处理函数完成 DOM 写入，不包含后续绘制。JSON 为 5 万条嵌套记录，Diff 为 6 万行单点变化，字数、Token、Base64 编码和两种正则共用 6 万行中英文数字混排。正则分别用默认数字表达式与 `\S`。Markdown 为 2 千组标题、强调和链接。二维码输入 500 个 ASCII 字符。
- Chromium 画布生成 2048×1536 固定条纹和色块。测从文件选择至裁剪、双图拼接、九宫格、JPEG 和 PNG 工作台默认压缩结果就绪。另测 PNG 目标 100 KiB，启动后立即重置至旧任务退出。ZIP 为 Node VM 执行真实 zipStore，9 份各 1 MiB 确定性字节，计时包括 Blob 构造。
- 逐轮对比文本与二维码、裁剪、九宫格、工作台编码结果和 ZIP 的摘要。控制组用来估计漂移。中位数差须大于原版与控制组中位数之差，且候选最慢一轮快于两个原版的最快一轮，才记为明确耗时收益。传输量直接按字节比较。
