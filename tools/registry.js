// Display order, searchable metadata and renderer live together.
function tool(id, cat, icon, name, desc, keys, render, { sample, dependency } = {}) {
  return Object.freeze({ id, cat, icon, name, desc, keys, render, sample, dependency });
}
const tools = Object.freeze([
  tool(
    'image-workbench',
    '图片工具',
    '🖼',
    '专业图片工作台',
    '调整尺寸、压缩体积并转换图片格式',
    'image photo editor',
    imageWorkbench,
  ),
  tool(
    'image-rotate',
    '图片工具',
    '⟳',
    '图片旋转翻转',
    '上传后点击方向实时预览并下载',
    'image photo editor',
    rotate,
  ),
  tool(
    'image-watermark',
    '图片工具',
    '印',
    '图片加水印',
    '支持单个位置、满屏水印、密度、角度和实时预览',
    'image photo editor',
    watermark,
  ),
  tool('image-crop', '图片工具', '✂', '图片裁剪', '自由选区、固定比例和拖动裁剪', 'image photo editor', crop),
  tool(
    'nine-grid',
    '图片工具',
    '九',
    '九宫格切图',
    '上传即生成九张预览，可单独下载或 ZIP 打包',
    'grid crop',
    grid,
  ),
  tool(
    'icon-size-editor',
    '图片工具',
    'APP',
    '应用图标生成器',
    '生成 favicon、PWA 与 App 常用尺寸图标',
    'icon favicon app pwa resize crop',
    iconSizeEditor,
  ),
  tool(
    'image-info',
    '图片工具',
    'ⓘ',
    '全能图片查看',
    '查看图片基础信息与 EXIF 相机、镜头、时间等元数据',
    'image info',
    imageInfo,
  ),
  tool('svg-png', '图片工具', 'SVG', 'SVG 转 PNG', '将 SVG 文本渲染为 PNG', 'svg png', svgPngTool),
  tool(
    'long-image-stitch',
    '图片工具',
    '▤',
    '拼长图',
    '多张图片自由排序，纵向或横向拼接成长图',
    '拼长图 长图 拼接 图片合并 图片拼图 screenshot stitch image merge',
    stitchTool,
  ),

  tool(
    'qr',
    '文本工具',
    '▦',
    '二维码生成',
    '生成带 Logo、配色和底部文字的高清二维码',
    'qr code 二维码 logo icon 图标 文字 标题 海报',
    qrTool,
    { dependency: { global: 'QRCode', src: 'vendor/qrcode.min.js', label: '二维码生成组件' } },
  ),
  tool('qr-read', '文本工具', '⌗', '二维码识别', '从图片读取二维码内容', '扫码 qr reader', qrReadTool, {
    dependency: { global: 'jsQR', src: 'vendor/jsQR.min.js', label: '二维码识别组件' },
  }),
  tool('markdown', '文本工具', 'M↓', 'Markdown 预览', '实时渲染 Markdown', 'md html', markdownTool, {
    sample: '# Suria Tools\n\n- 本地处理\n- 即开即用\n- 隐私友好',
    dependency: { global: 'marked', src: 'vendor/marked.min.js', label: 'Markdown 组件' },
  }),
  tool('text-stats', '文本工具', '字', '字数统计', '统计字符、字数、行数', 'word count', textStatsTool, {
    sample: 'Suria Tools 是一个轻量、实用、即开即用的在线工具箱。',
  }),
  tool('replace', '文本工具', '⇄', '批量替换', '查找并替换全部匹配文本', 'find replace', replaceTool, {
    sample: 'Suria Tools 工具站，Suria Tools 即开即用。',
  }),
  tool('trim-lines', '文本工具', '⌫', '清理空白', '清理行首行尾空格和多余空行', 'trim whitespace', trimLinesTool, {
    sample: '  第一行  \n\n\n 第二行 ',
  }),
  tool('dedupe', '文本工具', '≡', '文本去重', '按行去重并保留顺序', 'remove duplicate', dedupeTool, {
    sample: '苹果\n香蕉\n苹果\n橙子\n香蕉',
  }),
  tool('sort-lines', '文本工具', '↕', '文本排序', '按行升序、降序排序', 'sort lines', sortLinesTool, {
    sample: '橙子\n苹果\n香蕉',
  }),
  tool('case', '文本工具', 'Aa', '大小写转换', '英文大小写与标题格式', 'uppercase lowercase', caseTool, {
    sample: 'Suria Tools makes daily work easier',
  }),
  tool('line-number', '文本工具', '№', '添加行号', '为每一行添加编号', 'line number', lineNumberTool, {
    sample: '第一项\n第二项\n第三项',
  }),
  tool('prefix-suffix', '文本工具', '±', '前后缀处理', '为每行添加前缀和后缀', 'prefix suffix', prefixSuffixTool, {
    sample: '图片压缩\n图标尺寸\n二维码生成',
  }),
  tool('slug', '文本工具', '/', 'Slug 生成', '标题转换为 URL Slug', 'slug url', slugTool, {
    sample: 'Suria Tools 在线工具箱',
  }),
  tool('reverse', '文本工具', '↶', '文本反转', '反转字符、单词或行', 'reverse text', reverseTool, {
    sample: 'Suria Tools',
  }),
  tool('char-frequency', '文本工具', '频', '字符频率', '统计非空字符出现次数', 'frequency', charFrequencyTool, {
    sample: 'Suria Tools Tools',
  }),

  tool('json', '开发工具', '{}', 'JSON 格式化', '格式化、压缩和校验 JSON', 'beautify minify', jsonWorkbench, {
    sample: '{"name":"Suria Tools","features":["local","fast","private"],"enabled":true}',
  }),
  tool('yaml-json', '开发工具', 'Y', 'YAML / JSON', 'YAML 与 JSON 双向转换', 'yaml json convert', yamlTool, {
    sample: 'name: Suria Tools\nfeatures:\n  - local\n  - fast\nenabled: true',
    dependency: { global: 'jsyaml', src: 'vendor/js-yaml.min.js', label: 'YAML 组件' },
  }),
  tool('regex', '开发工具', '.*', '正则测试', '实时测试正则表达式', 'regexp tester', regexWorkbench, {
    sample: '订单号 A20260804001，金额 399.00 元',
  }),
  tool('jwt', '开发工具', 'JWT', 'JWT 解析', '本地解析 Header 与 Payload', 'token decode', jwtTool, {
    sample: 'eyJhbGciOiJub25lIiwidHlwIjoiSldUIn0.eyJuYW1lIjoiU3VyaWEgVG9vbHMiLCJyb2xlIjoidXNlciJ9.',
  }),
  tool('uuid', '开发工具', '#', 'UUID 生成', '批量生成 UUID v4', 'guid random', uuidTool),
  tool('password', '开发工具', '✦', '随机密码', '生成高强度随机密码', 'password generator', passwordWorkbench),
  tool('hash', '开发工具', '⌁', 'SHA 哈希', '生成 SHA-1、256、512', 'digest hash', hashTool),
  tool('hmac', '开发工具', 'H', 'HMAC 生成', '使用密钥生成 HMAC', 'hmac crypto', hmacTool),
  tool('xml', '开发工具', '<>', 'XML 格式化', '格式化 XML 文本', 'xml format', xmlTool, {
    sample: '<project><name>Suria Tools</name><status>active</status></project>',
  }),
  tool('sql', '开发工具', 'SQL', 'SQL 格式化', '基础 SQL 排版与压缩', 'sql formatter', sqlTool, {
    sample: "SELECT id, name FROM tools WHERE category = '图片工具' ORDER BY name;",
  }),
  tool(
    'curl-fetch',
    '开发工具',
    '↗',
    'Curl 转 Fetch',
    '将常见 Curl 转换为 Fetch',
    'curl javascript',
    curlFetchTool,
    {
      sample:
        'curl -X POST https://api.example.com/tools -H \'Content-Type: application/json\' -d \'{"name":"Suria Tools"}\'',
    },
  ),
  tool('curl-axios', '开发工具', 'Ax', 'Curl 转 Axios', 'Curl 转 Axios 配置', 'curl axios', extraCurl('axios')),
  tool('curl-python', '开发工具', 'Py', 'Curl 转 Python', 'Curl 转 requests', 'curl python', extraCurl('python')),
  tool('env-json', '开发工具', '.env', '.env / JSON', '环境变量和 JSON 双向转换', 'env json', extraEnv, {
    sample: 'APP_NAME=Suria Tools\nAPP_ENV=production\nDEBUG=false',
  }),
  tool('json-path', '开发工具', '$.', 'JSON 路径提取', '按点路径读取 JSON 值', 'json path', extraJsonPath, {
    sample: '{"user":{"profile":{"name":"Suria","role":"admin"}}}',
  }),
  tool(
    'json-sort',
    '开发工具',
    'JS',
    'JSON 键排序',
    '递归排序 JSON 对象键',
    'json sort',
    xText((s) => JSON.stringify(sortJsonKeys(JSON.parse(s)), null, 2)),
    { sample: '{"z":1,"a":{"d":4,"b":2}}' },
  ),
  tool('csv-json', '开发工具', 'CSV', 'CSV / JSON', '简单 CSV 和 JSON 数组互转', 'csv json', extraCsv, {
    sample: 'name,category\n图片压缩,图片工具\nJSON格式化,开发工具',
  }),
  tool('number-base', '开发工具', '进', '进制转换', '二八十十六进制互转', 'radix base', extraBase),
  tool('random-number', '开发工具', '骰', '随机数生成', '生成指定范围随机整数', 'random number', extraRandom),
  tool('http-status', '开发工具', 'HTTP', 'HTTP 状态码', '查询常见 HTTP 状态码', 'status code', extraStatus),
  tool('mime', '开发工具', 'MIME', 'MIME 查询', '查询常见扩展名 MIME', 'mime type', extraMime),
  tool('lorem', '开发工具', '¶', '占位文本', '生成中文或英文占位段落', 'lorem ipsum', extraLorem),
  tool('diff', '开发工具', '≠', '文本 Diff', '逐行比较两段文本', 'compare diff', diffTool, {
    sample: '第一行\n第二行\n第三行',
  }),

  tool(
    'base64-image',
    '编码工具',
    '图64',
    '图片 Base64 互转',
    '图片与 Base64、Data URL 双向转换并支持预览下载',
    'image base64 data url encode decode 图片 互转',
    imageBase64,
  ),
  tool('base64', '编码工具', 'B64', 'Base64 编解码', '文本与 Base64 双向转换', 'encode decode', base64Tool, {
    sample: 'Suria Tools 本地工具箱',
  }),
  tool('url', '编码工具', '%', 'URL 编解码', 'URL 参数编码和解码', 'url encode decode', urlTool, {
    sample: 'https://example.com/search?q=Suria Tools&lang=zh-CN',
  }),
  tool(
    'uri-full',
    '编码工具',
    'URI',
    '完整 URI 编解码',
    '使用 encodeURI 和 decodeURI',
    'uri encode',
    xText((s, i) => (i === 0 ? encodeURI(s) : decodeURI(s)), ['编码', '解码']),
    { sample: 'https://example.com/工具箱/图片压缩?q=本地处理' },
  ),
  tool('unicode', '编码工具', 'U+', 'Unicode 转换', '中文与 Unicode 转义互转', 'unicode escape', unicodeTool, {
    sample: '你好，Suria Tools',
  }),
  tool('html-entity', '编码工具', '&;', 'HTML 实体转换', 'HTML 实体编码和解码', 'html entity', htmlEntityTool, {
    sample: '<strong>Suria Tools</strong>',
  }),
  tool('json-string', '编码工具', 'J"', 'JSON 字符串转义', '字符串转义和反转义', 'json escape', jsonStringTool, {
    sample: '第一行\n第二行\t缩进',
  }),
  tool('hex-text', '编码工具', '0x', 'Hex 文本转换', '文本与十六进制互转', 'hex string', hexTextTool, {
    sample: 'Suria Tools',
  }),
  tool('binary-text', '编码工具', '01', '二进制文本', '文本与二进制互转', 'binary string', binaryTextTool, {
    sample: 'Suria',
  }),

  tool('timestamp', '时间工具', '◷', '时间戳转换', '时间戳与日期时间互转', 'unix timestamp', timestampWorkbench),
  tool('date-calc', '时间工具', '▣', '日期计算', '计算两个日期相差天数', 'days date', (root) =>
    dateWorkbench(root, false),
  ),
  tool('workday', '时间工具', '工', '工作日计算', '统计周一至周五工作日', 'weekday business', (root) =>
    dateWorkbench(root, true),
  ),
  tool('countdown', '时间工具', '⌛', '倒计时', '计算距离目标日期的时间', 'countdown timer', countdownTool),
  tool('age', '时间工具', '🎂', '年龄计算', '计算年龄与已生活天数', 'birthday age', ageTool),
  tool('cron', '时间工具', '⏱', 'Cron 生成器', '生成常用 Cron 表达式', 'schedule cron', cronTool),
  tool('timezone', '时间工具', '🌐', '时区转换', '转换常见时区时间', 'timezone', extraTimezone),
  tool('date-add', '时间工具', '＋日', '日期加减', '日期增加或减少天数', 'date add', extraDateAdd),
  tool('week-number', '时间工具', '周', '周数计算', '计算日期所在 ISO 周', 'week number', extraWeek),

  tool('url-parser', '网络工具', '⛓', 'URL 解析', '拆解 URL 各组成部分', 'url parser', urlParserWorkbench, {
    sample: 'https://example.com:443/tools/image?quality=80#preview',
  }),
  tool('query-builder', '网络工具', '?', '查询参数构建', 'JSON 生成 URL 查询参数', 'query string', extraQuery, {
    sample: '{"q":"Suria Tools","page":1,"category":"图片工具"}',
  }),
  tool('ip-cidr', '网络工具', 'CIDR', 'IPv4 CIDR 计算', '计算网段和广播地址', 'cidr subnet', extraCidr),
  tool('ua', '网络工具', 'UA', 'User-Agent', '查看当前浏览器 User-Agent', 'browser ua', uaTool),

  tool('color', '设计工具', '◉', '颜色转换', 'HEX、RGB、HSL 互转', 'color hex rgb hsl', colorWorkbench),
  tool('gradient', '设计工具', '▰', '渐变生成器', '生成 CSS 线性渐变', 'css gradient', gradientTool),
  tool('contrast', '设计工具', '◐', '颜色对比度', '计算 WCAG 对比度', 'contrast wcag', extraContrast),
  tool('palette', '设计工具', '🎨', '调色板生成', '根据主色生成明暗色阶', 'palette color', extraPalette),
  tool('shadow', '设计工具', '▱', '阴影生成器', '可视化生成 box-shadow', 'css shadow', shadowTool),
  tool('radius', '设计工具', '◜', '圆角生成器', '生成 border-radius', 'css radius', radiusTool),
  tool('css-unit', '设计工具', 'px', 'CSS 单位换算', 'px、rem、em 互转', 'css unit', extraCssUnit),

  tool(
    'prompt-polish',
    'AI 工具',
    '✨',
    'Prompt 结构化',
    '将需求整理成结构化提示词',
    'prompt improve',
    extraPrompt,
    { sample: '帮我设计一个纯前端图片压缩工具，支持批量上传、质量调整和本地下载。' },
  ),
  tool(
    'prompt-compress',
    'AI 工具',
    '压',
    'Prompt 压缩',
    '清理重复空白和客套表达',
    'prompt compress',
    promptCompressTool,
    { sample: '请帮我把下面这段需求整理一下，麻烦你尽量写得清楚一些。' },
  ),
  tool('token-estimate', 'AI 工具', 'T', 'Token 估算', '粗略估算中英文 Token 数', 'token count', extraToken, {
    sample: 'Suria Tools 是一个本地优先的在线工具箱。',
  }),

  tool(
    'vps-value',
    '服务器工具',
    'VPS',
    'VPS 剩余价值',
    '按有效期、续费价格与过户费计算建议转让价',
    'vps 剩余价值 转让价 push 过户费 续费',
    vpsCalculator,
  ),
  tool(
    'carpool-share',
    '服务器工具',
    '拼',
    '拼车合租计算',
    '计算拼车合租建议收费、回本与周期利润',
    '拼车 合租 车位 分摊 收费 利润 netflix vps',
    carpoolCalculator,
  ),
  tool(
    'fare-top-up',
    '服务器工具',
    '补',
    '车费补差',
    '计算档位升级补差、下期抵扣与固定收款金额',
    '车费补差 升级 补差价 下期抵扣 固定收款日 拼车 合租',
    fareTopUpCalculator,
  ),
]);
