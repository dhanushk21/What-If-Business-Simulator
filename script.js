'use strict';

/* ── STATE ── */
let scenarioA = null, scenarioB = null;
const DEFAULT_INPUTS = {
  price:0, costPerUnit:0, discount:0, customers:0, churn:0,
  marketing:0, visitors:0, conversion:0, fixedCosts:0, growth:0
};
window.currentResults = {};
window.currentInputs  = {};

const FIELDS = [
  { key:'price',       slider:'priceSlider',       input:'priceInput',       row:'row-price' },
  { key:'costPerUnit', slider:'costPerUnitSlider',  input:'costPerUnitInput', row:'row-costPerUnit' },
  { key:'discount',    slider:'discountSlider',     input:'discountInput',    row:'row-discount' },
  { key:'customers',   slider:'customersSlider',    input:'customersInput',   row:'row-customers' },
  { key:'churn',       slider:'churnSlider',        input:'churnInput',       row:'row-churn' },
  { key:'marketing',   slider:'marketingSlider',    input:'marketingInput',   row:'row-marketing' },
  { key:'visitors',    slider:'visitorsSlider',     input:'visitorsInput',    row:'row-visitors' },
  { key:'conversion',  slider:'conversionSlider',   input:'conversionInput',  row:'row-conversion' },
  { key:'fixedCosts',  slider:'fixedCostsSlider',   input:'fixedCostsInput',  row:'row-fixedCosts' },
  { key:'growth',      slider:'growthSlider',       input:'growthInput',      row:'row-growth' },
];

/* ── CALCULATIONS ── */
function calculate(inp) {
  const price = +inp.price || 0,
        cpu = +inp.costPerUnit || 0,
        disc = +inp.discount || 0;

  const custs = +inp.customers || 0,
        churn = +inp.churn || 0;

  const mkt = +inp.marketing || 0,
        vis = +inp.visitors || 0,
        conv = +inp.conversion || 0;

  const fc = +inp.fixedCosts || 0,
        gr = +inp.growth || 0;

  // Pricing
  const ep = price * (1 - disc / 100);

  // Revenue
  const rev = price * custs;
  const revD = ep * custs;

  // Costs
  const totCost = cpu * custs + fc + mkt;

  // Profit
  const profit = revD - totCost;
  const margin = revD > 0 ? (profit / revD) * 100 : 0;

  // Acquisition
  const acq = Math.round(vis * (conv / 100));

  // Contribution Margin & Break-even
  const cm = ep - cpu;
  const be = cm > 0
    ? Math.ceil((fc + mkt) / cm)
    : Infinity;

  // Customer Lifetime
  const life = churn > 0
    ? 1 / (churn / 100)
    : Infinity;

  // Customer Lifetime Value (Lifetime Profit)
  const clv = life === Infinity
    ? Infinity
    : cm * life;

  // Customer Acquisition Cost
  const cac = acq > 0
    ? mkt / acq
    : 0;

  // CLV : CAC Ratio
  const ratio =
    cac > 0 && clv !== Infinity
      ? clv / cac
      : Infinity;

  // 6-Month Projection
  const proj = [];

  for (let m = 1; m <= 6; m++) {
    const g = Math.pow(1 + gr / 100, m);

    const customerFactor = Math.pow(
      (1 + gr / 100) * (1 - churn / 100),
      m
    );

    const c = Math.round(
      custs * customerFactor
    );

    const r = revD * g;

    const p =
      r -
      (cpu * c + fc + mkt);

    proj.push({
      month: `M${m}`,
      revenue: r,
      profit: p,
      customers: c
    });
  }

  return {
    revenue: rev,
    revenueDiscounted: revD,
    totalCost: totCost,
    profit,
    profitMargin: margin,
    customersAcquired: acq,
    breakevenUnits: be,
    clv,
    cac,
    clvCacRatio: ratio,
    growthProjection: proj,

    price,
    costPerUnit: cpu,
    discount: disc,
    customers: custs,
    churn,
    marketing: mkt,
    visitors: vis,
    conversion: conv,
    fixedCosts: fc,
    growth: gr,
    effectivePrice: ep
  };
}

/* ── FORMATTERS ── */
function fmt$(n){if(!isFinite(n))return'∞';if(Math.abs(n)>=1e6)return'$'+(n/1e6).toFixed(2)+'M';if(Math.abs(n)>=1e3)return'$'+(n/1e3).toFixed(1)+'K';return'$'+n.toFixed(0);}
function fmtN(n){if(!isFinite(n))return'∞';if(Math.abs(n)>=1e6)return(n/1e6).toFixed(2)+'M';if(Math.abs(n)>=1e3)return(n/1e3).toFixed(1)+'K';return Math.round(n).toLocaleString();}
function fmtPct(n){return isFinite(n)?n.toFixed(1)+'%':'—';}

