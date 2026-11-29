// Hearth Ledger — the whole app in one file.
//
// Six views reached by hash links (#/, #/plan, #/transactions, #/goals, #/trends,
// #/guide). Every figure comes from the household state, which starts as the demo
// data in data.js and is then kept in this browser's localStorage — edit anything
// and it stays edited; nothing leaves the device. Charts are plain inline SVG
// drawn from the same numbers, so there is nothing to fetch and nothing that can
// break offline.

import { HOUSEHOLD, MONTHS, DEFAULT_INCOME, CATEGORIES, TRANSACTIONS, GOALS, RULE_503020 } from './data.js';

const STORE_KEY = 'hearth-ledger-v1';
const root = document.getElementById('app');

// ---------- state ----------

function freshState() {
  const plan = {};
  for (const c of CATEGORIES) plan[c.id] = c.plan;
  return {
    income: DEFAULT_INCOME,
    plan,
    transactions: TRANSACTIONS.map((t) => ({ ...t })),
    goals: GOALS.map((g) => ({ ...g })),
    month: HOUSEHOLD.month,
    // Dollars of this month's leftover already moved into goals, so the
    // "add leftover" button on a goal can only spend the pool once.
    extraSaved: 0,
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return freshState();
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.plan || !Array.isArray(parsed.transactions) || !Array.isArray(parsed.goals)) return freshState();
    if (typeof parsed.extraSaved !== 'number') parsed.extraSaved = 0;
    if (typeof parsed.income !== 'number') parsed.income = DEFAULT_INCOME;
    return parsed;
  } catch {
    return freshState();
  }
}

let state = loadState();
function save() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch { /* private mode: edits last until the tab closes */ }
}

// ---------- formatting and lookup helpers ----------

const usd = (n) => '$' + Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const usd0 = (n) => '$' + Math.round(Number(n || 0)).toLocaleString('en-US');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const catById = (id) => CATEGORIES.find((c) => c.id === id) || { id, name: id, kind: 'wants', color: '#999999', plan: 0 };
const monthLabel = (id) => (MONTHS.find((m) => m.id === id) || { label: id }).label;
const monthAbbr = (id) => monthLabel(id).split(' ')[0].slice(0, 3);
const txFor = (month) => state.transactions.filter((t) => t.month === month);
const prevMonthId = (id) => {
  const i = MONTHS.findIndex((m) => m.id === id);
  return i > 0 ? MONTHS[i - 1].id : null;
};
const daysInMonth = (id) => {
  const [y, m] = id.split('-').map(Number);
  return new Date(y, m, 0).getDate();
};

// ---------- arithmetic: everything the views show ----------

function spendByCat(month) {
  const out = {};
  for (const c of CATEGORIES) out[c.id] = 0;
  for (const t of txFor(month)) {
    if (t.category === 'savings') continue;
    out[t.category] = (out[t.category] || 0) + t.amount;
  }
  return out;
}
const spendTotal = (month) => Object.values(spendByCat(month)).reduce((a, b) => a + b, 0);
const savedTotal = (month) => txFor(month).filter((t) => t.category === 'savings').reduce((a, t) => a + t.amount, 0);
const planTotal = () => Object.values(state.plan).reduce((a, b) => a + Number(b || 0), 0);
const spendPlanTotal = () => CATEGORIES.filter((c) => c.id !== 'savings').reduce((a, c) => a + Number(state.plan[c.id] || 0), 0);
const leftover = (month) => state.income - spendTotal(month) - savedTotal(month) - (state.extraSaved || 0);

function kindShare(month, kind) {
  const spent = spendByCat(month);
  let part = 0;
  for (const c of CATEGORIES) if (c.kind === kind) part += spent[c.id] || 0;
  if (kind === 'savings') part = savedTotal(month);
  const whole = spendTotal(month) + savedTotal(month);
  return whole > 0 ? (part / whole) * 100 : 0;
}

function monthSummary(month) {
  const spent = spendTotal(month);
  const saved = savedTotal(month);
  return { spent, saved, left: state.income - spent - saved, rate: state.income > 0 ? (saved / state.income) * 100 : 0 };
}

// ---------- budget health: one score, four honest reasons ----------

function healthScore(month) {
  const { rate } = monthSummary(month);
  const spent = spendByCat(month);
  const spendCats = CATEGORIES.filter((c) => c.id !== 'savings');
  const onPlan = spendCats.filter((c) => (spent[c.id] || 0) <= Number(state.plan[c.id] || 0)).length;
  const emergency = state.goals.find((g) => g.id === 'emergency');
  const fundCover = emergency ? Math.min(emergency.saved / emergency.target, 1) : 0;
  const prev = prevMonthId(month);
  const trend = prev === null ? 15 : (() => {
    const rise = (spendTotal(month) - spendTotal(prev)) / Math.max(spendTotal(prev), 1);
    if (rise <= 0) return 15;
    if (rise <= 0.05) return 10;
    if (rise <= 0.15) return 5;
    return 0;
  })();
  const parts = [
    { label: 'Savings rate', points: Math.min(rate / 20, 1) * 40, max: 40, note: `${rate.toFixed(0)}% of pay saved (20% is the aim)` },
    { label: 'Categories on plan', points: (onPlan / spendCats.length) * 25, max: 25, note: `${onPlan} of ${spendCats.length} categories inside their plan` },
    { label: 'Emergency fund', points: fundCover * 20, max: 20, note: `${Math.round(fundCover * 100)}% of the ${usd0(emergency ? emergency.target : 0)} target` },
    { label: 'Spending trend', points: trend, max: 15, note: prev === null ? 'No earlier month to compare' : (trend === 15 ? 'Spending fell or held flat vs last month' : `Spending rose ${(((spendTotal(month) - spendTotal(prev)) / spendTotal(prev)) * 100).toFixed(0)}% vs last month`) },
  ];
  const score = Math.round(parts.reduce((a, p) => a + p.points, 0));
  const grade = score >= 85 ? 'A' : score >= 70 ? 'B' : score >= 55 ? 'C' : score >= 40 ? 'D' : 'E';
  const verdict = grade === 'A' ? 'A steady month — the plan is doing its job.'
    : grade === 'B' ? 'Mostly on track — one thing is pulling the score down.'
    : grade === 'C' ? 'Holding together, but the plan needs a look this week.'
    : grade === 'D' ? 'The month is slipping — pick one category and trim it.'
    : 'Time to sit down with the plan before the month runs away.';
  return { score, grade, verdict, parts };
}

