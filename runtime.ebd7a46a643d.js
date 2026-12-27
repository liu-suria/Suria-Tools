'use strict';
document.currentScript.suria = ({MAX_FILE_BYTES,formatBytes,esc,copy,download,panel,textButtons,countLines,zipStore,xText,q,qa,dateInput,setResult}) => {

function cronTool(el) {
  el.innerHTML = `<div class="panel"><label>常用频率</label><select id="freq"><option value="* * * * *">每分钟</option><option value="0 * * * *">每小时</option><option value="0 0 * * *">每天 00:00</option><option value="0 9 * * 1-5">工作日 09:00</option><option value="0 0 * * 0">每周日 00:00</option><option value="0 0 1 * *">每月 1 日</option></select><div id="output" class="output"></div></div>`;
  const r = () => (el.querySelector('#output').textContent = el.querySelector('#freq').value);
  el.querySelector('#freq').onchange = r;
  r();
}
function ageTool(el) {
  el.innerHTML = `<div class="panel"><label>出生日期</label><input id="birth" type="date"><div class="actions"><button id="go" class="primary">计算</button></div><div id="output" class="output"></div></div>`;
  el.querySelector('#go').onclick = () => {
    const b = parseLocalDate(el.querySelector('#birth').value),
      n = new Date();
    if (!b || isNaN(b)) return;
    let age = n.getFullYear() - b.getFullYear();
    if (n < new Date(n.getFullYear(), b.getMonth(), b.getDate())) age--;
    el.querySelector('#output').textContent = `年龄：${age} 岁\n已生活约：${calendarDays(b, n)} 天`;
  };
}
function countdownTool(el) {
  el.innerHTML = `<div class="panel"><label>目标时间</label><input id="target" type="datetime-local"><div class="actions"><button id="go" class="primary">计算</button></div><div id="output" class="output"></div></div>`;
  el.querySelector('#go').onclick = () => {
    const d = new Date(el.querySelector('#target').value) - Date.now(),
      a = Math.abs(d),
      days = Math.floor(a / 86400000),
      h = Math.floor((a % 86400000) / 3600000),
      m = Math.floor((a % 3600000) / 60000);
    el.querySelector('#output').textContent = isNaN(d)
      ? '请选择时间'
      : `${d >= 0 ? '还有' : '已经过去'} ${days} 天 ${h} 小时 ${m} 分钟`;
  };
}
function extraDateAdd(el) {
  el.innerHTML = `<div class="panel"><input id="d" type="date"><input id="n" type="number" value="30"><button id="go" class="primary">计算</button><div id="output" class="output"></div></div>`;
  el.querySelector('#go').onclick = () => {
    const value = el.querySelector('#d').value,
      n = Number(el.querySelector('#n').value);
    const d = parseLocalDate(value);
    if (!d || !Number.isInteger(n))
      return (el.querySelector('#output').textContent = '请输入有效日期和整数天数');
    d.setDate(d.getDate() + n);
    el.querySelector('#output').textContent = Number.isNaN(d.getTime())
      ? '日期无效'
      : dateInput(d);
  };
}
function extraTimezone(el) {
  const z = [
    'Asia/Shanghai',
    'Asia/Tokyo',
    'America/Los_Angeles',
    'America/New_York',
    'Europe/London',
    'Europe/Paris',
    'Australia/Sydney',
    'UTC',
  ];
  el.innerHTML = `<div class="panel"><input id="d" type="datetime-local"><select id="z">${z.map((x) => `<option>${x}</option>`).join('')}</select><button id="go" class="primary">转换</button><div id="output" class="output"></div></div>`;
  el.querySelector('#go').onclick = () => {
    const date = new Date(el.querySelector('#d').value);
    if (Number.isNaN(date.getTime())) return (el.querySelector('#output').textContent = '请选择有效时间');
    el.querySelector('#output').textContent = new Intl.DateTimeFormat('zh-CN', {
      dateStyle: 'full',
      timeStyle: 'long',
      timeZone: el.querySelector('#z').value,
    }).format(date);
  };
}
function extraWeek(el) {
  el.innerHTML = `<div class="panel"><input id="d" type="date"><button id="go" class="primary">计算</button><div id="output" class="output"></div></div>`;
  el.querySelector('#go').onclick = () => {
    const d = parseLocalDate(el.querySelector('#d').value);
    if (!d) return (el.querySelector('#output').textContent = '请选择日期');
    d.setDate(d.getDate() + 3 - ((d.getDay() + 6) % 7));
    const w =
      1 +
      Math.round(
        ((d - new Date(d.getFullYear(), 0, 4)) / 86400000 -
          3 +
          ((new Date(d.getFullYear(), 0, 4).getDay() + 6) % 7)) /
          7,
      );
    el.querySelector('#output').textContent = `ISO 第 ${w} 周`;
  };
}
function timestampWorkbench(root) {
  root.innerHTML = `<div class="quality-stack"><section class="quality-now"><span>当前毫秒时间戳</span><b id="currentTs">${Date.now()}</b><button id="refreshTs" class="secondary">刷新</button></section><div class="form-grid"><section class="panel"><label>时间戳（秒或毫秒）<input id="ts" inputmode="numeric" value="${Date.now()}"></label><div class="actions"><button id="toDate" class="primary">转换为日期</button><button id="fillNow" class="secondary">使用当前时间</button></div></section><section class="panel"><label>日期与时间<input id="dt" type="datetime-local"></label><div class="actions"><button id="toTs" class="primary">转换为时间戳</button></div></section></div><section class="panel"><div id="output" class="output"></div></section></div>`;
  const localValue = (date) =>
    new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  q(root, '#dt').value = localValue(new Date());
  const refresh = () => (q(root, '#currentTs').textContent = Date.now());
  q(root, '#refreshTs').onclick = refresh;
  q(root, '#fillNow').onclick = () => {
    q(root, '#ts').value = Date.now();
    refresh();
  };
  q(root, '#toDate').onclick = () => {
    let value = Number(q(root, '#ts').value.trim());
    if (!Number.isFinite(value)) return (q(root, '#output').textContent = '请输入有效数字');
    if (String(Math.trunc(Math.abs(value))).length <= 10) value *= 1000;
    const date = new Date(value);
    q(root, '#output').textContent = Number.isNaN(date.getTime())
      ? '时间戳无效'
      : `本地时间：${date.toLocaleString()}\nISO 时间：${date.toISOString()}\n秒级时间戳：${Math.floor(value / 1000)}\n毫秒时间戳：${value}`;
  };
  q(root, '#toTs').onclick = () => {
    const date = new Date(q(root, '#dt').value);
    q(root, '#output').textContent = Number.isNaN(date.getTime())
      ? '请选择有效日期'
      : `本地时间：${date.toLocaleString()}\n秒级时间戳：${Math.floor(date.getTime() / 1000)}\n毫秒时间戳：${date.getTime()}`;
  };
}

function dateWorkbench(root, workdayOnly = false) {
  root.innerHTML = `<div class="quality-stack"><section class="panel"><div class="quality-inline"><label>开始日期<input id="start" type="date"></label><label>结束日期<input id="end" type="date"></label></div><div class="actions"><button id="go" class="primary">${workdayOnly ? '计算工作日' : '计算日期差'}</button><button id="swap" class="secondary">交换日期</button></div></section><section class="panel"><div id="output" class="output"></div></section></div>`;
  const today = new Date(),
    later = new Date(today);
  later.setDate(today.getDate() + 30);
  q(root, '#start').value = dateInput(today);
  q(root, '#end').value = dateInput(later);
  q(root, '#swap').onclick = () => {
    const a = q(root, '#start').value;
    q(root, '#start').value = q(root, '#end').value;
    q(root, '#end').value = a;
  };
  q(root, '#go').onclick = () => {
    const start = parseLocalDate(q(root, '#start').value),
      end = parseLocalDate(q(root, '#end').value);
    if (!start || !end) return (q(root, '#output').textContent = '请选择完整日期');
    const direction = end >= start ? 1 : -1,
      min = direction === 1 ? start : end,
      max = direction === 1 ? end : start,
      total = calendarDays(min, max),
      inclusive = total + 1,
      workdays = countWorkdays(min, max),
      weekends = inclusive - workdays;
    q(root, '#output').textContent = workdayOnly
      ? `工作日（含首尾）：${workdays} 天\n周末：${weekends} 天\n自然日（含首尾）：${inclusive} 天`
      : `相差：${direction * total} 天\n约 ${(total / 7).toFixed(2)} 周\n含首尾共 ${inclusive} 个自然日\n其中工作日 ${workdays} 天，周末 ${weekends} 天`;
  };
}

function parseLocalDate(value) {
  if (!/^\d{4,}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(0);
  date.setHours(0, 0, 0, 0);
  date.setFullYear(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day ? date : null;
}
function calendarDays(start, end) {
  // setUTCFullYear keeps years 0–99 literal and avoids historical sub-minute offsets.
  const midnight = (date) => new Date(0).setUTCFullYear(date.getFullYear(), date.getMonth(), date.getDate());
  return (midnight(end) - midnight(start)) / 86400000;
}
function countWorkdays(start, end) {
  if (start > end) [start, end] = [end, start];
  const days = calendarDays(start, end) + 1;
  let count = 5 * Math.floor(days / 7);
  for (let i = 0; i < days % 7; i++) {
    const weekday = (start.getDay() + i) % 7;
    if (weekday !== 0 && weekday !== 6) count++;
  }
  return count;
}
const dateCalcTool = (root) => dateWorkbench(root, false);
const workdayTool = (root) => dateWorkbench(root, true);

return {
"timestamp":{...{"id":"timestamp","name":"时间戳转换","cat":"时间工具","icon":"◷"},render:timestampWorkbench},
"date-calc":{...{"id":"date-calc","name":"日期计算","cat":"时间工具","icon":"▣"},render:dateCalcTool},
"workday":{...{"id":"workday","name":"工作日计算","cat":"时间工具","icon":"工"},render:workdayTool},
"countdown":{...{"id":"countdown","name":"倒计时","cat":"时间工具","icon":"⌛"},render:countdownTool},
"age":{...{"id":"age","name":"年龄计算","cat":"时间工具","icon":"🎂"},render:ageTool},
"cron":{...{"id":"cron","name":"Cron 生成器","cat":"时间工具","icon":"⏱"},render:cronTool},
"timezone":{...{"id":"timezone","name":"时区转换","cat":"时间工具","icon":"🌐"},render:extraTimezone},
"date-add":{...{"id":"date-add","name":"日期加减","cat":"时间工具","icon":"＋日"},render:extraDateAdd},
"week-number":{...{"id":"week-number","name":"周数计算","cat":"时间工具","icon":"周"},render:extraWeek}
};
};