/* ── DOM HELPER ── */
function set(id, val) {
  const el = document.getElementById(id);
  if (!el) return;
  if (el.textContent === val) return;
  if (el.classList.contains('kpi-value') || el.classList.contains('db-value')) {
    el.classList.add('updating');
    setTimeout(() => { el.textContent = val; el.classList.remove('updating'); }, 120);
  } else {
    el.textContent = val;
  }
}

/* ── UI UPDATE ── */
function updateUI(r) {
  set('kpiRevenue',    fmt$(r.revenue));
  set('kpiProfit',     fmt$(r.profit));
  set('kpiMargin',     fmtPct(r.profitMargin));
  set('kpiCost',       fmt$(r.totalCost));
  set('kpiBreakeven',  isFinite(r.breakevenUnits) ? fmtN(r.breakevenUnits)+' units' : '∞');
  set('kpiAcquired',   fmtN(r.customersAcquired));
  set('kpiClv',        fmt$(r.clv));
  set('kpiCac',        fmt$(r.cac));
  set('kpiDiscounted', fmt$(r.revenueDiscounted));
  set('kpiRatio',      r.clvCacRatio ? r.clvCacRatio.toFixed(1)+' : 1' : '—');
  const pe = document.getElementById('kpiProfit');
  if (pe) pe.style.color = r.profit >= 0 ? 'var(--blue)' : 'var(--red)';
  set('lastCalc', 'Last updated: ' + new Date().toLocaleTimeString());
}

/* ── SCENARIO TABLE ── */
function renderScenarioTable() {
  if (!scenarioA || !scenarioB) return;
  const block = document.getElementById('scenBlock');
  block.style.display = 'block';
  block.classList.remove('visible');
  void block.offsetWidth;
  block.classList.add('visible');
  const metrics = [
    { label:'Revenue',            a:scenarioA.revenue,           b:scenarioB.revenue,           format:fmt$ },
    { label:'Revenue (Disc.)',     a:scenarioA.revenueDiscounted, b:scenarioB.revenueDiscounted, format:fmt$ },
    { label:'Total Cost',         a:scenarioA.totalCost,         b:scenarioB.totalCost,         format:fmt$ },
    { label:'Profit',             a:scenarioA.profit,            b:scenarioB.profit,            format:fmt$ },
    { label:'Profit Margin',      a:scenarioA.profitMargin,      b:scenarioB.profitMargin,      format:fmtPct },
    { label:'Customers Acquired', a:scenarioA.customersAcquired, b:scenarioB.customersAcquired, format:fmtN },
    { label:'Break-even Units',   a:scenarioA.breakevenUnits,    b:scenarioB.breakevenUnits,    format:fmtN },
    { label:'CLV',                a:scenarioA.clv,               b:scenarioB.clv,               format:fmt$ },
    { label:'CAC',                a:scenarioA.cac,               b:scenarioB.cac,               format:fmt$ },
  ];
  document.getElementById('scenTableBody').innerHTML = metrics.map(m => {
    const d = m.b - m.a;
    const cls = d >= 0 ? 'delta-pos' : 'delta-neg';
    const sign = d >= 0 ? '+' : '';
    const df = m.format === fmtPct
      ? sign + d.toFixed(1) + '%'
      : sign + m.format(d).replace('$-', '-$');
    return `<tr><td class="metric-name">${m.label}</td><td class="val-a">${m.format(m.a)}</td><td class="val-b">${m.format(m.b)}</td><td class="${cls}">${df}</td></tr>`;
  }).join('');
}

/* ── INPUTS ── */
function readInputs() {
  const inp = {};
  FIELDS.forEach(({ key, input }) => {
    inp[key] = parseFloat(document.getElementById(input).value) || 0;
  });
  return inp;
}

function flashRow(rowId) {
  const row = document.getElementById(rowId);
  if (!row) return;
  row.classList.remove('changed');
  void row.offsetWidth;
  row.classList.add('changed');
}

