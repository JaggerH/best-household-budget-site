// Hearth Ledger — the whole app in one file.
//
// How it works: the page is five views reached by hash links (#/, #/plan,
// #/transactions, #/goals, #/guide). All figures come from the household's state,
// which starts as the demo data in data.js and is then kept in this browser's
// localStorage — edit anything and it stays edited; nothing leaves the device.
// Charts are plain inline SVG drawn from the same numbers, so there is nothing to
// fetch and nothing that can break offline.

import { HOUSEHOLD, MONTHS, DEFAULT_INCOME, CATEGORIES, TRANSACTIONS, GOALS, RULE_503020 } from './data.js';

const STORE_KEY = 'hearth-ledger-v1';
const root = document.getElementById('app');

// ---------- state ----------

function seedState() {
  const plan = {};
  for (const c of CATEGORIES) plan[c.id] = c.plan;
  return {
    income: DEFAULT_INCOME,
    plan,
    transactions: TRANSACTIONS.map((t) => ({ ...t })),
    goals: GOALS.map((g) => ({ ...g })),
    month: HOUSEHOLD.month,
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return seedState();
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.plan || !Array.isArray(parsed.transactions)) return seedState();
    return parsed;
  } catch {
    return seedState();
  }
}

let state = loadState();
function save() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch { /* private mode: edits last until the tab closes */ }
}

// ---------- small helpers ----------

const money = (n) => '$' + Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const money0 = (n) => '$' + Math.round(Number(n || 0)).toLocaleString('en-US');
const catById = (id) => CATEGORIES.find((c) => c.id === id) || { id, name: id, kind: 'wants', color: '#999999', plan: 0 };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const monthLabel = (id) => (MONTHS.find((m) => m.id === id) || { label: id }).label;
const monthShort = (id) => monthLabel(id).split(' ')[0].slice(0, 3);
const monthTx = (month) => state.transactions.filter((t) => t.month === month);

// Spending in a month, by category, not counting money moved to savings.
function spentByCategory(month) {
  const out = {};
  for (const c of CATEGORIES) out[c.id] = 0;
  for (const t of monthTx(month)) {
    if (t.category === 'savings') continue;
    out[t.category] = (out[t.category] || 0) + t.amount;
  }
  return out;
}
function spentTotal(month) {
  return Object.values(spentByCategory(month)).reduce((a, b) => a + b, 0);
}
function savedInMonth(month) {
  return monthTx(month).filter((t) => t.category === 'savings').reduce((a, t) => a + t.amount, 0);
}
function plannedTotal() {
  return Object.values(state.plan).reduce((a, b) => a + Number(b || 0), 0);
}
function kindShare(month, kind) {
  // Share of the month's actual spending (needs/wants) or saving (savings).
  const spent = spentByCategory(month);
  let part = 0;
  for (const c of CATEGORIES) if (c.kind === kind) part += spent[c.id] || 0;
  if (kind === 'savings') part = savedInMonth(month);
  const whole = spentTotal(month) + savedInMonth(month);
  return whole > 0 ? (part / whole) * 100 : 0;
}

// ---------- charts (inline SVG, drawn from the numbers) ----------

function donut(month) {
  const spent = spentByCategory(month);
  const total = spentTotal(month);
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
    return `<li><span class="dot" style="background:${c.color}"></span>${esc(c.name)} <b>${money0(spent[c.id])}</b> <span class="muted">${pct}%</span></li>`;
  }).join('');
  return `<div class="donut-wrap">
    <svg viewBox="0 0 200 200" class="donut" role="img" aria-label="Spending by category">
      <circle r="${R}" cx="100" cy="100" fill="none" stroke="#eee7d8" stroke-width="34" />
      <g transform="rotate(-90 100 100)">${arcs}</g>
      <text x="100" y="96" text-anchor="middle" class="donut-total">${money0(total)}</text>
      <text x="100" y="116" text-anchor="middle" class="donut-label">spent</text>
    </svg>
    <ul class="legend">${legend}</ul>
  </div>`;
}

