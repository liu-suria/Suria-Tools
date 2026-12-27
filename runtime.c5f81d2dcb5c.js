'use strict';
document.currentScript.suria = ({MAX_FILE_BYTES,formatBytes,esc,copy,download,panel,textButtons,countLines,zipStore,xText,q,qa,dateInput,setResult}) => {

const DAY = 86400000;
const today = () => new Date().toISOString().slice(0, 10);
const addDays = (date, days) => {
  const value = new Date(`${date}T00:00:00`);
  value.setDate(value.getDate() + days);
  return value.toISOString().slice(0, 10);
};
const addMonths = (date, months) => {
  const value = new Date(`${date}T00:00:00`),
    day = value.getDate();
  value.setDate(1);
  value.setMonth(value.getMonth() + months);
  value.setDate(Math.min(day, new Date(value.getFullYear(), value.getMonth() + 1, 0).getDate()));
  return value.toISOString().slice(0, 10);
};
const amount = (value, currency) =>
  `${{ CNY: '¥', USD: '$', CAD: 'CA$', EUR: '€', GBP: '£', JPY: '¥' }[currency] || ''}${Number.isFinite(value) ? value.toLocaleString('zh-CN', { maximumFractionDigits: 2, minimumFractionDigits: 2 }) : '0.00'}`;
const daysBetween = (from, to) =>
  Math.max(0, Math.ceil((new Date(`${to}T00:00:00`) - new Date(`${from}T00:00:00`)) / DAY));
const periodOptions = (includeLong = false) =>
  `<option value="30">月付（30 天）</option><option value="90">季付（90 天）</option><option value="180">半年付（180 天）</option><option value="365" selected>年付（365 天）</option>${includeLong ? '<option value="730">两年付（730 天）</option><option value="1095">三年付（1095 天）</option>' : ''}`;
const currencyOptions = () =>
  '<option value="CNY">CNY</option><option value="USD">USD</option><option value="CAD">CAD</option><option value="EUR">EUR</option><option value="GBP">GBP</option><option value="JPY">JPY</option>';

function vpsCalculator(root) {
  const start = today(),
    expiry = addDays(start, 365);
  root.innerHTML = `<div class="value-calculator"><section class="studio-panel"><div class="calculator-section"><h3>续费与有效期</h3><div class="control-grid"><label>续费价格<div class="inline-fields"><input id="renewal" type="number" min="0" step="0.01" value="50"><select id="currency">${currencyOptions()}</select></div></label><label>计费周期<select id="cycle">${periodOptions()}</select></label><label>当前周期开始<input id="start" type="date" value="${start}"></label><label>到期时间<input id="expiry" type="date" value="${expiry}"></label><label>过户费方式<select id="transferMode"><option value="fixed">固定金额</option><option value="percentage">按剩余价值比例</option></select></label><label id="transferLabel">过户费（PUSH）<input id="transfer" type="number" min="0" step="0.01" value="0"></label><label>明盘价格（选填）<input id="listed" type="number" min="0" step="0.01" placeholder="用于计算溢价"></label></div></div><div class="calculator-section"><h3>VPS 配置（选填）</h3><div class="control-grid"><label>商家<input id="provider" placeholder="如 RackNerd、BuyVM"></label><label>型号<input id="plan" placeholder="如 DC2、KVM"></label><label>CPU（核）<input id="cpu" type="number" min="0" step="0.1"></label><label>内存（GB）<input id="memory" type="number" min="0" step="0.1"></label><label>硬盘（GB）<input id="disk" type="number" min="0" step="1"></label><label>流量 / 带宽<input id="network" placeholder="如 1TB / 1Gbps"></label></div></div><div class="calculator-section"><div class="actions"><button id="copy" class="secondary" type="button">复制出售信息</button></div><p class="calc-note">按今天到到期日的剩余天数折算。实际成交价格还受线路、地区、配置和市场供需影响。</p></div></section><section class="studio-panel"><div class="studio-heading"><div><h3>剩余价值</h3><p id="subtitle">填写信息后自动计算</p></div></div><div id="summary" class="calc-summary"></div><div id="detail" class="calc-detail"></div><pre id="preview" class="panel output calc-preview"></pre></section></div>`;
  const q = (s) => root.querySelector(s),
    value = (id) => Math.max(0, Number(q(id).value) || 0),
    currency = () => q('#currency').value;
  const run = () => {
    const cycle = Math.max(1, value('#cycle')),
      renewal = value('#renewal'),
      rawTransfer = value('#transfer'),
      remaining = daysBetween(today(), q('#expiry').value),
      remainingValue = (renewal * remaining) / cycle,
      transferMode = q('#transferMode').value,
      transfer = transferMode === 'percentage' ? (remainingValue * rawTransfer) / 100 : rawTransfer,
      transferText =
        transferMode === 'percentage'
          ? `${rawTransfer.toFixed(2)}%（${amount(transfer, currency())}）`
          : amount(transfer, currency()),
      suggested = remainingValue + transfer,
      listed = q('#listed').value === '' ? null : value('#listed'),
      premium = listed === null ? null : listed - suggested,
      config = [
        q('#provider').value && `商家：${q('#provider').value}`,
        q('#plan').value && `型号：${q('#plan').value}`,
        value('#cpu') && `CPU：${value('#cpu')} 核`,
        value('#memory') && `内存：${value('#memory')} GB`,
        value('#disk') && `硬盘：${value('#disk')} GB`,
        q('#network').value && `流量 / 带宽：${q('#network').value}`,
      ].filter(Boolean),
      text = `【出】${q('#provider').value || 'VPS'}${q('#plan').value ? ` ${q('#plan').value}` : ''}\n\n${config.length ? `机器配置：\n${config.map((item) => `- ${item}`).join('\n')}\n\n` : ''}计费信息：\n- 续费价格：${amount(renewal, currency())} / ${q('#cycle').selectedOptions[0].text}\n- 到期时间：${q('#expiry').value || '未填写'}\n- 剩余天数：${remaining} 天\n- 每日成本：${amount(renewal / cycle, currency())}\n\n价值计算：\n- 剩余价值：${amount(remainingValue, currency())}\n- 过户费：${transferText}\n- 建议售价：${amount(suggested, currency())}${listed === null ? '' : `\n- 当前明盘：${amount(listed, currency())}（较建议价${premium >= 0 ? '高' : '低'} ${amount(Math.abs(premium), currency())}）`}\n\n本计算仅供参考，实际成交价以双方协商为准。`;
    q('#subtitle').textContent = `按 ${today()} 至 ${q('#expiry').value || '未填写到期日'} 计算`;
    q('#summary').innerHTML =
      `<article><span>剩余天数</span><strong>${remaining} 天</strong></article><article><span>每日成本</span><strong>${amount(renewal / cycle, currency())}</strong></article><article class="emphasis"><span>剩余价值</span><strong>${amount(remainingValue, currency())}</strong></article><article class="emphasis"><span>建议售价（含过户费）</span><strong>${amount(suggested, currency())}</strong></article>${listed === null ? '' : `<article class="wide"><span>明盘相对建议价</span><strong class="${premium > 0 ? 'calc-warning' : ''}">${premium >= 0 ? '溢价' : '低于'} ${amount(Math.abs(premium), currency())}</strong></article>`}`;
    q('#detail').innerHTML =
      `<span><b>折算规则：</b>${amount(renewal, currency())} × ${remaining} / ${cycle} 天</span><span><b>过户费：</b>${transferMode === 'percentage' ? `剩余价值 × ${rawTransfer.toFixed(2)}%` : '固定金额'} = ${amount(transfer, currency())}</span>`;
    q('#preview').textContent = text;
    return text;
  };
  const syncTransferLabel = () => {
    const proportional = q('#transferMode').value === 'percentage';
    q('#transferLabel').firstChild.textContent = proportional ? '过户费比例（%）' : '过户费（PUSH）';
    q('#transfer').step = proportional ? '0.1' : '0.01';
    q('#transfer').placeholder = proportional ? '如 5' : '如 35';
  };
  root.querySelectorAll('input,select').forEach((input) => input.addEventListener('input', run));
  q('#transferMode').onchange = () => {
    syncTransferLabel();
    run();
  };
  q('#copy').onclick = () => copy(run());
  syncTransferLabel();
  run();
}

function carpoolCalculator(root) {
  root.innerHTML = `<div class="value-calculator"><section class="studio-panel"><div class="calculator-section"><h3>拼车成本</h3><div class="control-grid"><label>平台 / 服务名称<input id="service" placeholder="如 Netflix、RackNerd DC2"></label><label>总包价格<div class="inline-fields"><input id="total" type="number" min="0" step="0.01" value="100"><select id="currency">${currencyOptions()}</select></div></label><label>总包周期<select id="packageCycle">${periodOptions(true)}</select></label><label>总车位数<input id="seats" type="number" min="1" max="1000" value="5"></label><label>乘客付费周期<select id="passengerCycle">${periodOptions()}</select></label><label>平台 / 收款手续费（%）<input id="fee" type="number" min="0" max="99" step="0.1" value="5"></label></div><div class="check-row"><label><input id="ownerUses" type="checkbox" checked> 车主自用</label><label><input id="ownerFree" type="checkbox" checked> 车主免单</label></div></div><div class="calculator-section"><h3>招募信息（选填）</h3><div class="control-grid"><label>资源配额<input id="quota" placeholder="如 2TB 流量 / 1Gbps"></label><label>备注<input id="note" placeholder="如 长期稳定，按月续费"></label></div><div class="actions"><button id="copy" class="secondary" type="button">复制招募文案</button></div><p class="calc-note">建议售价按成本分摊后加上手续费反推；利润为一个总包周期内预计收款减去总包成本。</p></div></section><section class="studio-panel"><div class="studio-heading"><div><h3>拼车 / 合租结果</h3><p id="subtitle">填写信息后自动计算</p></div></div><div id="summary" class="calc-summary"></div><div id="detail" class="calc-detail"></div><pre id="preview" class="panel output calc-preview"></pre></section></div>`;
  const q = (s) => root.querySelector(s),
    number = (id) => Math.max(0, Number(q(id).value) || 0),
    currency = () => q('#currency').value;
  const run = () => {
    const total = number('#total'),
      packageDays = Math.max(1, number('#packageCycle')),
      passengerDays = Math.max(1, number('#passengerCycle')),
      seats = Math.max(1, Math.floor(number('#seats'))),
      ownerUses = q('#ownerUses').checked,
      ownerFree = q('#ownerFree').checked,
      fee = Math.min(0.99, number('#fee') / 100),
      payingSeats = Math.max(1, seats - (ownerUses && ownerFree ? 1 : 0)),
      basePerPassenger = ((total / packageDays) * passengerDays) / payingSeats,
      sellPrice = basePerPassenger / (1 - fee),
      cycles = packageDays / passengerDays,
      revenue = sellPrice * payingSeats * cycles,
      profit = revenue - total,
      annualProfit = (profit * 365) / packageDays,
      available = seats - (ownerUses ? 1 : 0),
      service = q('#service').value || '服务',
      text = `【车找人】${service} | [缺 ${available} 人] | ${q('#passengerCycle').selectedOptions[0].text} ${amount(sellPrice, currency())}\n\n费用详情：\n- 上车价：${amount(sellPrice, currency())} / ${q('#passengerCycle').selectedOptions[0].text}\n- 成本分摊：${amount(basePerPassenger, currency())} / 人\n- 手续费：${(fee * 100).toFixed(1)}%\n- 车位：${seats} 人车，余 ${available} 位${ownerUses ? '（车主自用）' : ''}\n${q('#quota').value ? `- 资源配额：${q('#quota').value}\n` : ''}\n说明：\n${ownerFree ? '✅ 车主免单，乘客分摊总成本\n' : ''}${q('#note').value ? `✅ ${q('#note').value}` : '✅ 按期收款，使用规则请上车前确认'}\n\n本计算仅供参考，实际收费与退款规则请双方确认。`;
    q('#subtitle').textContent = `实际付费人数 ${payingSeats} 人 · 一个总包周期约收 ${cycles.toFixed(2)} 次`;
    q('#summary').innerHTML =
      `<article class="emphasis"><span>建议售价 / 人 / 周期</span><strong>${amount(sellPrice, currency())}</strong></article><article><span>每人分摊成本</span><strong>${amount(basePerPassenger, currency())}</strong></article><article><span>首期垫付资金</span><strong>${amount(total, currency())}</strong></article><article class="${profit < 0 ? '' : 'emphasis'}"><span>每总包周期利润</span><strong class="${profit < 0 ? 'calc-warning' : ''}">${profit >= 0 ? '+' : ''}${amount(profit, currency())}</strong></article><article class="wide"><span>预计年化利润</span><strong class="${annualProfit < 0 ? 'calc-warning' : ''}">${annualProfit >= 0 ? '+' : ''}${amount(annualProfit, currency())}</strong></article>`;
    q('#detail').innerHTML =
      `<span><b>实际付费人数：</b>${payingSeats} 人${ownerUses && ownerFree ? '（已扣除车主免单席位）' : ''}</span><span><b>定价规则：</b>${amount(basePerPassenger, currency())} ÷ (1 - ${(fee * 100).toFixed(1)}%) = ${amount(sellPrice, currency())}</span>${profit < 0 ? '<span class="calc-warning">当前周期与手续费设置下预计亏损，请调整价格或车位数。</span>' : ''}`;
    q('#preview').textContent = text;
    return text;
  };
  root.querySelectorAll('input,select').forEach((input) => input.addEventListener('input', run));
  q('#copy').onclick = () => copy(run());
  run();
}

function fareTopUpCalculator(root) {
  const periodStart = today(),
    nextBilling = addMonths(periodStart, 1);
  root.innerHTML = `<div class="value-calculator"><section class="studio-panel"><div class="calculator-section"><h3>档位与账期</h3><div class="control-grid"><label>租客名称（选填）<input id="tenant" placeholder="如 小明"></label><label>币种<select id="currency">${currencyOptions()}</select></label><label>原档位 / 本期价格<input id="oldPrice" type="number" min="0" step="0.01" value="138"></label><label>升级后档位 / 本期价格<input id="newPrice" type="number" min="0" step="0.01" value="275"></label><label>下期标准应收<input id="nextPrice" type="number" min="0" step="0.01" value="275"></label><label>本期开始日<input id="periodStart" type="date" value="${periodStart}"></label><label>下次固定收款日<input id="nextBilling" type="date" value="${nextBilling}"></label><label>升级生效日<input id="upgradeDate" type="date" value="${periodStart}"></label><label>已收升级款<input id="received" type="number" min="0" step="0.01" placeholder="未收可留空"></label></div></div><div class="calculator-section"><div class="actions"><button id="copy" class="secondary" type="button">复制结算通知</button></div><p class="calc-note">本期补差按本期档位价的实际天数计算；下次收款按“下期标准应收”扣除抵扣。升级生效日计入新档位，下次收款日不计入本期剩余天数。</p></div></section><section class="studio-panel"><div class="studio-heading"><div><h3>补差与下期应收</h3><p id="subtitle">填写账期后自动计算</p></div></div><div id="summary" class="calc-summary"></div><div id="detail" class="calc-detail"></div><pre id="preview" class="panel output calc-preview"></pre></section></div>`;
  const q = (s) => root.querySelector(s),
    number = (id) => Math.max(0, Number(q(id).value) || 0),
    currency = () => q('#currency').value;
  const run = () => {
    const oldPrice = number('#oldPrice'),
      newPrice = number('#newPrice'),
      nextPrice = number('#nextPrice'),
      start = q('#periodStart').value,
      next = q('#nextBilling').value,
      upgrade = q('#upgradeDate').value,
      periodDays = daysBetween(start, next),
      remainingDays = daysBetween(upgrade, next),
      difference = Math.max(0, newPrice - oldPrice),
      topUp = periodDays ? (difference * remainingDays) / periodDays : 0,
      hasReceived = q('#received').value !== '',
      received = hasReceived ? number('#received') : 0,
      balance = received - topUp,
      nextCharge = Math.max(0, nextPrice - balance),
      carry = Math.max(0, balance - nextPrice),
      tenant = q('#tenant').value.trim(),
      invalid = !start || !next || !upgrade || periodDays <= 0 || upgrade < start || upgrade >= next,
      settlement = invalid
        ? '请确认账期：升级生效日必须在本期开始日与下次收款日之间。'
        : hasReceived
          ? balance >= 0
            ? `已收款 ${amount(received, currency())}，本期应补 ${amount(topUp, currency())}，多收 ${amount(balance, currency())} 将抵扣下期。`
            : `已收款 ${amount(received, currency())}，本期仍差 ${amount(Math.abs(balance), currency())}。`
          : `本期升级应补 ${amount(topUp, currency())}。`,
      notice = `${tenant ? `${tenant}，` : ''}你的档位已从 ${amount(oldPrice, currency())} 升级至 ${amount(newPrice, currency())}。\n\n本期账期：${start} 至 ${next}（共 ${periodDays} 天）\n升级生效：${upgrade}，剩余 ${remainingDays} 天\n本期档位差：${amount(difference, currency())}\n本期应补：${amount(topUp, currency())}${hasReceived ? `\n已收升级款：${amount(received, currency())}${balance >= 0 ? `\n下期抵扣：${amount(balance, currency())}\n下期标准应收：${amount(nextPrice, currency())}\n下次 ${next} 应收：${amount(nextCharge, currency())}${carry ? `\n结转余额：${amount(carry, currency())}` : ''}` : `\n本期仍需补：${amount(Math.abs(balance), currency())}\n下期标准应收：${amount(nextPrice, currency())}`}` : ''}\n\n以上按本期实际天数折算。`;
    q('#subtitle').textContent = invalid
      ? '账期日期需要调整'
      : `本期 ${periodDays} 天 · 升级后剩余 ${remainingDays} 天`;
    q('#summary').innerHTML = invalid
      ? `<article class="wide"><span>无法计算</span><strong class="calc-warning">请检查账期与升级日期</strong></article>`
      : `<article><span>本期应补</span><strong>${amount(topUp, currency())}</strong></article><article><span>下次收款日</span><strong>${next}</strong></article><article class="emphasis"><span>${hasReceived ? '下期抵扣' : '升级时应收'}</span><strong>${hasReceived ? amount(Math.max(0, balance), currency()) : amount(topUp, currency())}</strong></article><article class="emphasis"><span>下次应收</span><strong>${amount(nextCharge, currency())}</strong></article>${carry ? `<article class="wide"><span>下期扣完后的结转余额</span><strong>${amount(carry, currency())}</strong></article>` : ''}`;
    q('#detail').innerHTML = invalid
      ? `<span class="calc-warning">${settlement}</span>`
      : `<span><b>补差规则：</b>(${amount(newPrice, currency())} - ${amount(oldPrice, currency())}) × ${remainingDays} / ${periodDays} 天 = ${amount(topUp, currency())}</span><span><b>下期结算：</b>${amount(nextPrice, currency())} - 下期抵扣 = ${amount(nextCharge, currency())}</span><span><b>结算结果：</b>${settlement}</span>`;
    q('#preview').textContent = invalid ? settlement : notice;
    return invalid ? settlement : notice;
  };
  root.querySelectorAll('input,select').forEach((input) => input.addEventListener('input', run));
  q('#copy').onclick = () => copy(run());
  run();
}

return {
"vps-value":{...{"id":"vps-value","name":"VPS 剩余价值","cat":"服务器工具","icon":"VPS"},render:vpsCalculator},
"carpool-share":{...{"id":"carpool-share","name":"拼车合租计算","cat":"服务器工具","icon":"拼"},render:carpoolCalculator},
"fare-top-up":{...{"id":"fare-top-up","name":"车费补差","cat":"服务器工具","icon":"补"},render:fareTopUpCalculator}
};
};