function syncSliderInput(sliderId, inputId, rowId) {
  const s = document.getElementById(sliderId);
  const i = document.getElementById(inputId);
  if (!s || !i) return;
  s.addEventListener('input', () => { i.value = s.value; flashRow(rowId); runAll(); });
  i.addEventListener('input', () => {
    const v = parseFloat(i.value);
    if (!isNaN(v)) s.value = Math.min(Math.max(v, +s.min), +s.max);
    flashRow(rowId);
    runAll();
  });
}

/* ── RUN ALL ── */
function runAll() {
  const inp = readInputs();
  const results = calculate(inp);
  window.currentInputs  = inp;
  window.currentResults = results;
  updateUI(results);
  if (typeof updateAllCharts === 'function') updateAllCharts(results, inp);
}

/* ── SCENARIO STATUS ── */
function updateScenStatus() {
  const el = document.getElementById('scenStatus');
  if (!scenarioA && !scenarioB) { el.textContent = 'No scenarios saved yet'; el.style.color = ''; }
  else if (scenarioA && !scenarioB) { el.textContent = '✓ Scenario A saved — change inputs & save B'; el.style.color = 'var(--green)'; }
  else { el.textContent = '✓ Both saved — comparison ready'; el.style.color = 'var(--blue)'; }
}

/* ── INIT ── */
function init() {
  FIELDS.forEach(({ slider, input, row }) => syncSliderInput(slider, input, row));

  document.getElementById('saveScenA').addEventListener('click', () => {
    scenarioA = { ...window.currentResults }; updateScenStatus(); renderScenarioTable();
  });
  document.getElementById('saveScenB').addEventListener('click', () => {
    scenarioB = { ...window.currentResults }; updateScenStatus(); renderScenarioTable();
  });
  document.getElementById('resetBtn').addEventListener('click', () => {
    const btn = document.getElementById('resetBtn');
    btn.classList.add('spinning');
    setTimeout(() => btn.classList.remove('spinning'), 400);
    FIELDS.forEach(({ key, slider, input }) => {
      const s = document.getElementById(slider);
      const i = document.getElementById(input);
      if (s) s.value = DEFAULT_INPUTS[key];
      if (i) i.value = DEFAULT_INPUTS[key];
    });
    scenarioA = null; scenarioB = null;
    document.getElementById('scenBlock').style.display = 'none';
    updateScenStatus(); runAll();
  });
  document.getElementById('themeToggle').addEventListener('click', () => {
    const html = document.documentElement;
    const light = html.getAttribute('data-theme') === 'light';
    html.setAttribute('data-theme', light ? 'dark' : 'light');
    document.getElementById('themeIcon').textContent = light ? '☀' : '◑';
    if (typeof destroyAll === 'function') {
      setTimeout(() => { destroyAll(); updateAllCharts(window.currentResults, window.currentInputs); }, 80);
    }
  });
  runAll();
}

document.addEventListener('DOMContentLoaded', init);

/* ── 3D TILT ENGINE ── */
(function() {
  const TILT = 14, SCALE = 1.04, LIFT = -10;

  function initTilt(card) {
    let raf = null, cx = 0, cy = 0, tx = 0, ty = 0, hovering = false;
    function lerp(a, b, t) { return a + (b - a) * t; }
    function tick() {
      cx = lerp(cx, tx, 0.1);
      cy = lerp(cy, ty, 0.1);
      if (hovering) {
        card.style.transform = `perspective(900px) rotateX(${cy}deg) rotateY(${cx}deg) scale(${SCALE}) translateY(${LIFT}px)`;
        card.style.boxShadow = 'var(--card-shadow-hover)';
      } else {
        card.style.transform = `perspective(900px) rotateX(${cy*0.08}deg) rotateY(${cx*0.08}deg) scale(1) translateY(0px)`;
      }
      card.style.setProperty('--mx', (50 + cx * 2.5) + '%');
      card.style.setProperty('--my', (50 - cy * 2.5) + '%');
      const still = !hovering && Math.abs(cx) < 0.05 && Math.abs(cy) < 0.05;
      raf = still ? null : requestAnimationFrame(tick);
    }
    card.addEventListener('mouseenter', () => {
      hovering = true;
      card.style.transition = 'box-shadow 0.3s ease, border-color 0.3s ease';
      if (!raf) raf = requestAnimationFrame(tick);
    });
    card.addEventListener('mousemove', e => {
      const r = card.getBoundingClientRect();
      tx =  ((e.clientX - r.left) / r.width  - 0.5) * TILT * 2;
      ty = -((e.clientY - r.top)  / r.height - 0.5) * TILT * 2;
    });
    card.addEventListener('mouseleave', () => {
      hovering = false; tx = 0; ty = 0;
      card.style.transition = 'transform 0.65s cubic-bezier(0.23,1,0.32,1), box-shadow 0.4s ease, border-color 0.35s ease';
      card.style.boxShadow = '';
      if (!raf) raf = requestAnimationFrame(tick);
    });
  }

  window.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('.kpi-card').forEach(initTilt);
  });
})();

