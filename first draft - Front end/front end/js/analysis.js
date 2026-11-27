
const DAY_MS = 24 * 60 * 60 * 1000;

function todayString() { return toDateString(new Date()); }
function nowString() { return toDateTimeString(new Date()); }
function timeString(d = new Date()) { return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`; }


function daysBetween(from, to) {
  const out = [];
  const d = parseDate(from);
  const end = parseDate(to);
  while (d <= end) { out.push(toDateString(d)); d.setDate(d.getDate() + 1); }
  return out;
}

function lastNDays(n) {
  const to = new Date();
  const from = new Date(to.getFullYear(), to.getMonth(), to.getDate() - (n - 1));
  return { from: toDateString(from), to: toDateString(to), days: daysBetween(toDateString(from), toDateString(to)) };
}
function addDays(dateStr, n) { const d = parseDate(dateStr); d.setDate(d.getDate() + n); return toDateString(d); }
function shortDay(dateStr) {
  const d = parseDate(dateStr);
  return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric' });
}
function longDate(dateStr) {
  const d = parseDate(dateStr);
  return d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}
function ukDate(dateStr) { const [y, m, d] = dateStr.split('-'); return `${d}/${m}/${y}`; }
function shortDateTime(dt) {
  const d = parseDateTime(dt);
  return `${d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} ${dt.slice(11)}`;
}
function minutesBetween(a, b) { return Math.round((parseDateTime(b) - parseDateTime(a)) / 60000); }
function formatDuration(min) {
  if (min == null || Number.isNaN(min)) return '–';
  const h = Math.floor(min / 60), m = Math.round(min % 60);
  return h ? (m ? `${h}h ${m}m` : `${h}h`) : `${m}m`;
}
function minutesToClock(min) { const m = ((Math.round(min) % 1440) + 1440) % 1440; return `${pad2(Math.floor(m / 60))}:${pad2(m % 60)}`; }
function clockToMinutes(hhmm) { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; }
function mean(xs) { return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null; }
function median(xs) {
  if (!xs.length) return null;
  const s = xs.slice().sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}
function stdDev(xs) {
  if (xs.length < 2) return null;
  const m = mean(xs);
  return Math.sqrt(mean(xs.map((x) => (x - m) ** 2)));
}
function round(x, dp = 1) { return x == null ? null : Math.round(x * 10 ** dp) / 10 ** dp; }
function pct(x) { return x == null ? '–' : `${Math.round(x * 100)}%`; }

/** Age as "10 months" or "2 years 3 months". */
function ageText(dob, at = new Date()) {
  const months = ageInMonths(dob, at);
  if (months < 1) {
    const days = Math.floor((at - parseDate(dob)) / DAY_MS);
    return `${days} day${days === 1 ? '' : 's'}`;
  }
  if (months < 24) return `${months} month${months === 1 ? '' : 's'}`;
  const y = Math.floor(months / 12), m = months % 12;
  return `${y} years${m ? ` ${m} month${m === 1 ? '' : 's'}` : ''}`;
}
function ageInMonths(dob, at = new Date()) {
  const d = parseDate(dob);
  let months = (at.getFullYear() - d.getFullYear()) * 12 + (at.getMonth() - d.getMonth());
  if (at.getDate() < d.getDate()) months -= 1;
  return Math.max(0, months);
}


function sleepByDay(rows, days) {
  const out = Object.fromEntries(days.map((d) => [d, { night: 0, nap: 0, naps: 0 }]));
  for (const r of rows) {
    const day = r.start_datetime.slice(0, 10);
    if (!out[day]) continue;
    const min = minutesBetween(r.start_datetime, r.end_datetime);
    if (r.sleep_type === 'nap') { out[day].nap += min; out[day].naps += 1; } else { out[day].night += min; }
  }
  return out;
}

function usualWindow(rows, type) {
  const list = rows.filter((r) => r.sleep_type === type);
  if (list.length < 2) return null;
  // Night sleep crosses midnight: count early-morning starts as "after midnight" so 23:30 and 00:15 average sensibly.
  const shift = (m) => (type === 'night' && m < 12 * 60 ? m + 1440 : m);
  const starts = list.map((r) => shift(clockToMinutes(r.start_datetime.slice(11))));
  const ends = list.map((r) => clockToMinutes(r.end_datetime.slice(11)));
  return { start: minutesToClock(median(starts)), end: minutesToClock(median(ends)), count: list.length };
}
function sleepStats(rows, days) {
  const byDay = sleepByDay(rows, days);
  const withData = days.filter((d) => byDay[d].night + byDay[d].nap > 0);
  const totals = withData.map((d) => byDay[d].night + byDay[d].nap);
  const nights = rows.filter((r) => r.sleep_type === 'night');
  const nightLengths = nights.map((r) => minutesBetween(r.start_datetime, r.end_datetime));
  const bedtimes = nights.map((r) => { const m = clockToMinutes(r.start_datetime.slice(11)); return m < 720 ? m + 1440 : m; });
  return {
    daysLogged: withData.length,
    avgTotal: mean(totals),
    avgNight: mean(withData.map((d) => byDay[d].night)),
    avgNap: mean(withData.map((d) => byDay[d].nap)),
    avgNaps: mean(withData.map((d) => byDay[d].naps)),
    longestNight: nightLengths.length ? Math.max(...nightLengths) : null,
    bedtimeSpread: stdDev(bedtimes),
    napWindow: usualWindow(rows, 'nap'),
    nightWindow: usualWindow(rows, 'night'),
  };
}

// ---------------- Feeding ----------------
function feedingByDay(rows, days) {
  const out = Object.fromEntries(days.map((d) => [d, { milkMl: 0, feeds: 0, portions: [] }]));
  for (const r of rows) {
    const day = r.fed_at.slice(0, 10);
    if (!out[day]) continue;
    out[day].feeds += 1;
    if (r.kind === 'milk') out[day].milkMl += r.amount_ml; else out[day].portions.push(r.portion);
  }
  for (const d of days) out[d].solidAvg = mean(out[d].portions);
  return out;
}
function feedingStats(rows, days) {
  const byDay = feedingByDay(rows, days);
  const milkDays = days.filter((d) => byDay[d].milkMl > 0);
  const solidDays = days.filter((d) => byDay[d].solidAvg != null);
  const solids = rows.filter((r) => r.kind === 'solid');
  const meals = {};
  for (const meal of MEALS) {
    const xs = solids.filter((r) => r.meal === meal).map((r) => r.portion);
    meals[meal] = { avg: mean(xs), count: xs.length };
  }
  const milkTypes = {};
  for (const r of rows.filter((x) => x.kind === 'milk')) milkTypes[r.milk_type] = (milkTypes[r.milk_type] || 0) + r.amount_ml;
  return {
    avgMilkPerDay: mean(milkDays.map((d) => byDay[d].milkMl)),
    avgFeedsPerDay: mean(days.filter((d) => byDay[d].feeds > 0).map((d) => byDay[d].feeds)),
    avgSolidIntake: mean(solidDays.map((d) => byDay[d].solidAvg)),
    meals,
    milkTypes,
    topFoods: topFoods(solids, 5),
    leastFoods: topFoods(solids, 100).filter((f) => f.count >= 2).slice(-3).reverse(),
  };
}

function topFoods(solidRows, n = 5) {
  const groups = {};
  for (const r of solidRows) {
    const key = r.food.trim().toLowerCase();
    groups[key] = groups[key] || { food: r.food.trim(), portions: [] };
    groups[key].portions.push(r.portion);
  }
  return Object.values(groups)
    .map((g) => ({ food: g.food, avg: mean(g.portions), count: g.portions.length }))
    .sort((a, b) => b.avg - a.avg || b.count - a.count || a.food.localeCompare(b.food))
    .slice(0, n);
}

//  Nappies 
function nappiesByDay(rows, days) {
  const out = Object.fromEntries(days.map((d) => [d, { wet: 0, soiled: 0, mixed: 0, dry: 0, total: 0 }]));
  for (const r of rows) {
    const day = r.changed_at.slice(0, 10);
    if (!out[day]) continue;
    out[day][r.nappy_type] += 1;
    out[day].total += 1;
  }
  return out;
}
function nappyStats(rows, days) {
  const byDay = nappiesByDay(rows, days);
  const logged = days.filter((d) => byDay[d].total > 0);
  // Today is still in progress, so averages use completed days when there are any.
  const complete = logged.filter((d) => d !== todayString());
  const basis = complete.length ? complete : logged;
  const avg = (k) => mean(basis.map((d) => byDay[d][k]));
  const lastPoo = rows.filter((r) => r.nappy_type === 'soiled' || r.nappy_type === 'mixed').map((r) => r.changed_at).sort().pop() || null;
  const wetPerDay = mean(basis.map((d) => byDay[d].wet + byDay[d].mixed));
  const pooPerDay = mean(basis.map((d) => byDay[d].soiled + byDay[d].mixed));
  return {
    daysLogged: logged.length,
    avgTotal: avg('total'),
    avgWet: avg('wet'), avgSoiled: avg('soiled'), avgMixed: avg('mixed'), avgDry: avg('dry'),
    wetPerDay, pooPerDay,
    lastPoo,
    hoursSinceLastPoo: lastPoo ? (Date.now() - parseDateTime(lastPoo)) / 3600000 : null,
  };
}

// ---------------- Temperature ----------------
const FEVER_C = 38.0;
function toCelsius(value, unit) { return unit === 'F' ? (value - 32) * 5 / 9 : value; }
function tempStats(rows) {
  const cs = rows.map((r) => ({ ...r, c: toCelsius(r.temperature, r.unit) }));
  const latest = cs[cs.length - 1] || null;
  const highest = cs.reduce((m, r) => (!m || r.c > m.c ? r : m), null);
  return { count: cs.length, latest, highest, feverReadings: cs.filter((r) => r.c >= FEVER_C).length };
}

// ---------------- Medication ----------------
/** Every scheduled dose time for a plan, as YYYY-MM-DD HH:MM strings. */
function planSchedule(plan) {
  const start = parseDateTime(plan.start_at);
  const times = [];
  for (let day = 0; day < plan.days; day++) {
    for (let k = 0; k < plan.times_per_day; k++) {
      const t = new Date(start.getTime() + day * DAY_MS + k * plan.hours_apart * 3600000);
      times.push(toDateTimeString(t));
    }
  }
  return times;
}
function planStatus(plan, doses, now = new Date()) {
  const windowMin = Math.min(120, (plan.hours_apart * 60) / 2);
  const planDoses = doses.filter((d) => d.plan_id === plan.id).map((d) => d.given_at).sort();
  const used = new Set();
  const slots = planSchedule(plan).map((t) => {
    const tMs = parseDateTime(t).getTime();
    const match = planDoses.find((g) => !used.has(g) && Math.abs(parseDateTime(g).getTime() - tMs) <= windowMin * 60000);
    if (match) { used.add(match); return { time: t, status: 'given', givenAt: match }; }
    if (now.getTime() > tMs + windowMin * 60000) return { time: t, status: 'missed' };
    if (now.getTime() >= tMs - windowMin * 60000) return { time: t, status: 'due' };
    return { time: t, status: 'upcoming' };
  });
  const next = slots.find((s) => s.status === 'due' || s.status === 'upcoming') || null;
  return {
    slots,
    next,
    given: slots.filter((s) => s.status === 'given').length,
    missed: slots.filter((s) => s.status === 'missed').length,
    total: slots.length,
    finished: !next,
  };
}
/** Adds hoursSincePrevious to each dose (same medicine), to spot gaps or doses given too close together. */
function doseGaps(doses) {
  const last = {};
  return doses.slice().sort((a, b) => a.given_at.localeCompare(b.given_at)).map((d) => {
    const key = d.medicine.toLowerCase();
    const gap = last[key] ? minutesBetween(last[key], d.given_at) / 60 : null;
    last[key] = d.given_at;
    return { ...d, hoursSincePrevious: gap };
  });
}
function countdownText(targetDt, now = new Date()) {
  const diff = Math.round((parseDateTime(targetDt) - now) / 60000);
  if (diff <= 0) return 'due now';
  return `in ${formatDuration(diff)}`;
}
