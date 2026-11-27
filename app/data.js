// Hearth Ledger — the sample household behind the demo.
//
// Everything on the site starts from this file: one fictional family, three months
// of real-looking spending, and three savings goals. Nothing here is anyone's real
// money. When you edit anything on the site, your changes are saved in your own
// browser (localStorage) and this file stays untouched — "Reset demo data" on the
// Guide page brings the originals back.

export const HOUSEHOLD = {
  name: 'The Alvarez household',
  members: 'Maya & Tom, with two little ones (aged 2 and 4)',
  currency: 'USD',
  month: '2026-11',
};

export const MONTHS = [
  { id: '2026-09', label: 'September 2026' },
  { id: '2026-10', label: 'October 2026' },
  { id: '2026-11', label: 'November 2026' },
];

// The monthly plan: what the household means to spend in each category, and what
// kind of spending it is. Needs keep the house running, wants make life good,
// savings is paying future-us first. The plan should add up to the take-home pay.
export const DEFAULT_INCOME = 5400;

export const CATEGORIES = [
  { id: 'housing',    name: 'Housing',        kind: 'needs',   color: '#6d5bd0', plan: 1650 },
  { id: 'groceries',  name: 'Groceries',      kind: 'needs',   color: '#2f9e6e', plan: 720 },
  { id: 'utilities',  name: 'Utilities',      kind: 'needs',   color: '#e8a13c', plan: 260 },
  { id: 'transport',  name: 'Transport',      kind: 'needs',   color: '#3a86d6', plan: 320 },
  { id: 'childcare',  name: 'Childcare',      kind: 'needs',   color: '#e2607f', plan: 600 },
  { id: 'health',     name: 'Health',         kind: 'needs',   color: '#4db6ac', plan: 150 },
  { id: 'dining',     name: 'Dining out',     kind: 'wants',   color: '#d95f43', plan: 240 },
  { id: 'fun',        name: 'Fun & treats',   kind: 'wants',   color: '#b07fd4', plan: 180 },
  { id: 'home',       name: 'Clothes & home', kind: 'wants',   color: '#8d6e63', plan: 120 },
  { id: 'savings',    name: 'Savings',        kind: 'savings', color: '#43a047', plan: 1160 },
];