// ---------- pace: how the month is going, day by day ----------

function monthPace(month) {
  const days = daysInMonth(month);
  const lastDay = txFor(month).reduce((a, t) => Math.max(a, t.day), 0);
  const daysLeft = Math.max(days - lastDay, 0);
  const remaining = Math.max(spendPlanTotal() - spendTotal(month), 0);
  return {
    days, lastDay, daysLeft, remaining,
    perDay: daysLeft > 0 ? remaining / daysLeft : remaining,
    done: daysLeft === 0,
  };
}

// ---------- trends: three months side by side ----------

function catTrend(id) {
  const values = MONTHS.map((m) => spendByCat(m.id)[id] || 0);
  const avg = values.reduce((a, b) => a + b, 0) / values.length;
  const change = values[1] > 0 ? ((values[2] - values[1]) / values[1]) * 100 : (values[2] > 0 ? 100 : 0);
  return { values, avg, change };
}

function biggestMovers() {
  const rows = CATEGORIES.filter((c) => c.id !== 'savings').map((c) => {
    const t = catTrend(c.id);
    return { name: c.name, change: t.change, delta: t.values[2] - t.values[1] };
  }).sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
  return rows.slice(0, 3);
}

// ---------- what-if: trimming one category ----------

function whatIf(catId, trim) {
  const cat = catById(catId);
  const monthly = Math.max(0, trim);
  const yearly = monthly * 12;
  const perMonth = Number(state.plan.savings || 0);
  const effects = state.goals.filter((g) => g.saved < g.target).map((g) => {
    const remaining = g.target - g.saved;
    const now = perMonth > 0 ? Math.ceil(remaining / perMonth) : null;
    const faster = perMonth + monthly > 0 ? Math.ceil(remaining / (perMonth + monthly)) : null;
    return { name: g.name, now, faster, sooner: now !== null && faster !== null ? now - faster : 0 };
  });
  return { cat, monthly, yearly, effects };
}

// ---------- charts (inline SVG, drawn from the numbers) ----------

function donutChart(month) {
  const spent = spendByCat(month);
  const total = spendTotal(month);
  const items = CATEGORIES.filter((c) => c.id !== 'savings' && (spent[c.id] || 0) > 0)
    .sort((a, b) => spent[b.id] - spent[a.id]);
  if (total <= 0) return '<p class="muted">No spending recorded this month yet.</p>';
  const R = 70, C = 2 * Math.PI * R;
  let offset = 0;
  const arcs = items.map((c) => {
    const frac = spent[c.id] / total;
    const len = Math.max(frac * C - 2, 0.5);
    const s = `<circle r="${R}" cx="100" cy="100" fill="none" stroke="${c.color}" stroke-width="34" stroke-dasharray="${len.toFixed(1)} ${(C - len).toFixed(1)}" stroke-dashoffset="${(-offset).toFixed(1)}" />`;
    offset += frac * C;
    return s;
  }).join('');
  const legend = items.map((c) => {
    const pct = Math.round((spent[c.id] / total) * 100);
    return `<li><span class="dot" style="background:${c.color}"></span>${esc(c.name)} <b>${usd0(spent[c.id])}</b> <span class="muted">${pct}%</span></li>`;
  }).join('');
  return `<div class="donut-wrap">
    <svg viewBox="0 0 200 200" class="donut" role="img" aria-label="Spending by category">
      <circle r="${R}" cx="100" cy="100" fill="none" stroke="#eee7d8" stroke-width="34" />
      <g transform="rotate(-90 100 100)">${arcs}</g>
      <text x="100" y="96" text-anchor="middle" class="donut-total">${usd0(total)}</text>
      <text x="100" y="116" text-anchor="middle" class="donut-label">spent</text>
    </svg>
    <ul class="legend">${legend}</ul>
  </div>`;
}

function planBars(month) {
  const spent = spendByCat(month);
  const rows = CATEGORIES.filter((c) => c.id !== 'savings').map((c) => {
    const planned = Number(state.plan[c.id] || 0);
    const actual = spent[c.id] || 0;
    const pct = planned > 0 ? Math.min((actual / planned) * 100, 100) : 0;
    const over = actual > planned;
    return `<tr>
      <td><span class="dot" style="background:${c.color}"></span>${esc(c.name)}</td>
      <td class="num">${usd0(planned)}</td>
      <td class="num ${over ? 'over' : ''}">${usd0(actual)}</td>
      <td class="bar-cell"><div class="bar"><span style="width:${pct.toFixed(0)}%;background:${over ? '#c0392b' : c.color}"></span></div></td>
      <td class="num ${over ? 'over' : ''}">${over ? '+' + usd0(actual - planned) + ' over' : usd0(planned - actual) + ' left'}</td>
    </tr>`;
  }).join('');
  return `<table class="plan-table">
    <thead><tr><th>Category</th><th class="num">Planned</th><th class="num">Spent</th><th>Progress</th><th class="num">Status</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>`;
}

function healthRing(score) {
  const R = 54, C = 2 * Math.PI * R;
  const filled = (score / 100) * C;
  const color = score >= 85 ? '#2e6b4f' : score >= 70 ? '#57a773' : score >= 55 ? '#b7791f' : '#c0392b';
  return `<svg viewBox="0 0 130 130" class="ring" role="img" aria-label="Budget health score ${score} out of 100">
    <circle r="${R}" cx="65" cy="65" fill="none" stroke="#eee7d8" stroke-width="12" />
    <circle r="${R}" cx="65" cy="65" fill="none" stroke="${color}" stroke-width="12" stroke-linecap="round"
      stroke-dasharray="${filled.toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 65 65)" />
    <text x="65" y="62" text-anchor="middle" class="ring-score">${score}</text>
    <text x="65" y="80" text-anchor="middle" class="ring-label">out of 100</text>
  </svg>`;
}