/* ── CHARTS ── */
const charts = {};

function getTC() {
  const dark = document.documentElement.getAttribute('data-theme') !== 'light';
  return {
    grid:   dark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.06)',
    text:   dark ? '#8a93b0' : '#4a5270',
    bg:     dark ? '#10131a' : '#ffffff',
    green:'#22d3a5', blue:'#4e8fff', amber:'#f5a623',
    purple:'#a78bfa', red:'#f87171', teal:'#2dd4bf',
    orange:'#fb923c', pink:'#f472b6'
  };
}

function bOpts(tc) {
  return {
    responsive: true, maintainAspectRatio: false,
    animation: { duration: 300, easing: 'easeInOutQuart' },
    plugins: {
      legend: { labels: { color: tc.text, font: { family:"'DM Mono', monospace", size:10 }, boxWidth:10, padding:14 } },
      tooltip: {
        backgroundColor: tc.bg, borderColor: 'rgba(255,255,255,0.1)', borderWidth: 1,
        titleColor: tc.text, bodyColor: tc.text,
        titleFont: { family:"'DM Mono', monospace", size:10 },
        bodyFont:  { family:"'DM Mono', monospace", size:11 },
        padding: 10
      }
    },
    scales: {
      x: { grid:{ color:tc.grid }, ticks:{ color:tc.text, font:{ family:"'DM Mono', monospace", size:10 } }, border:{ color:tc.grid } },
      y: {
        grid: { color: tc.grid },
        ticks: { color: tc.text, font: { family:"'DM Mono', monospace", size:10 },
          callback: v => Math.abs(v)>=1e6 ? '$'+(v/1e6).toFixed(1)+'M' : Math.abs(v)>=1e3 ? '$'+(v/1e3).toFixed(0)+'K' : '$'+v
        },
        border: { color: tc.grid }
      }
    }
  };
}

function h2r(h) {
  const r=parseInt(h.slice(1,3),16), g=parseInt(h.slice(3,5),16), b=parseInt(h.slice(5,7),16);
  return `rgb(${r},${g},${b})`;
}

function gCol(canvas, hex, alpha) {
  const ctx = canvas.getContext('2d'), rgb = h2r(hex);
  const g = ctx.createLinearGradient(0, 0, 0, canvas.offsetHeight || 220);
  g.addColorStop(0, rgb.replace('rgb','rgba').replace(')',`,${alpha})`));
  g.addColorStop(1, rgb.replace('rgb','rgba').replace(')',',0)'));
  return g;
}

function buildRevPriceChart() {
  const cv = document.getElementById('chartRevPrice'); if (!cv) return;
  const tc = getTC(), inp = window.currentInputs;
  const prices = [], revs = [];

  // Always show a meaningful range: use actual price if set, else default to 100
  const basePrice = Math.max(+inp.price || 0, 1);
  const maxPrice  = basePrice * 2;
  const customers = Math.max(+inp.customers || 0, 1);
  const POINTS    = 20;
  const step      = Math.max(1, Math.ceil(maxPrice / POINTS));

  for (let p = 0; p <= maxPrice; p += step) {
    prices.push(p);
    revs.push(p * customers);
  }
  // Always include the exact current price as a data point
  if (prices[prices.length - 1] !== basePrice) {
    prices.push(basePrice);
    revs.push(basePrice * customers);
  }

  // Destroy and rebuild so axis scales always reflect fresh data range
  if (charts.revPrice) { charts.revPrice.destroy(); charts.revPrice = null; }

  const grad = gCol(cv, tc.green, 0.3);
  const opts = bOpts(tc);
  opts.plugins.tooltip.callbacks = {
    title: i => `Price: $${Number(i[0].label).toLocaleString()}`,
    label: ctx => {
      const v = ctx.parsed.y;
      return ` Revenue: ${v >= 1e6 ? '$'+(v/1e6).toFixed(2)+'M' : v >= 1e3 ? '$'+(v/1e3).toFixed(1)+'K' : '$'+Math.round(v)}`;
    }
  };
  opts.scales.x.ticks.callback = v => {
    const val = prices[v];
    return val >= 1000 ? '$'+(val/1000).toFixed(0)+'K' : '$'+val;
  };

  charts.revPrice = new Chart(cv, {
    type: 'line',
    data: {
      labels: prices,
      datasets: [{ label:'Revenue', data:revs, borderColor:tc.green, backgroundColor:grad, borderWidth:2.5, pointRadius:0, pointHoverRadius:5, fill:true, tension:0.4 }]
    },
    options: opts
  });
}