function planBars(month) {
  const spent = spentByCategory(month);
  const rows = CATEGORIES.filter((c) => c.id !== 'savings').map((c) => {
    const planned = Number(state.plan[c.id] || 0);
    const actual = spent[c.id] || 0;
    const pct = planned > 0 ? Math.min((actual / planned) * 100, 100) : 0;
    const over = actual > planned;
    return `<tr>
      <td><span class="dot" style="background:${c.color}"></span>${esc(c.name)}</td>
      <td class="num">${money0(planned)}</td>
      <td class="num ${over ? 'over' : ''}">${money0(actual)}</td>
      <td class="bar-cell"><div class="bar"><span style="width:${pct.toFixed(0)}%;background:${over ? '#c0392b' : c.color}"></span></div></td>
      <td class="num ${over ? 'over' : ''}">${over ? '+' + money0(actual - planned) + ' over' : money0(planned - actual) + ' left'}</td>
    </tr>`;
  }).join('');
  return `<table class="plan-table">
    <thead><tr><th>Category</th><th class="num">Planned</th><th class="num">Spent</th><th>Progress</th><th class="num">Status</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>`;
}

// ---------- insights: plain sentences computed from the numbers ----------

function insights(month) {
  const spent = spentByCategory(month);
  const saved = savedInMonth(month);
  const total = spentTotal(month) + saved;
  const lines = [];
  const rate = total > 0 ? (saved / state.income) * 100 : 0;
  lines.push(`You put aside ${money0(saved)} this month — a ${rate.toFixed(0)}% savings rate on ${money0(state.income)} of take-home pay.`);
  const over = CATEGORIES.filter((c) => c.id !== 'savings' && (spent[c.id] || 0) > Number(state.plan[c.id] || 0));
  if (over.length) {
    lines.push('Over plan: ' + over.map((c) => `${c.name} by ${money0(spent[c.id] - Number(state.plan[c.id]))}`).join(', ') + '. A small trim here covers it — no drama.');
  } else {
    lines.push('Every category is inside its plan this month. That is the whole trick, and it worked.');
  }
  const biggest = CATEGORIES.filter((c) => c.id !== 'savings').sort((a, b) => (spent[b.id] || 0) - (spent[a.id] || 0))[0];
  if (biggest) lines.push(`Biggest cost is ${biggest.name} at ${money0(spent[biggest.id])} — mostly fixed, so the lever is everywhere else.`);
  const idx = MONTHS.findIndex((m) => m.id === month);
  if (idx > 0) {
    const prev = spentTotal(MONTHS[idx - 1].id);
    const diff = spentTotal(month) - prev;
    lines.push(diff <= 0
      ? `Spending is ${money0(-diff)} lower than ${monthLabel(MONTHS[idx - 1].id)} — the plan is biting.`
      : `Spending is ${money0(diff)} higher than ${monthLabel(MONTHS[idx - 1].id)} — worth a glance at the Transactions page.`);
  }
  const needs = kindShare(month, 'needs'), wants = kindShare(month, 'wants'), sav = kindShare(month, 'savings');
  lines.push(`Against the 50 / 30 / 20 rule you are at ${needs.toFixed(0)}% needs, ${wants.toFixed(0)}% wants and ${sav.toFixed(0)}% savings.`);
  return lines;
}

// ---------- views ----------

function monthPicker() {
  return `<label class="month-picker">Month
    <select id="month-select">${MONTHS.map((m) => `<option value="${m.id}" ${m.id === state.month ? 'selected' : ''}>${m.label}</option>`).join('')}</select>
  </label>`;
}