function monthBars() {
  // Grouped bars: spent vs saved for each of the three months, with the
  // take-home pay as a dashed line across the top.
  const W = 560, H = 260, BASE = 220, TOP = 20;
  const top = Math.max(state.income, ...MONTHS.map((m) => spendTotal(m.id) + savedTotal(m.id)));
  const y = (v) => BASE - ((v / top) * (BASE - TOP));
  const groupW = W / MONTHS.length;
  const barW = 42;
  let shapes = '';
  MONTHS.forEach((m, i) => {
    const cx = groupW * i + groupW / 2;
    const spent = spendTotal(m.id), saved = savedTotal(m.id);
    shapes += `<rect x="${(cx - barW - 6).toFixed(0)}" y="${y(spent).toFixed(0)}" width="${barW}" height="${(BASE - y(spent)).toFixed(0)}" rx="4" fill="#2e6b4f"><title>${monthLabel(m.id)} spent ${usd0(spent)}</title></rect>`;
    shapes += `<rect x="${(cx + 6).toFixed(0)}" y="${y(saved).toFixed(0)}" width="${barW}" height="${(BASE - y(saved)).toFixed(0)}" rx="4" fill="#57a773"><title>${monthLabel(m.id)} saved ${usd0(saved)}</title></rect>`;
    shapes += `<text x="${cx.toFixed(0)}" y="${(BASE + 20).toFixed(0)}" text-anchor="middle" class="chart-label">${monthAbbr(m.id)}</text>`;
    shapes += `<text x="${(cx - barW / 2 - 6).toFixed(0)}" y="${(y(spent) - 6).toFixed(0)}" text-anchor="middle" class="chart-value">${usd0(spent)}</text>`;
    shapes += `<text x="${(cx + barW / 2 + 6).toFixed(0)}" y="${(y(saved) - 6).toFixed(0)}" text-anchor="middle" class="chart-value">${usd0(saved)}</text>`;
  });
  return `<svg viewBox="0 0 ${W} ${H}" class="bars-chart" role="img" aria-label="Spent and saved by month">
    <line x1="0" y1="${BASE}" x2="${W}" y2="${BASE}" stroke="#e8dfcd" stroke-width="1" />
    <line x1="0" y1="${y(state.income).toFixed(0)}" x2="${W}" y2="${y(state.income).toFixed(0)}" stroke="#b7791f" stroke-width="1.5" stroke-dasharray="6 5" />
    <text x="${W - 4}" y="${(y(state.income) - 6).toFixed(0)}" text-anchor="end" class="chart-note">take-home pay ${usd0(state.income)}</text>
    ${shapes}
  </svg>
  <p class="legend-line"><span class="dot" style="background:#2e6b4f"></span>Spent &nbsp; <span class="dot" style="background:#57a773"></span>Saved</p>`;
}

function spendLine() {
  // One line: monthly spending against the dashed spending plan.
  const W = 560, H = 200, BASE = 165, TOP = 25;
  const ceiling = Math.max(spendPlanTotal(), ...MONTHS.map((m) => spendTotal(m.id))) * 1.05;
  const x = (i) => 50 + (i * (W - 100)) / (MONTHS.length - 1);
  const y = (v) => BASE - ((v / ceiling) * (BASE - TOP));
  const pts = MONTHS.map((m, i) => `${x(i).toFixed(0)},${y(spendTotal(m.id)).toFixed(0)}`).join(' ');
  const dots = MONTHS.map((m, i) => `<circle cx="${x(i).toFixed(0)}" cy="${y(spendTotal(m.id)).toFixed(0)}" r="5" fill="#2e6b4f" /><text x="${x(i).toFixed(0)}" y="${(y(spendTotal(m.id)) - 12).toFixed(0)}" text-anchor="middle" class="chart-value">${usd0(spendTotal(m.id))}</text><text x="${x(i).toFixed(0)}" y="${(BASE + 20).toFixed(0)}" text-anchor="middle" class="chart-label">${monthAbbr(m.id)}</text>`).join('');
  return `<svg viewBox="0 0 ${W} ${H}" class="bars-chart" role="img" aria-label="Monthly spending against the spending plan">
    <line x1="0" y1="${BASE}" x2="${W}" y2="${BASE}" stroke="#e8dfcd" stroke-width="1" />
    <line x1="0" y1="${y(spendPlanTotal()).toFixed(0)}" x2="${W}" y2="${y(spendPlanTotal()).toFixed(0)}" stroke="#b7791f" stroke-width="1.5" stroke-dasharray="6 5" />
    <text x="4" y="${(y(spendPlanTotal()) - 6).toFixed(0)}" text-anchor="start" class="chart-note">spending plan ${usd0(spendPlanTotal())}</text>
    <polyline points="${pts}" fill="none" stroke="#2e6b4f" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" />
    ${dots}
  </svg>`;
}

// ---------- insights: plain sentences computed from the numbers ----------

function insightLines(month) {
  const { saved, rate } = monthSummary(month);
  const spent = spendByCat(month);
  const lines = [];
  lines.push(`You put aside ${usd0(saved)} this month — a ${rate.toFixed(0)}% savings rate on ${usd0(state.income)} of take-home pay.`);
  const over = CATEGORIES.filter((c) => c.id !== 'savings' && (spent[c.id] || 0) > Number(state.plan[c.id] || 0));
  if (over.length) {
    lines.push('Over plan: ' + over.map((c) => `${c.name} by ${usd0(spent[c.id] - Number(state.plan[c.id]))}`).join(', ') + '. A small trim here covers it — no drama.');
  } else {
    lines.push('Every category is inside its plan this month. That is the whole trick, and it worked.');
  }
  const biggest = CATEGORIES.filter((c) => c.id !== 'savings').sort((a, b) => (spent[b.id] || 0) - (spent[a.id] || 0))[0];
  if (biggest) lines.push(`Biggest cost is ${biggest.name} at ${usd0(spent[biggest.id])} — mostly fixed, so the lever is everywhere else.`);
  const prev = prevMonthId(month);
  if (prev) {
    const diff = spendTotal(month) - spendTotal(prev);
    lines.push(diff <= 0
      ? `Spending is ${usd0(-diff)} lower than ${monthLabel(prev)} — the plan is biting.`
      : `Spending is ${usd0(diff)} higher than ${monthLabel(prev)} — worth a glance at the Trends page.`);
  }
  const needs = kindShare(month, 'needs'), wants = kindShare(month, 'wants'), sav = kindShare(month, 'savings');
  lines.push(`Against the 50 / 30 / 20 rule you are at ${needs.toFixed(0)}% needs, ${wants.toFixed(0)}% wants and ${sav.toFixed(0)}% savings.`);
  return lines;
}