function buildProfitCustChart() {
  const cv = document.getElementById('chartProfitCust'); if (!cv) return;
  const tc = getTC(), inp = window.currentInputs;
  const ca = [], pa = [];

  const price      = +inp.price      || 0;
  const discount   = +inp.discount   || 0;
  const costPerUnit= +inp.costPerUnit || 0;
  const fixedCosts = +inp.fixedCosts || 0;
  const marketing  = +inp.marketing  || 0;
  const baseCusts  = Math.max(+inp.customers || 0, 1);
  const ep         = price * (1 - discount / 100);

  const maxC  = Math.max(baseCusts * 2, 1000);
  const POINTS = 20;
  const step   = Math.max(1, Math.ceil(maxC / POINTS));

  for (let c = 0; c <= maxC; c += step) {
    ca.push(c);
    pa.push(ep * c - (costPerUnit * c + fixedCosts + marketing));
  }

  // Destroy and rebuild so zero-crossing and axis range always update correctly
  if (charts.profCust) { charts.profCust.destroy(); charts.profCust = null; }

  const grad = gCol(cv, tc.blue, 0.25);
  const opts = bOpts(tc);
  opts.plugins.tooltip.callbacks = {
    title: i => `Customers: ${Number(i[0].label).toLocaleString()}`,
    label: ctx => {
      const v = ctx.parsed.y;
      const sign = v < 0 ? '-' : '';
      const abs  = Math.abs(v);
      return ` Profit: ${sign}${abs >= 1e6 ? '$'+(abs/1e6).toFixed(2)+'M' : abs >= 1e3 ? '$'+(abs/1e3).toFixed(1)+'K' : '$'+Math.round(abs)}`;
    }
  };
  // Show zero line clearly
  opts.scales.y.grid = { color: tc.grid };
  opts.scales.y.border = { color: tc.grid };
  opts.plugins.annotation = undefined;

  charts.profCust = new Chart(cv, {
    type: 'line',
    data: {
      labels: ca,
      datasets: [{ label:'Profit', data:pa, borderColor:tc.blue, backgroundColor:grad, borderWidth:2.5, pointRadius:0, pointHoverRadius:5, fill:true, tension:0.4 }]
    },
    options: opts
  });
}

function buildMktCustChart() {
  const cv = document.getElementById('chartMktCust'); if (!cv) return;
  const tc = getTC(), inp = window.currentInputs;
  const ma = [], ca = [];

  const visitors   = Math.max(+inp.visitors   || 0, 0);
  const conversion = Math.max(+inp.conversion || 0, 0);
  const baseMkt    = Math.max(+inp.marketing  || 0, 0);

  // Customers acquired per $ spent: use actual conversion rate from visitors
  // customersAcquired = visitors * (conversion/100), CAC = marketing / customersAcquired
  // So at any spend level M: acquiredAtM = (M / baseMkt) * (visitors * conversion/100)
  // when baseMkt = 0, derive from conversion rate directly
  const convRate = visitors * (conversion / 100); // customers per marketing unit at baseMkt

  const maxM  = Math.max(baseMkt * 3, 20000);
  const POINTS = 20;
  const step   = Math.max(1, Math.ceil(maxM / POINTS));

  for (let m = 0; m <= maxM; m += step) {
    ma.push(m);
    // Linear: spend M → acquire proportional customers based on conversion rate
    let acq = 0;
    if (baseMkt > 0 && convRate > 0) {
      // Scale: at baseMkt we get convRate customers
      acq = (m / baseMkt) * convRate;
    } else if (visitors > 0 && conversion > 0) {
      // No current spend but we know the rate: assume $1 spend = same yield
      const cac = (baseMkt > 0) ? baseMkt / convRate : 50; // fallback CAC $50
      acq = m / cac;
    }
    ca.push(Math.max(0, Math.round(acq)));
  }

  // Destroy and rebuild so bar widths and axis scales always refresh
  if (charts.mktCust) { charts.mktCust.destroy(); charts.mktCust = null; }

  const opts = bOpts(tc);
  opts.scales.y.ticks.callback = v => Math.round(v).toLocaleString();
  opts.scales.y.title = { display:true, text:'Customers Acquired', color:tc.text2, font:{ family:"'DM Mono', monospace", size:9 } };
  opts.scales.x.ticks.callback = v => {
    const val = ma[v];
    return val === undefined ? '' : val >= 1000 ? '$'+(val/1000).toFixed(0)+'K' : '$'+val;
  };
  opts.plugins.tooltip.callbacks = {
    title: i => { const v = +ma[i[0].dataIndex]; return `Spend: ${v >= 1e3 ? '$'+(v/1e3).toFixed(0)+'K' : '$'+v}`; },
    label: ctx => ` Acquired: ${Math.round(ctx.parsed.y).toLocaleString()}`
  };

  charts.mktCust = new Chart(cv, {
    type: 'bar',
    data: {
      labels: ma,
      datasets: [{ label:'Customers Acquired', data:ca, backgroundColor:tc.amber+'99', borderColor:tc.amber, borderWidth:1.5, borderRadius:4 }]
    },
    options: opts
  });
}