function viewDashboard() {
  const month = state.month;
  const spent = spentTotal(month);
  const saved = savedInMonth(month);
  const left = state.income - spent - saved;
  const recent = [...monthTx(month)].sort((a, b) => b.day - a.day).slice(0, 6);
  const goalsHtml = state.goals.map((g) => {
    const pct = Math.min((g.saved / g.target) * 100, 100);
    return `<li><span>${esc(g.name)}</span><div class="mini-bar"><span style="width:${pct.toFixed(0)}%"></span></div><b>${Math.round(pct)}%</b></li>`;
  }).join('');
  return `
  <section class="hero">
    <div>
      <p class="eyebrow">${esc(HOUSEHOLD.name)} · ${esc(HOUSEHOLD.members)}</p>
      <h1>${monthShort(month)}, in one glance.</h1>
      <p class="lede">What came in, what went out, and what is left — for ${monthLabel(month).toLowerCase()}. Change the month to look back; edit anything and it sticks.</p>
    </div>
    ${monthPicker()}
  </section>
  <section class="stats">
    <div class="stat"><span>Take-home pay</span><strong>${money0(state.income)}</strong><small>after tax</small></div>
    <div class="stat"><span>Spent</span><strong>${money0(spent)}</strong><small>everything except savings</small></div>
    <div class="stat ${left < 0 ? 'bad' : ''}"><span>Left to spend</span><strong>${money0(left)}</strong><small>${left < 0 ? 'over the month’s income' : 'unspent so far'}</small></div>
    <div class="stat good"><span>Saved</span><strong>${money0(saved)}</strong><small>${(saved / state.income * 100).toFixed(0)}% of pay</small></div>
  </section>
  <section class="grid-2">
    <div class="card"><h2>Where the money went</h2>${donut(month)}</div>
    <div class="card"><h2>Plan vs. actual</h2>${planBars(month)}</div>
  </section>
  <section class="grid-2">
    <div class="card"><h2>Latest spending</h2>
      <ul class="tx-list">${recent.map((t) => `<li><span class="dot" style="background:${catById(t.category).color}"></span><span class="tx-note">${esc(t.note)}</span><span class="muted">${monthShort(month)} ${t.day}</span><b>${money(t.amount)}</b></li>`).join('') || '<li class="muted">Nothing yet this month.</li>'}</ul>
      <p><a class="btn" href="#/transactions">All transactions →</a></p>
    </div>
    <div class="card"><h2>Savings goals</h2>
      <ul class="goal-mini">${goalsHtml}</ul>
      <p><a class="btn" href="#/goals">Open goals →</a></p>
      <h2 class="sub">What the numbers say</h2>
      <ul class="insights">${insights(month).map((l) => `<li>${esc(l)}</li>`).join('')}</ul>
    </div>
  </section>`;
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
  const total = plannedTotal();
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
      <div><span>Planned</span><strong>${money0(total)}</strong></div>
      <div class="${gap < 0 ? 'bad' : 'good'}"><span>${gap < 0 ? 'Over income by' : 'Unplanned'}</span><strong>${money0(Math.abs(gap))}</strong></div>
      <div><span>Savings rate</span><strong>${state.income > 0 ? ((sav / state.income) * 100).toFixed(0) : 0}%</strong></div>
    </div>
    <p class="muted">${gap < 0 ? 'The plan spends more than the pay — pull a slider down, or lower savings until the gap closes.' : gap > 0 ? `${money0(gap)} has no job yet. Put it in savings, or give a category a little more room.` : 'The plan uses every dollar of pay. Nicely balanced.'}</p>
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
  </section>`;
}

function viewTransactions() {
  const month = state.month;
  const rows = [...monthTx(month)].sort((a, b) => b.day - a.day).map((t, i) => {
    const realIndex = state.transactions.indexOf(t);
    return `<tr>
      <td>${monthShort(month)} ${t.day}</td>
      <td><span class="dot" style="background:${catById(t.category).color}"></span>${esc(catById(t.category).name)}</td>
      <td>${esc(t.note)}</td>
      <td class="num">${money(t.amount)}</td>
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
      <p class="muted">Month total spent: <b>${money(spentTotal(month))}</b> · moved to savings: <b>${money(savedInMonth(month))}</b></p>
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
  const cards = state.goals.map((g, i) => {
    const pct = Math.min((g.saved / g.target) * 100, 100);
    const done = g.saved >= g.target;
    const remaining = Math.max(g.target - g.saved, 0);
    return `<article class="card goal-card">
      <h2>${esc(g.name)} ${done ? '<span class="badge">Done 🎉</span>' : ''}</h2>
      <p class="muted">${esc(g.note)}</p>
      <div class="goal-bar"><span style="width:${pct.toFixed(0)}%"></span></div>
      <p class="goal-numbers"><b>${money0(g.saved)}</b> of <b>${money0(g.target)}</b> · ${pct.toFixed(0)}%${remaining > 0 ? ` · ${money0(remaining)} to go` : ''}</p>
      <p class="muted">At ${money0(Number(state.plan.savings || 0))} a month into savings, this goal is ${remaining > 0 && Number(state.plan.savings) > 0 ? 'about ' + Math.ceil(remaining / Number(state.plan.savings)) + ' month' + (Math.ceil(remaining / Number(state.plan.savings)) === 1 ? '' : 's') + ' away' : done ? 'funded' : 'waiting for a savings plan'}.</p>
      <div class="btn-row">
        <button class="btn small" data-action="goal-add" data-index="${i}" data-amount="50">+ $50</button>
        <button class="btn small" data-action="goal-add" data-index="${i}" data-amount="100">+ $100</button>
        <span class="money-input">$<input type="number" min="1" step="5" placeholder="custom" data-goal-custom="${i}" aria-label="Custom amount for ${esc(g.name)}"></span>
        <button class="btn small ghost" data-action="goal-add-custom" data-index="${i}">Add</button>
      </div>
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

function viewGuide() {
  return `
  <section class="hero"><div>
    <p class="eyebrow">How it works</p>
    <h1>A budget in five minutes a month.</h1>
    <p class="lede">No spreadsheets, no guilt, no jargon. Four habits, once a month, and the site does the arithmetic.</p>
  </div></section>
  <section class="grid-2">
    <div class="card"><h2>1 · Write the plan</h2><p>On the <a href="#/plan">Plan</a> page, give every dollar a job before the month starts: rent, food, nursery, a little fun, and savings first — not whatever is left over. If the plan adds up to more than the pay, the page says so in red.</p></div>
    <div class="card"><h2>2 · Record as you go</h2><p>On <a href="#/transactions">Transactions</a>, add spending the day it happens — thirty seconds, phone in one hand. The dashboard bars move as you type, so you always know what is left in each category.</p></div>
    <div class="card"><h2>3 · Check in weekly</h2><p>Open the <a href="#/">Dashboard</a> on a Sunday evening. Green bars mean on track; red means a category needs a smaller week, not a lecture. Two minutes, then put the phone away.</p></div>
    <div class="card"><h2>4 · Pay future-you first</h2><p>On <a href="#/goals">Goals</a>, move the savings on payday, before the month can spend it. A goal with a number gets there; “someday” does not.</p></div>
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

const VIEWS = { '': viewDashboard, '/': viewDashboard, '/plan': viewPlan, '/transactions': viewTransactions, '/goals': viewGoals, '/guide': viewGuide };
const TITLES = { '': 'Dashboard', '/': 'Dashboard', '/plan': 'Monthly plan', '/transactions': 'Transactions', '/goals': 'Savings goals', '/guide': 'How it works' };

function render() {
  const hash = (location.hash || '#/').replace(/^#/, '');
  const view = VIEWS[hash] || viewDashboard;
  root.innerHTML = view();
  document.querySelectorAll('nav a').forEach((a) => {
    a.classList.toggle('active', a.getAttribute('href') === '#' + (hash === '' ? '/' : hash));
  });
  document.title = `Hearth Ledger — ${TITLES[hash] || 'Dashboard'}`;
  window.scrollTo(0, 0);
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
});

document.addEventListener('input', (e) => {
  const t = e.target;
  if (t.dataset && t.dataset.planSlider) {
    state.plan[t.dataset.planSlider] = Number(t.value) || 0;
    const num = document.querySelector(`[data-plan-input="${t.dataset.planSlider}"]`);
    if (num) num.value = t.value;
    save();
  }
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
  } else if (action === 'reset-all') {
    if (confirm('Reset all demo data back to the Alvarez household’s original numbers?')) {
      state = seedState();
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
    if (msg) msg.textContent = `Added ${money(amount)} — ${note}.`;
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