function deltaLine(now, before, invert) {
  // A small "vs last month" note. invert = true when a rise is good (savings).
  if (before === null) return '<span class="muted">first month on record</span>';
  const diff = now - before;
  if (Math.abs(diff) < 0.5) return '<span class="muted">same as last month</span>';
  const good = invert ? diff > 0 : diff < 0;
  const arrow = diff > 0 ? '▲' : '▼';
  return `<span class="${good ? 'good' : 'bad'}">${arrow} ${usd0(Math.abs(diff))} vs last month</span>`;
}

// ---------- views ----------

function monthPicker() {
  return `<label class="month-picker">Month
    <select id="month-select">${MONTHS.map((m) => `<option value="${m.id}" ${m.id === state.month ? 'selected' : ''}>${m.label}</option>`).join('')}</select>
  </label>`;
}

function viewDashboard() {
  const month = state.month;
  const { spent, saved, left, rate } = monthSummary(month);
  const prev = prevMonthId(month);
  const prevSpent = prev ? spendTotal(prev) : null;
  const prevSaved = prev ? savedTotal(prev) : null;
  const prevLeft = prev ? state.income - spendTotal(prev) - savedTotal(prev) : null;
  const health = healthScore(month);
  const pace = monthPace(month);
  const recent = [...txFor(month)].sort((a, b) => b.day - a.day).slice(0, 6);
  const goalsHtml = state.goals.map((g) => {
    const pct = Math.min((g.saved / g.target) * 100, 100);
    return `<li><span>${esc(g.name)}</span><div class="mini-bar"><span style="width:${pct.toFixed(0)}%"></span></div><b>${Math.round(pct)}%</b></li>`;
  }).join('');
  return `
  <section class="hero">
    <div>
      <p class="eyebrow">${esc(HOUSEHOLD.name)} · ${esc(HOUSEHOLD.members)}</p>
      <h1>${monthAbbr(month)}, in one glance.</h1>
      <p class="lede">What came in, what went out, and what is left — for ${monthLabel(month).toLowerCase()}. Change the month to look back; edit anything and it sticks.</p>
    </div>
    ${monthPicker()}
  </section>
  <section class="stats">
    <div class="stat"><span>Take-home pay</span><strong>${usd0(state.income)}</strong><small>after tax</small></div>
    <div class="stat"><span>Spent</span><strong>${usd0(spent)}</strong><small>${deltaLine(spent, prevSpent, false)}</small></div>
    <div class="stat ${left < 0 ? 'bad' : ''}"><span>Left to spend</span><strong>${usd0(left)}</strong><small>${left < 0 ? 'over the month’s income' : deltaLine(left, prevLeft, true)}</small></div>
    <div class="stat good"><span>Saved</span><strong>${usd0(saved)}</strong><small>${rate.toFixed(0)}% of pay · ${deltaLine(saved, prevSaved, true)}</small></div>
  </section>
  <section class="grid-2">
    <div class="card health-card">
      <h2>Budget health — grade ${health.grade}</h2>
      <div class="health-wrap">
        ${healthRing(health.score)}
        <div>
          <p class="health-verdict">${esc(health.verdict)}</p>
          <ul class="health-parts">${health.parts.map((p) => `<li><span>${esc(p.label)}</span><div class="bar"><span style="width:${((p.points / p.max) * 100).toFixed(0)}%"></span></div><b>${Math.round(p.points)}/${p.max}</b><small class="muted">${esc(p.note)}</small></li>`).join('')}</ul>
        </div>
      </div>
    </div>
    <div class="card">
      <h2>The month’s pace</h2>
      <p class="pace-big">${pace.done ? 'The month is over.' : `${pace.daysLeft} day${pace.daysLeft === 1 ? '' : 's'} left in ${monthAbbr(month)}`}</p>
      <p>${pace.done
        ? `You finished the month with ${usd0(Math.max(leftover(month), 0))} unspent — move it into a goal before the new month starts.`
        : `You have ${usd0(pace.remaining)} of the spending plan left for those ${pace.daysLeft} days — about ${usd0(pace.perDay)} a day. Spend slower than that and the month ends in the green.`}</p>
      <p class="muted">Recorded through day ${pace.lastDay} of ${pace.days}. The pace counts only the spending plan, not savings — savings already left the account on payday.</p>
      <p><a class="btn" href="#/trends">See the three-month trend →</a></p>
    </div>
  </section>
  <section class="grid-2">
    <div class="card"><h2>Where the money went</h2>${donutChart(month)}</div>
    <div class="card"><h2>Plan vs. actual</h2>${planBars(month)}</div>
  </section>
  <section class="grid-2">
    <div class="card"><h2>Latest spending</h2>
      <ul class="tx-list">${recent.map((t) => `<li><span class="dot" style="background:${catById(t.category).color}"></span><span class="tx-note">${esc(t.note)}</span><span class="muted">${monthAbbr(month)} ${t.day}</span><b>${usd(t.amount)}</b></li>`).join('') || '<li class="muted">Nothing yet this month.</li>'}</ul>
      <p><a class="btn" href="#/transactions">All transactions →</a></p>
    </div>
    <div class="card"><h2>Savings goals</h2>
      <ul class="goal-mini">${goalsHtml}</ul>
      <p><a class="btn" href="#/goals">Open goals →</a></p>
      <h2 class="sub">What the numbers say</h2>
      <ul class="insights">${insightLines(month).map((l) => `<li>${esc(l)}</li>`).join('')}</ul>
    </div>
  </section>`;
}