// Every transaction is { month, day, category, amount, note }. Amounts are what was
// actually spent; savings rows are money moved to the goals, not money spent.
export const TRANSACTIONS = [
  // ---- November 2026 ----
  { month: '2026-11', day: 1,  category: 'housing',   amount: 1650.00, note: 'Rent — Maple Court flat' },
  { month: '2026-11', day: 2,  category: 'groceries', amount: 86.40,   note: 'Weekly shop — GreenMart' },
  { month: '2026-11', day: 3,  category: 'transport', amount: 45.00,   note: 'Metro cards top-up' },
  { month: '2026-11', day: 4,  category: 'childcare', amount: 600.00,  note: 'Nursery — November' },
  { month: '2026-11', day: 5,  category: 'utilities', amount: 132.80,  note: 'Electricity & gas' },
  { month: '2026-11', day: 6,  category: 'groceries', amount: 74.20,   note: 'Weekly shop — GreenMart' },
  { month: '2026-11', day: 7,  category: 'dining',    amount: 58.50,   note: 'Pizza night with the kids' },
  { month: '2026-11', day: 8,  category: 'fun',       amount: 24.99,   note: 'Streaming — family plan' },
  { month: '2026-11', day: 10, category: 'groceries', amount: 91.35,   note: 'Weekly shop + nappies' },
  { month: '2026-11', day: 11, category: 'health',    amount: 45.00,   note: 'Pharmacy — cough syrup & vitamins' },
  { month: '2026-11', day: 12, category: 'transport', amount: 38.60,   note: 'Petrol' },
  { month: '2026-11', day: 13, category: 'dining',    amount: 42.00,   note: 'Lunch out — Saturday' },
  { month: '2026-11', day: 14, category: 'home',      amount: 67.90,   note: "Kids' winter socks & a lamp" },
  { month: '2026-11', day: 15, category: 'groceries', amount: 88.10,   note: 'Weekly shop — GreenMart' },
  { month: '2026-11', day: 16, category: 'fun',       amount: 35.00,   note: 'Soft-play afternoon' },
  { month: '2026-11', day: 18, category: 'utilities', amount: 48.20,   note: 'Water bill' },
  { month: '2026-11', day: 19, category: 'groceries', amount: 79.55,   note: 'Weekly shop' },
  { month: '2026-11', day: 20, category: 'dining',    amount: 64.75,   note: 'Takeaway — Friday treat' },
  { month: '2026-11', day: 21, category: 'health',    amount: 60.00,   note: 'Dentist check-up (Tom)' },
  { month: '2026-11', day: 22, category: 'transport', amount: 41.30,   note: 'Petrol' },
  { month: '2026-11', day: 23, category: 'fun',       amount: 18.50,   note: 'Story books' },
  { month: '2026-11', day: 24, category: 'groceries', amount: 83.40,   note: 'Weekly shop' },
  { month: '2026-11', day: 25, category: 'dining',    amount: 39.90,   note: 'Coffee & cake — playgroup morning' },
  { month: '2026-11', day: 26, category: 'home',      amount: 89.40,   note: "Curtains + rug — kids' room" },
  { month: '2026-11', day: 27, category: 'groceries', amount: 69.80,   note: 'Top-up shop' },
  { month: '2026-11', day: 27, category: 'savings',   amount: 1160.00, note: 'Moved to savings goals' },
  // ---- October 2026 ----
  { month: '2026-10', day: 1,  category: 'housing',   amount: 1650.00, note: 'Rent — Maple Court flat' },
  { month: '2026-10', day: 3,  category: 'groceries', amount: 92.10,   note: 'Weekly shop — GreenMart' },
  { month: '2026-10', day: 4,  category: 'childcare', amount: 600.00,  note: 'Nursery — October' },
  { month: '2026-10', day: 6,  category: 'utilities', amount: 118.40,  note: 'Electricity & gas' },
  { month: '2026-10', day: 9,  category: 'groceries', amount: 84.60,   note: 'Weekly shop' },
  { month: '2026-10', day: 11, category: 'dining',    amount: 51.20,   note: 'Sunday lunch out' },
  { month: '2026-10', day: 14, category: 'transport', amount: 52.30,   note: 'Petrol + car wash' },
  { month: '2026-10', day: 16, category: 'groceries', amount: 77.85,   note: 'Weekly shop' },
  { month: '2026-10', day: 18, category: 'fun',       amount: 42.00,   note: 'Pumpkin picking' },
  { month: '2026-10', day: 21, category: 'health',    amount: 32.50,   note: 'Pharmacy' },
  { month: '2026-10', day: 23, category: 'groceries', amount: 90.40,   note: 'Weekly shop — GreenMart' },
  { month: '2026-10', day: 25, category: 'home',      amount: 48.90,   note: 'New bedsheets' },
  { month: '2026-10', day: 27, category: 'dining',    amount: 36.80,   note: 'Takeaway' },
  { month: '2026-10', day: 29, category: 'groceries', amount: 71.25,   note: 'Top-up shop' },
  { month: '2026-10', day: 31, category: 'savings',   amount: 1160.00, note: 'Moved to savings goals' },
  // ---- September 2026 ----
  { month: '2026-09', day: 1,  category: 'housing',   amount: 1650.00, note: 'Rent — Maple Court flat' },
  { month: '2026-09', day: 2,  category: 'groceries', amount: 88.30,   note: 'Weekly shop — GreenMart' },
  { month: '2026-09', day: 4,  category: 'childcare', amount: 600.00,  note: 'Nursery — September' },
  { month: '2026-09', day: 7,  category: 'utilities', amount: 104.60,  note: 'Electricity & gas' },
  { month: '2026-09', day: 10, category: 'groceries', amount: 79.90,   note: 'Weekly shop' },
  { month: '2026-09', day: 13, category: 'transport', amount: 47.80,   note: 'Petrol' },
  { month: '2026-09', day: 15, category: 'dining',    amount: 44.50,   note: 'Lunch out' },
  { month: '2026-09', day: 17, category: 'groceries', amount: 85.20,   note: 'Weekly shop' },
  { month: '2026-09', day: 20, category: 'fun',       amount: 28.00,   note: 'Zoo tickets' },
  { month: '2026-09', day: 24, category: 'groceries', amount: 82.75,   note: 'Weekly shop — GreenMart' },
  { month: '2026-09', day: 26, category: 'home',      amount: 63.40,   note: 'School shoes (4-year-old)' },
  { month: '2026-09', day: 28, category: 'health',    amount: 28.00,   note: 'Pharmacy' },
  { month: '2026-09', day: 30, category: 'savings',   amount: 1160.00, note: 'Moved to savings goals' },
];

// Savings goals: what the household is putting money aside for.
export const GOALS = [
  { id: 'emergency', name: 'Emergency fund', target: 10000, saved: 6400, note: 'Six months of essentials, for the month nobody plans for.' },
  { id: 'holiday',   name: 'Summer holiday', target: 2400,  saved: 950,  note: 'A week by the sea — train tickets, a cottage, ice creams.' },
  { id: 'washer',    name: 'New washing machine', target: 800, saved: 800, note: 'The old one rattles like a drum. Done — just waiting for delivery.' },
];

// The 50 / 30 / 20 rule, in plain words, for the Guide page.
export const RULE_503020 = [
  { kind: 'needs',   share: 50, blurb: 'Needs — rent, food, bills, transport, childcare. The things the household cannot skip.' },
  { kind: 'wants',   share: 30, blurb: 'Wants — eating out, films, new curtains. The fun that makes a budget worth keeping.' },
  { kind: 'savings', share: 20, blurb: 'Savings & extra debt payments — paying future-you first, before the month spends it.' },
];