function buildGrowthChart() {
  const cv = document.getElementById('chartGrowth'); if (!cv) return;
  const tc = getTC(), proj = (window.currentResults.growthProjection) || [];
  const labels   = proj.map(p=>p.month);
  const revenues = proj.map(p=>p.revenue);
  const profits  = proj.map(p=>p.profit);
  const custs    = proj.map(p=>p.customers);
  if (charts.growth) {
    charts.growth.data.labels = labels;
    charts.growth.data.datasets[0].data = revenues;
    charts.growth.data.datasets[1].data = profits;
    charts.growth.data.datasets[2].data = custs;
    charts.growth.update('none'); return;
  }
  const gr = gCol(cv, tc.green, 0.2), gp = gCol(cv, tc.blue, 0.15);
  charts.growth = new Chart(cv, {
    type: 'line',
    data: { labels, datasets: [
      { label:'Revenue',   data:revenues, borderColor:tc.green, backgroundColor:gr,  borderWidth:2.5, pointRadius:4, pointBackgroundColor:tc.green, fill:true,  tension:0.4, yAxisID:'y' },
      { label:'Profit',    data:profits,  borderColor:tc.blue,  backgroundColor:gp,  borderWidth:2.5, pointRadius:4, pointBackgroundColor:tc.blue,  fill:true,  tension:0.4, yAxisID:'y' },
      { label:'Customers', data:custs,    borderColor:tc.amber, borderWidth:2, borderDash:[5,3], pointRadius:4, pointBackgroundColor:tc.amber, fill:false, tension:0.4, yAxisID:'y2' }
    ]},
    options: {
      responsive: true, maintainAspectRatio: false,
      animation: { duration:400, easing:'easeInOutQuart' },
      interaction: { mode:'index', intersect:false },
      plugins: {
        legend: { labels:{ color:tc.text, font:{ family:"'DM Mono', monospace", size:10 }, boxWidth:10, padding:16 } },
        tooltip: { backgroundColor:tc.bg, borderColor:'rgba(255,255,255,0.1)', borderWidth:1, titleColor:tc.text, bodyColor:tc.text,
          titleFont:{ family:"'DM Mono', monospace", size:10 }, bodyFont:{ family:"'DM Mono', monospace", size:11 }, padding:12 }
      },
      scales: {
        x:  { grid:{ color:tc.grid }, ticks:{ color:tc.text, font:{ family:"'DM Mono', monospace", size:11 } }, border:{ color:tc.grid } },
        y:  { type:'linear', position:'left',  grid:{ color:tc.grid }, ticks:{ color:tc.text, font:{ family:"'DM Mono', monospace", size:10 }, callback:v=>Math.abs(v)>=1e6?'$'+(v/1e6).toFixed(1)+'M':Math.abs(v)>=1e3?'$'+(v/1e3).toFixed(0)+'K':'$'+v }, border:{ color:tc.grid } },
        y2: { type:'linear', position:'right', grid:{ drawOnChartArea:false }, ticks:{ color:tc.amber, font:{ family:"'DM Mono', monospace", size:10 }, callback:v=>Math.round(v).toLocaleString() }, border:{ color:tc.grid } }
      }
    }
  });
}

window.destroyAll = function() {
  Object.keys(charts).forEach(k => {
    if (charts[k]) { charts[k].destroy(); charts[k] = null; }
  });
};

window.updateAllCharts = function() {
  buildRevPriceChart();
  buildProfitCustChart();
  buildMktCustChart();
  buildGrowthChart();
};