function whatIfHtml() {
  const catSel = document.getElementById('whatif-category');
  const trimInput = document.getElementById('whatif-trim');
  const catId = catSel ? catSel.value : 'dining';
  const trim = trimInput ? Number(trimInput.value) || 0 : 50;
  const result = whatIf(catId, trim);
  const planned = Number(state.plan[catId] || 0);
  const lines = result.effects.map((e) => {
    if (e.now === null) return `<li>${esc(e.name)}: no monthly savings set, so there is no date to bring forward.</li>`;
    if (e.sooner <= 0) return `<li>${esc(e.name)}: still about ${e.now} month${e.now === 1 ? '' : 's'} away — this trim is too small to move it.</li>`;
    return `<li><b>${esc(e.name)} ${e.sooner} month${e.sooner === 1 ? '' : 's'} sooner</b> — about ${e.faster} month${e.faster === 1 ? '' : 's'} away instead of ${e.now}.</li>`;
  }).join('');
  return `<p class="whatif-big">Trim ${esc(result.cat.name)} by ${usd0(result.monthly)} a month and you keep <b>${usd0(result.yearly)} a year</b>.</p>
  <p class="muted">That is ${usd0(result.monthly)} off a ${usd0(planned)} monthly plan for ${esc(result.cat.name)} — the plan still leaves ${usd0(Math.max(planned - result.monthly, 0))} in it.</p>
  <ul class="insights">${lines}</ul>`;
}

function viewPlan() {
  const rows = CATEGORIES.map((c) => {
    const planned = Number(state.plan[c.id] || 0);
    return `<tr>
      <td><span class="dot" style="background:${c.color}"></span>${esc(c.name)}<br><small class="muted">${c.kind === 'needs' ? 'Need' : c.kind === 'wants' ? 'Want' : 'Savings'}</small></td>
      <td><input type="range" min="0" max="${c.id === 'housing' ? 3000 : 1500}" step="10" value="${planned}" data-plan-slider="${c.id}" aria-label="${esc(c.name)} plan slider"></td>
      <td><span class="money-input">$<input type="number" min="0" step="10" value="${planned}" data-plan-input="${c.id}" aria-label="${esc(c.name)} planned amount"></span></td>
    </tr>`;
  }).join('');
  const total = planTotal();
  const gap = state.income - total;
  const needs = CATEGORIES.filter((c) => c.kind === 'needs').reduce((a, c) => a + Number(state.plan[c.id] || 0), 0);
  const wants = CATEGORIES.filter((c) => c.kind === 'wants').reduce((a, c) => a + Number(state.plan[c.id] || 0), 0);
  const sav = Number(state.plan.savings || 0);
  const share = (n) => total > 0 ? (n / total) * 100 : 0;
  return `
  <section class="hero"><div>
    <p class="eyebrow">Monthly plan</p>
    <h1>Give every dollar a job.</h1>
    <p class="lede">A plan is not a punishment — it is deciding before the month decides for you. Drag a slider or type a number; the totals below keep up.</p>
  </div></section>
  <section class="card">
    <label class="income-line">Monthly take-home pay
      <span class="money-input big">$<input type="number" id="income-input" min="0" step="50" value="${state.income}"></span>
    </label>
    <table class="plan-table edit">
      <thead><tr><th>Category</th><th>Slider</th><th class="num">Per month</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <div class="totals">
      <div><span>Planned</span><strong>${usd0(total)}</strong></div>
      <div class="${gap < 0 ? 'bad' : 'good'}"><span>${gap < 0 ? 'Over income by' : 'Unplanned'}</span><strong>${usd0(Math.abs(gap))}</strong></div>
      <div><span>Savings rate</span><strong>${state.income > 0 ? ((sav / state.income) * 100).toFixed(0) : 0}%</strong></div>
    </div>
    <p class="muted">${gap < 0 ? 'The plan spends more than the pay — pull a slider down, or lower savings until the gap closes.' : gap > 0 ? `${usd0(gap)} has no job yet. Put it in savings, or give a category a little more room.` : 'The plan uses every dollar of pay. Nicely balanced.'}</p>
    <div class="btn-row">
      <button class="btn" data-action="balance-plan">Balance it for me</button>
      <button class="btn ghost" data-action="reset-plan">Reset to the Alvarez plan</button>
    </div>
    <h2 class="sub">Against the 50 / 30 / 20 rule</h2>
    <div class="rule-bars">
      ${RULE_503020.map((r) => {
        const actual = r.kind === 'needs' ? share(needs) : r.kind === 'wants' ? share(wants) : share(sav);
        return `<div class="rule-row"><span>${r.kind === 'needs' ? 'Needs' : r.kind === 'wants' ? 'Wants' : 'Savings'}</span>
        <div class="bar"><span style="width:${Math.min(actual, 100).toFixed(0)}%"></span></div>
        <b>${actual.toFixed(0)}% <span class="muted">/ ${r.share}%</span></b></div>`;
      }).join('')}
    </div>
    <p class="muted">The rule is a compass, not a law: with two small children, childcare pushes needs over 50% — that is normal, and the savings rate is what matters most.</p>
  </section>
  <section class="card">
    <h2>What if I trim a little?</h2>
    <p class="muted">Small cuts are the ones that stick. Pick a category and a monthly trim — the maths below updates as you drag, and it never changes your plan until you say so.</p>
    <div class="whatif-controls">
      <label>Category
        <select id="whatif-category">${CATEGORIES.filter((c) => c.id !== 'savings').map((c) => `<option value="${c.id}" ${c.id === 'dining' ? 'selected' : ''}>${c.name} — ${usd0(Number(state.plan[c.id] || 0))}/mo</option>`).join('')}</select>
      </label>
      <label>Trim per month: <b id="whatif-trim-label">$50</b>
        <input type="range" id="whatif-trim" min="0" max="200" step="5" value="50" aria-label="Monthly trim">
      </label>
    </div>
    <div id="whatif-out"></div>
    <div class="btn-row">
      <button class="btn" data-action="apply-whatif">Apply this trim to the plan</button>
    </div>
  </section>`;
}

function viewTransactions() {
  const month = state.month;
  const rows = [...txFor(month)].sort((a, b) => b.day - a.day).map((t) => {
    const realIndex = state.transactions.indexOf(t);
    return `<tr>
      <td>${monthAbbr(month)} ${t.day}</td>
      <td><span class="dot" style="background:${catById(t.category).color}"></span>${esc(catById(t.category).name)}</td>
      <td>${esc(t.note)}</td>
      <td class="num">${usd(t.amount)}</td>
      <td><button class="link-btn" data-action="delete-tx" data-index="${realIndex}">Delete</button></td>
    </tr>`;
  }).join('');
  return `
  <section class="hero"><div>
    <p class="eyebrow">Transactions</p>
    <h1>Every dollar, on the record.</h1>
    <p class="lede">Add what you spend as it happens and the dashboard, the plan bars and the insights all update at once.</p>
  </div>${monthPicker()}</section>
  <section class="grid-2">
    <div class="card"><h2>${monthLabel(month)}</h2>
      <table class="plan-table"><thead><tr><th>Date</th><th>Category</th><th>What</th><th class="num">Amount</th><th></th></tr></thead>
      <tbody>${rows || '<tr><td colspan="5" class="muted">No transactions this month yet.</td></tr>'}</tbody></table>
      <p class="muted">Month total spent: <b>${usd(spendTotal(month))}</b> · moved to savings: <b>${usd(savedTotal(month))}</b></p>
      <div class="btn-row">
        <button class="btn" data-action="export-csv">Download this month as CSV</button>
        <button class="btn ghost" data-action="print-summary">Print monthly summary</button>
      </div>
    </div>
    <div class="card"><h2>Add a transaction</h2>
      <form id="add-tx-form" class="form">
        <label>Day of month<input type="number" id="tx-day" min="1" max="31" value="28" required></label>
        <label>Category<select id="tx-category">${CATEGORIES.map((c) => `<option value="${c.id}">${c.name}</option>`).join('')}</select></label>
        <label>Amount ($)<input type="number" id="tx-amount" min="0.01" step="0.01" placeholder="25.00" required></label>
        <label>What was it?<input type="text" id="tx-note" maxlength="80" placeholder="e.g. Weekly shop — GreenMart" required></label>
        <button class="btn" type="submit">Add it</button>
        <p class="muted" id="tx-msg"></p>
      </form>
      <h2 class="sub">A note on honesty</h2>
      <p class="muted">A budget that only records the tidy spending is a diary of a stranger. Put the takeaway in too — the plan can take it.</p>
    </div>
  </section>`;
}

function viewGoals() {
  const left = leftover(state.month);
  const cards = state.goals.map((g, i) => {
    const pct = Math.min((g.saved / g.target) * 100, 100);
    const done = g.saved >= g.target;
    const remaining = Math.max(g.target - g.saved, 0);
    const addable = Math.min(Math.max(left, 0), remaining);
    return `<article class="card goal-card">
      <h2>${esc(g.name)} ${done ? '<span class="badge">Done 🎉</span>' : ''}</h2>
      <p class="muted">${esc(g.note)}</p>
      <div class="goal-bar"><span style="width:${pct.toFixed(0)}%"></span></div>
      <p class="goal-numbers"><b>${usd0(g.saved)}</b> of <b>${usd0(g.target)}</b> · ${pct.toFixed(0)}%${remaining > 0 ? ` · ${usd0(remaining)} to go` : ''}</p>
      <p class="muted">At ${usd0(Number(state.plan.savings || 0))} a month into savings, this goal is ${remaining > 0 && Number(state.plan.savings) > 0 ? 'about ' + Math.ceil(remaining / Number(state.plan.savings)) + ' month' + (Math.ceil(remaining / Number(state.plan.savings)) === 1 ? '' : 's') + ' away' : done ? 'funded' : 'waiting for a savings plan'}.</p>
      <div class="btn-row">
        <button class="btn small" data-action="goal-add" data-index="${i}" data-amount="50">+ $50</button>
        <button class="btn small" data-action="goal-add" data-index="${i}" data-amount="100">+ $100</button>
        <span class="money-input">$<input type="number" min="1" step="5" placeholder="custom" data-goal-custom="${i}" aria-label="Custom amount for ${esc(g.name)}"></span>
        <button class="btn small ghost" data-action="goal-add-custom" data-index="${i}">Add</button>
      </div>
      ${!done ? `<p><button class="btn small" data-action="goal-leftover" data-index="${i}" ${addable <= 0 ? 'disabled' : ''}>Put this month’s leftover in here${addable > 0 ? ` (${usd0(addable)})` : ''}</button></p>
      <p class="muted">${addable > 0 ? `The month has ${usd0(left)} unspent after savings — this moves it into the goal instead of letting next month spend it.` : 'Nothing left over this month to move in.'}</p>` : ''}
    </article>`;
  }).join('');
  return `
  <section class="hero"><div>
    <p class="eyebrow">Savings goals</p>
    <h1>Saving for something beats saving for nothing.</h1>
    <p class="lede">A goal with a number and a date gets saved for; a vague “someday” gets spent. Tap to put money in — it comes out of this month’s savings, not out of thin air.</p>
  </div></section>
  <section class="grid-2">${cards}</section>
  <section class="card"><h2>Start a new goal</h2>
    <form id="add-goal-form" class="form inline-form">
      <label>Goal<input type="text" id="goal-name" maxlength="60" placeholder="e.g. Christmas presents" required></label>
      <label>Target ($)<input type="number" id="goal-target" min="1" step="10" placeholder="500" required></label>
      <label>Already saved ($)<input type="number" id="goal-saved" min="0" step="10" value="0"></label>
      <button class="btn" type="submit">Add goal</button>
    </form>
  </section>`;
}

function viewTrends() {
  const movers = biggestMovers();
  const rows = CATEGORIES.filter((c) => c.id !== 'savings').map((c) => {
    const t = catTrend(c.id);
    const chg = t.change;
    const arrow = chg > 0.5 ? '▲' : chg < -0.5 ? '▼' : '—';
    const cls = chg > 0.5 ? 'bad' : chg < -0.5 ? 'good' : 'muted';
    return `<tr>
      <td><span class="dot" style="background:${c.color}"></span>${esc(c.name)}</td>
      <td class="num">${usd0(t.values[0])}</td>
      <td class="num">${usd0(t.values[1])}</td>
      <td class="num">${usd0(t.values[2])}</td>
      <td class="num">${usd0(t.avg)}</td>
      <td class="num ${cls}">${arrow} ${Math.abs(chg).toFixed(0)}%</td>
    </tr>`;
  }).join('');
  const avgSpent = MONTHS.reduce((a, m) => a + spendTotal(m.id), 0) / MONTHS.length;
  const avgSaved = MONTHS.reduce((a, m) => a + savedTotal(m.id), 0) / MONTHS.length;
  return `
  <section class="hero"><div>
    <p class="eyebrow">Trends · September – November 2026</p>
    <h1>Three months, one story.</h1>
    <p class="lede">A single month flatters or panics; three months show the habit. Spending is climbing, savings is steady — the story is in the gap between them.</p>
  </div></section>
  <section class="stats">
    <div class="stat"><span>Average spent / month</span><strong>${usd0(avgSpent)}</strong><small>over the last 3 months</small></div>
    <div class="stat"><span>Average saved / month</span><strong>${usd0(avgSaved)}</strong><small>${(avgSaved / state.income * 100).toFixed(0)}% of pay, every month</small></div>
    <div class="stat"><span>November vs October</span><strong>${usd0(spendTotal('2026-11') - spendTotal('2026-10'))}</strong><small>more spent — the jump to watch</small></div>
    <div class="stat"><span>Best month so far</span><strong>September</strong><small>${usd0(spendTotal('2026-09'))} spent, the lowest of the three</small></div>
  </section>
  <section class="grid-2">
    <div class="card"><h2>Spent vs saved, by month</h2>${monthBars()}</div>
    <div class="card"><h2>Spending against the plan</h2>${spendLine()}
      <p class="muted">The dashed line is the spending plan — everything except savings, ${usd0(spendPlanTotal())} a month. November is ${usd0(spendPlanTotal() - spendTotal('2026-11'))} under it, but the line is climbing toward it.</p>
    </div>
  </section>
  <section class="card"><h2>Every category, three months</h2>
    <table class="plan-table">
      <thead><tr><th>Category</th><th class="num">Sep</th><th class="num">Oct</th><th class="num">Nov</th><th class="num">3-mo avg</th><th class="num">Nov vs Oct</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <p class="muted">▲ means November cost more than October — for spending, up is the wrong direction.</p>
    <h2 class="sub">Biggest movers this month</h2>
    <ul class="insights">${movers.map((m) => `<li>${esc(m.name)} ${m.delta >= 0 ? 'up' : 'down'} ${usd0(Math.abs(m.delta))} vs October (${m.change >= 0 ? '+' : ''}${m.change.toFixed(0)}%).</li>`).join('')}</ul>
    <p>Every category that moved, moved up in November — groceries, dining out and the house all jumped at once. That smells like one busy month, not a broken budget: check December before changing the plan.</p>
  </section>`;
}

function viewGuide() {
  return `
  <section class="hero"><div>
    <p class="eyebrow">How it works</p>
    <h1>A budget in five minutes a month.</h1>
    <p class="lede">No spreadsheets, no guilt, no jargon. Four habits, once a month, and the site does the arithmetic.</p>
  </div></section>
  <section class="grid-2">
    <div class="card"><h2>1 · Write the plan</h2><p>On the <a href="#/plan">Plan</a> page, give every dollar a job before the month starts: rent, food, nursery, a little fun, and savings first — not whatever is left over. If the plan adds up to more than the pay, the page says so in red. The “What if I trim a little?” box shows what a small cut is worth over a year.</p></div>
    <div class="card"><h2>2 · Record as you go</h2><p>On <a href="#/transactions">Transactions</a>, add spending the day it happens — thirty seconds, phone in one hand. The dashboard bars move as you type, so you always know what is left in each category. Need it elsewhere? Download the month as a CSV.</p></div>
    <div class="card"><h2>3 · Check in weekly</h2><p>Open the <a href="#/">Dashboard</a> on a Sunday evening. Green bars mean on track; red means a category needs a smaller week, not a lecture. The health grade and the month’s pace tell you in one look whether the month is fine. Two minutes, then put the phone away.</p></div>
    <div class="card"><h2>4 · Pay future-you first</h2><p>On <a href="#/goals">Goals</a>, move the savings on payday, before the month can spend it. A goal with a number gets there; “someday” does not. Leftover money at month’s end can go straight into a goal with one tap.</p></div>
  </section>
  <section class="card"><h2>The 50 / 30 / 20 rule, in one paragraph</h2>
    ${RULE_503020.map((r) => `<p><b>${r.share}% ${r.kind}:</b> ${esc(r.blurb)}</p>`).join('')}
    <p class="muted">It is a compass, not a law. A family paying nursery fees will sit above 50% needs — fine. What matters is that savings is a fixed line in the plan, not a hope at the end of the month. If 20% is out of reach, start at 5% and raise it by 1% every month: in a year that is 17%.</p>
    <h2 class="sub">Your data</h2>
    <p class="muted">Everything you type is stored only in this browser, on this device. There is no account, no server, no tracking. “Reset demo data” below restores the Alvarez household’s original numbers.</p>
    <div class="btn-row"><button class="btn ghost" data-action="reset-all">Reset demo data</button></div>
  </section>`;
}

// ---------- router & events ----------

const VIEWS = { '': viewDashboard, '/': viewDashboard, '/plan': viewPlan, '/transactions': viewTransactions, '/goals': viewGoals, '/trends': viewTrends, '/guide': viewGuide };
const TITLES = { '': 'Dashboard', '/': 'Dashboard', '/plan': 'Monthly plan', '/transactions': 'Transactions', '/goals': 'Savings goals', '/trends': 'Trends', '/guide': 'How it works' };

function render() {
  const hash = (location.hash || '#/').replace(/^#/, '');
  const view = VIEWS[hash] || viewDashboard;
  root.innerHTML = view();
  document.querySelectorAll('nav a').forEach((a) => {
    a.classList.toggle('active', a.getAttribute('href') === '#' + (hash === '' ? '/' : hash));
  });
  document.title = `Hearth Ledger — ${TITLES[hash] || 'Dashboard'}`;
  if (document.getElementById('whatif-out')) refreshWhatIf();
  window.scrollTo(0, 0);
}

function refreshWhatIf() {
  const out = document.getElementById('whatif-out');
  if (!out) return;
  out.innerHTML = whatIfHtml();
  const label = document.getElementById('whatif-trim-label');
  const trim = document.getElementById('whatif-trim');
  if (label && trim) label.textContent = usd0(Number(trim.value) || 0);
}

function downloadCsv() {
  const month = state.month;
  const escCell = (v) => `"${String(v).replace(/"/g, '""')}"`;
  const lines = [['Date', 'Category', 'What', 'Amount'].join(',')];
  for (const t of [...txFor(month)].sort((a, b) => a.day - b.day)) {
    lines.push([`${month}-${String(t.day).padStart(2, '0')}`, catById(t.category).name, escCell(t.note), t.amount.toFixed(2)].join(','));
  }
  lines.push(['', 'TOTAL SPENT', '', spendTotal(month).toFixed(2)].join(','));
  lines.push(['', 'MOVED TO SAVINGS', '', savedTotal(month).toFixed(2)].join(','));
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `hearth-ledger-${month}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

document.addEventListener('change', (e) => {
  const t = e.target;
  if (t.id === 'month-select') { state.month = t.value; save(); render(); return; }
  if (t.id === 'income-input') { state.income = Math.max(0, Number(t.value) || 0); save(); render(); return; }
  if (t.dataset.planInput) {
    state.plan[t.dataset.planInput] = Math.max(0, Number(t.value) || 0);
    save();
    const slider = document.querySelector(`[data-plan-slider="${t.dataset.planInput}"]`);
    if (slider) slider.value = state.plan[t.dataset.planInput];
    render();
    return;
  }
  if (t.id === 'whatif-category') { refreshWhatIf(); return; }
});

document.addEventListener('input', (e) => {
  const t = e.target;
  if (t.dataset && t.dataset.planSlider) {
    state.plan[t.dataset.planSlider] = Number(t.value) || 0;
    const num = document.querySelector(`[data-plan-input="${t.dataset.planSlider}"]`);
    if (num) num.value = t.value;
    save();
  }
  if (t.id === 'whatif-trim') { refreshWhatIf(); }
});

document.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-action]');
  if (!btn) return;
  const action = btn.dataset.action;
  if (action === 'delete-tx') {
    state.transactions.splice(Number(btn.dataset.index), 1);
    save(); render();
  } else if (action === 'reset-plan') {
    for (const c of CATEGORIES) state.plan[c.id] = c.plan;
    state.income = DEFAULT_INCOME;
    save(); render();
  } else if (action === 'balance-plan') {
    const others = CATEGORIES.filter((c) => c.id !== 'savings').reduce((a, c) => a + Number(state.plan[c.id] || 0), 0);
    state.plan.savings = Math.max(0, state.income - others);
    save(); render();
  } else if (action === 'goal-add') {
    const g = state.goals[Number(btn.dataset.index)];
    g.saved = Math.min(g.target, g.saved + Number(btn.dataset.amount));
    save(); render();
  } else if (action === 'goal-add-custom') {
    const i = Number(btn.dataset.index);
    const input = document.querySelector(`[data-goal-custom="${i}"]`);
    const amount = Number(input && input.value) || 0;
    if (amount > 0) {
      state.goals[i].saved = Math.min(state.goals[i].target, state.goals[i].saved + amount);
      save(); render();
    } else if (input) { input.focus(); }
  } else if (action === 'goal-leftover') {
    const i = Number(btn.dataset.index);
    const g = state.goals[i];
    const amount = Math.min(Math.max(leftover(state.month), 0), Math.max(g.target - g.saved, 0));
    if (amount > 0) {
      g.saved = Math.min(g.target, g.saved + amount);
      state.extraSaved = (state.extraSaved || 0) + amount;
      save(); render();
    }
  } else if (action === 'apply-whatif') {
    const catSel = document.getElementById('whatif-category');
    const trim = document.getElementById('whatif-trim');
    if (catSel && trim) {
      const catId = catSel.value;
      state.plan[catId] = Math.max(0, Number(state.plan[catId] || 0) - (Number(trim.value) || 0));
      state.plan.savings = Math.max(0, Number(state.plan.savings || 0) + (Number(trim.value) || 0));
      save(); render();
    }
  } else if (action === 'export-csv') {
    downloadCsv();
  } else if (action === 'print-summary') {
    window.print();
  } else if (action === 'reset-all') {
    if (confirm('Reset all demo data back to the Alvarez household’s original numbers?')) {
      state = freshState();
      save(); render();
    }
  }
});

document.addEventListener('submit', (e) => {
  e.preventDefault();
  if (e.target.id === 'add-tx-form') {
    const day = Math.min(31, Math.max(1, Number(document.getElementById('tx-day').value) || 1));
    const category = document.getElementById('tx-category').value;
    const amount = Number(document.getElementById('tx-amount').value);
    const note = document.getElementById('tx-note').value.trim();
    if (!amount || amount <= 0 || !note) return;
    state.transactions.push({ month: state.month, day, category, amount, note });
    save(); render();
    const msg = document.getElementById('tx-msg');
    if (msg) msg.textContent = `Added ${usd(amount)} — ${note}.`;
  } else if (e.target.id === 'add-goal-form') {
    const name = document.getElementById('goal-name').value.trim();
    const target = Number(document.getElementById('goal-target').value);
    const saved = Math.max(0, Number(document.getElementById('goal-saved').value) || 0);
    if (!name || !target || target <= 0) return;
    state.goals.push({ id: 'goal-' + Date.now(), name, target, saved: Math.min(saved, target), note: 'Added by you.' });
    save(); render();
  }
});

window.addEventListener('hashchange', render);
render();
