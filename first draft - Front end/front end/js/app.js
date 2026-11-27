

const state = {
  childId: null,
  child: null,
  periods: { sleep: 7, feeding: 7, nappies: 7, health: 14 },
};
const TABS = ['home', 'sleep', 'feeding', 'nappies', 'health', 'growth', 'report'];
const SELECTED_CHILD_KEY = 'child_tracker_selected_child'; // UI preference, not data

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const esc = escapeHtml;

function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.remove('hidden');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.add('hidden'), 2500);
}
function showModal(id) { $(id).classList.remove('hidden'); }
function hideModal(id) { $(id).classList.add('hidden'); }
function setDefaultsNow(form) {
  if (form.date && !form.date.value) form.date.value = todayString();
  if (form.time && !form.time.value) form.time.value = timeString();
}
function stat(label, value, sub = '') {
  return `<div class="stat"><div class="label">${esc(label)}</div><div class="value">${value}</div>${sub ? `<div class="sub">${sub}</div>` : ''}</div>`;
}
function emptyRow(text) { return `<div class="empty">${esc(text)}</div>`; }
function deleteBtn(table, id) { return `<button type="button" class="link" data-delete="${table}:${id}">Delete</button>`; }

/** Wire a form: collect values, call save(values), show errors, then refresh. */
function handleForm(form, save, { success = 'Saved', after } = {}) {
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const err = $('.form-error', form);
    err.textContent = '';
    try {
      const values = Object.fromEntries(new FormData(form).entries());
      await save(values, form);
      toast(success);
      if (after) after(form);
      await renderCurrent();
    } catch (ex) {
      if (ex instanceof ValidationError) err.textContent = ex.message;
      else { err.textContent = 'Something went wrong. Please try again.'; console.error(ex); }
    }
  });
}

/** Segmented 7 / 14 / 30 day buttons. */
function renderPeriodButtons() {
  $$('[data-period]').forEach((seg) => {
    const tab = seg.dataset.period;
    seg.innerHTML = [7, 14, 30].map((d) => `<button type="button" data-days="${d}" class="${state.periods[tab] === d ? 'on' : ''}">${d} days</button>`).join('');
  });
}
document.addEventListener('click', async (e) => {
  const periodBtn = e.target.closest('[data-period] button');
  if (periodBtn) {
    state.periods[periodBtn.parentElement.dataset.period] = Number(periodBtn.dataset.days);
    renderPeriodButtons();
    await renderCurrent();
    return;
  }
  const del = e.target.closest('[data-delete]');
  if (del) {
    const [table, id] = del.dataset.delete.split(':');
    if (confirm('Delete this record?')) {
      await api.deleteRecord(table, Number(id));
      toast('Deleted');
      await renderCurrent();
    }
    return;
  }
  const go = e.target.closest('[data-go]');
  if (go) location.hash = go.dataset.go;
});

/** Segmented toggles that set a hidden input (sleep type, feed kind). */
function wireToggle(segSel, form, inputName, onChange) {
  $$(`${segSel} button`).forEach((b) => b.addEventListener('click', () => {
    $$(`${segSel} button`).forEach((x) => x.classList.toggle('on', x === b));
    form[inputName].value = b.dataset.value;
    if (onChange) onChange(b.dataset.value);
  }));
}

// ---------------- Sign-in (fake) ----------------
function showWelcome() {
  $('#welcome').classList.remove('hidden');
  $('#app').classList.add('hidden');
}
async function enterApp() {
  $('#welcome').classList.add('hidden');
  $('#app').classList.remove('hidden');
  $('#user-name').textContent = temp_needtodo_thing_current_user();
  await refreshChildren();
  await renderCurrent();
}

// ---------------- Children ----------------
async function refreshChildren(preferId) {
  const children = await api.listChildren();
  const saved = Number(localStorage.getItem(SELECTED_CHILD_KEY));
  const wanted = preferId || state.childId || saved;
  state.child = children.find((c) => c.id === wanted) || children[0] || null;
  state.childId = state.child ? state.child.id : null;
  if (state.childId) localStorage.setItem(SELECTED_CHILD_KEY, String(state.childId));
  $('#child-select').innerHTML = children.map((c) => `<option value="${c.id}" ${c.id === state.childId ? 'selected' : ''}>${esc(c.name)}</option>`).join('');
  const none = !state.child;
  $('#no-children').classList.toggle('hidden', !none);
  $('#tabs').classList.toggle('hidden', none);
  $('#child-switch').style.visibility = none ? 'hidden' : 'visible';
}

// ---------------- Router ----------------
function currentTab() {
  const t = location.hash.replace('#', '');
  return TABS.includes(t) ? t : 'home';
}
async function renderCurrent() {
  if (!temp_needtodo_thing_current_user()) return;
  const tab = currentTab();
  $$('#tabs a').forEach((a) => a.classList.toggle('active', a.dataset.tab === tab));
  $$('.tab-panel').forEach((p) => p.classList.toggle('hidden', !state.child || p.dataset.panel !== tab));
  if (!state.child) return;
  await RENDER[tab]();
}
window.addEventListener('hashchange', renderCurrent);

// ---------------- HOME ----------------
async function renderHome() {
  const c = state.child, id = c.id, today = todayString(), yesterday = addDays(today, -1);
  $('#home-child-name').textContent = c.name;
  $('#home-child-meta').textContent = `${c.sex} · ${ageText(c.date_of_birth)} old · born ${ukDate(c.date_of_birth)}`;

  const [sleep, nappies, feeds, temps, plans, doses, growth] = await Promise.all([
    api.getSleep(id, yesterday, today), api.getNappies(id, today, today), api.getFeeding(id, today, today),
    api.getTemperatures(id, addDays(today, -6), today), api.getMedicationPlans(id),
    api.getMedicationDoses(id, addDays(today, -60), today), api.getGrowth(id),
  ]);
  const lastNight = sleep.filter((r) => r.sleep_type === 'night').pop();
  const napsToday = sleep.filter((r) => r.sleep_type === 'nap' && r.start_datetime.startsWith(today));
  const napMin = napsToday.reduce((s, r) => s + minutesBetween(r.start_datetime, r.end_datetime), 0);
  const milk = feeds.filter((f) => f.kind === 'milk').reduce((s, f) => s + f.amount_ml, 0);
  const solids = feeds.filter((f) => f.kind === 'solid');
  const ts = tempStats(temps);
  const g = growth[growth.length - 1];
  const nCounts = nappiesByDay(nappies, [today])[today];

  $('#home-next-dose').innerHTML = renderNextDoseBanners(plans, doses);
  $('#home-tiles').innerHTML = [
    tile('sleep', '🌙', 'Sleep', lastNight ? `Last night: ${formatDuration(minutesBetween(lastNight.start_datetime, lastNight.end_datetime))} (${lastNight.start_datetime.slice(11)}–${lastNight.end_datetime.slice(11)})` : 'No night sleep logged',
      `Naps today: ${napsToday.length} (${formatDuration(napMin)})`),
    tile('feeding', '🍼', 'Feeding', `Milk today: ${milk} ml`, solids.length ? `Solids: ${solids.length} meals, ${pct(mean(solids.map((s) => s.portion)))} eaten` : 'No solids logged today'),
    tile('nappies', '🧷', 'Nappies', `${nCounts.total} changes today`, `${nCounts.wet} wet · ${nCounts.soiled} soiled · ${nCounts.mixed} mixed · ${nCounts.dry} dry`),
    tile('health', '🌡️', 'Temperature', ts.latest ? `Latest: ${ts.latest.c.toFixed(1)} °C at ${shortDateTime(ts.latest.measured_at)}` : 'No readings this week',
      ts.feverReadings ? `${ts.feverReadings} high readings (38 °C+) this week` : 'No high readings this week'),
    tile('health', '💊', 'Medication', `${plans.filter((p) => !planStatus(p, doses).finished).length} active plan(s)`, `${doses.filter((d) => d.given_at.startsWith(today)).length} dose(s) given today`),
    tile('growth', '📏', 'Growth', g ? `${g.height_cm} cm · ${g.weight_kg} kg` : 'No measurements yet', g ? `Measured ${ukDate(g.measured_on)}` : 'Add this week\'s measurements'),
    tile('report', '📄', 'Daily report', 'View or download today\'s report', 'PDF for your doctor or nursery'),
  ].join('');
}
function tile(tab, icon, title, line1, line2) {
  return `<a class="tile" href="#${tab}"><div class="icon">${icon}</div><div class="title">${esc(title)}</div><div class="line">${esc(line1)}</div><div class="line">${esc(line2)}</div></a>`;
}
function renderNextDoseBanners(plans, doses) {
  return plans.map((p) => ({ p, s: planStatus(p, doses) })).filter((x) => !x.s.finished).map(({ p, s }) => `
    <div class="banner ${s.next.status === 'due' ? 'warn' : 'info'} next-dose">
      <div><strong>Next dose: ${esc(p.medicine)} ${p.amount} ${esc(p.unit)}</strong> for ${esc(p.reason)}<br>
        <span class="small">${shortDateTime(s.next.time)} · dose ${s.given + s.missed + 1} of ${s.total}${s.missed ? ` · <strong>${s.missed} missed</strong>` : ''}</span></div>
      <div class="countdown">${s.next.status === 'due' ? 'Due now' : countdownText(s.next.time)}</div>
    </div>`).join('');
}

// ---------------- SLEEP ----------------
async function renderSleep() {
  const id = state.childId, { from, to, days } = lastNDays(state.periods.sleep);
  const rows = await api.getSleep(id, from, to);
  const s = sleepStats(rows, days);
  $('#sleep-stats').innerHTML = [
    stat('Average total sleep', formatDuration(s.avgTotal), 'per day'),
    stat('Average night sleep', formatDuration(s.avgNight)),
    stat('Average naps', s.avgNaps == null ? '–' : round(s.avgNaps, 1), `${formatDuration(s.avgNap)} a day`),
    stat('Usual night-time sleep', s.nightWindow ? `${s.nightWindow.start}–${s.nightWindow.end}` : '–'),
    stat('Usual day-time nap', s.napWindow ? `${s.napWindow.start}–${s.napWindow.end}` : '–', 'median start and end'),
    stat('Longest night', formatDuration(s.longestNight)),
    stat('Bedtime consistency', s.bedtimeSpread == null ? '–' : `± ${Math.round(s.bedtimeSpread)} min`, s.bedtimeSpread != null && s.bedtimeSpread > 45 ? 'Varies a lot: a steady bedtime can help' : 'How much bedtime varies'),
  ].join('');

  // Past 5 days panel (from the design doc)
  const p5 = lastNDays(6).days.slice(0, 5).reverse();
  const p5rows = await api.getSleep(id, p5[p5.length - 1], p5[0]);
  const p5by = sleepByDay(p5rows, p5);
  $('#sleep-past5').innerHTML = p5.map((d, i) => stat(i === 0 ? 'Yesterday' : `${i + 1} days ago`, formatDuration(p5by[d].night), `Naps: ${p5by[d].naps} (${formatDuration(p5by[d].nap)})`)).join('');

  const by = sleepByDay(rows, days);
  drawChart($('#sleep-chart-hours'), {
    type: 'bar', stacked: true, unit: 'hours', labels: days.map(shortDay),
    series: [
      { name: 'Night', color: COLORS.night, values: days.map((d) => round(by[d].night / 60, 1)) },
      { name: 'Naps', color: COLORS.nap, values: days.map((d) => round(by[d].nap / 60, 1)) },
    ],
  });
  drawChart($('#sleep-chart-naps'), {
    type: 'bar', unit: 'naps', labels: days.map(shortDay),
    series: [{ name: 'Naps', color: COLORS.count, values: days.map((d) => by[d].naps) }],
  });
  const recent = rows.slice(-12).reverse();
  $('#sleep-list').innerHTML = recent.length ? `<table><thead><tr><th>Type</th><th>Start</th><th>End</th><th class="num">Duration</th><th></th></tr></thead><tbody>${
    recent.map((r) => `<tr><td>${r.sleep_type === 'nap' ? 'Nap' : 'Night'}</td><td>${shortDateTime(r.start_datetime)}</td><td>${shortDateTime(r.end_datetime)}</td><td class="num">${formatDuration(minutesBetween(r.start_datetime, r.end_datetime))}</td><td>${deleteBtn('sleep_records', r.id)}</td></tr>`).join('')
  }</tbody></table>` : emptyRow('No sleep logged in this period.');
}

// ---------------- FEEDING ----------------
async function renderFeeding() {
  const id = state.childId, { from, to, days } = lastNDays(state.periods.feeding);
  const months = ageInMonths(state.child.date_of_birth);
  $('#feed-age-hint').textContent = months < 6
    ? `${state.child.name} is ${ageText(state.child.date_of_birth)} old, so milk is the default. Solids are usually started at around 6 months.`
    : `${state.child.name} is ${ageText(state.child.date_of_birth)} old: log milk or solid meals.`;
  const rows = await api.getFeeding(id, from, to);
  const month = await api.getFeeding(id, addDays(todayString(), -29), todayString());
  const s = feedingStats(rows, days);
  const top = topFoods(month.filter((r) => r.kind === 'solid'), 5);

  $('#feeding-stats').innerHTML = [
    stat('Average milk', s.avgMilkPerDay == null ? '–' : `${Math.round(s.avgMilkPerDay)} ml`, 'per day'),
    stat('Feeds per day', s.avgFeedsPerDay == null ? '–' : round(s.avgFeedsPerDay, 1), 'milk and meals'),
    stat('Solids eaten', pct(s.avgSolidIntake), 'average portion'),
    ...Object.entries(s.milkTypes).map(([t, ml]) => stat(t, `${Math.round(ml / days.length)} ml`, 'per day on average')),
  ].join('');
  $('#feeding-meals').innerHTML = MEALS.filter((m) => s.meals[m].count).map((m) => stat(m[0].toUpperCase() + m.slice(1), pct(s.meals[m].avg), `${s.meals[m].count} meals`)).join('') || emptyRow('No solid meals in this period.');

  const by = feedingByDay(rows, days);
  drawChart($('#feeding-chart-milk'), { type: 'bar', unit: 'ml', labels: days.map(shortDay), series: [{ name: 'Milk', color: COLORS.milk, values: days.map((d) => by[d].milkMl) }] });
  drawChart($('#feeding-chart-solids'), {
    type: 'line', unit: '%', min: 0, max: 100, labels: days.map(shortDay), emptyText: 'No solid meals in this period.',
    series: [{ name: 'Average portion eaten', color: COLORS.solids, values: days.map((d) => (by[d].solidAvg == null ? null : Math.round(by[d].solidAvg * 100))) }],
  });
  $('#feeding-top-table').innerHTML = top.length ? `<table><thead><tr><th>#</th><th>Food</th><th class="num">Average amount</th><th class="num">Times</th></tr></thead><tbody>${
    top.map((f, i) => `<tr><td>${i + 1}</td><td>${esc(f.food)}</td><td class="num">${pct(f.avg)}</td><td class="num">${f.count}</td></tr>`).join('')
  }</tbody></table>${s.leastFoods.length ? `<p class="small muted" style="margin-top:.5rem">Least eaten this period: ${s.leastFoods.map((f) => `${esc(f.food)} (${pct(f.avg)})`).join(', ')}</p>` : ''}` : emptyRow('No solid meals logged in the last 30 days.');
  drawChart($('#feeding-chart-top'), { type: 'bar', allLabels: true, unit: '%', max: 100, labels: top.map((f) => f.food), emptyText: 'No solid meals logged in the last 30 days.', series: [{ name: 'Average eaten', color: COLORS.solids, values: top.map((f) => Math.round(f.avg * 100)) }] });

  const foodsSeen = [...new Set(month.filter((r) => r.kind === 'solid').map((r) => r.food))].sort();
  $('#food-suggestions').innerHTML = foodsSeen.map((f) => `<option value="${esc(f)}">`).join('');
  const today = rows.filter((r) => r.fed_at.startsWith(todayString())).reverse();
  $('#feeding-list').innerHTML = today.length ? `<table><thead><tr><th>Time</th><th>What</th><th class="num">Amount</th><th></th></tr></thead><tbody>${
    today.map((r) => `<tr><td>${r.fed_at.slice(11)}</td><td>${r.kind === 'milk' ? esc(r.milk_type) : `${esc(r.food)} <span class="muted">(${r.meal})</span>`}</td><td class="num">${r.kind === 'milk' ? `${r.amount_ml} ml` : PORTIONS[r.portion]}</td><td>${deleteBtn('feeding_records', r.id)}</td></tr>`).join('')
  }</tbody></table>` : emptyRow('Nothing logged today yet.');
}

// ---------------- NAPPIES ----------------
async function renderNappies() {
  const id = state.childId, { from, to, days } = lastNDays(state.periods.nappies);
  const rows = await api.getNappies(id, from, to);
  const s = nappyStats(rows, days);
  const today = rows.filter((r) => r.changed_at.startsWith(todayString())).reverse();
  $('#nappy-today').innerHTML = today.length ? `<table><tbody>${today.map((r) => `<tr><td>${r.changed_at.slice(11)}</td><td><span class="pill ${r.nappy_type}">${r.nappy_type}</span></td><td>${deleteBtn('nappy_records', r.id)}</td></tr>`).join('')}</tbody></table>` : emptyRow('No changes logged today.');
  $('#nappy-stats').innerHTML = [
    stat('Changes per day', s.avgTotal == null ? '–' : round(s.avgTotal, 1), 'average'),
    stat('Wet per day', s.wetPerDay == null ? '–' : round(s.wetPerDay, 1), 'wet + mixed'),
    stat('Poo per day', s.pooPerDay == null ? '–' : round(s.pooPerDay, 1), 'soiled + mixed'),
    stat('Dry nappies', s.avgDry == null ? '–' : round(s.avgDry, 1), 'per day'),
    stat('Last poo', s.lastPoo ? shortDateTime(s.lastPoo) : '–', s.hoursSinceLastPoo != null ? `${formatDuration(s.hoursSinceLastPoo * 60)} ago` : ''),
  ].join('');
  const notes = [];
  if (s.wetPerDay != null && s.wetPerDay < 6 && ageInMonths(state.child.date_of_birth) < 12) notes.push('Fewer than 6 wet nappies a day on average. Fewer wet nappies can be a sign a baby needs more fluids: speak to your health visitor if it continues.');
  if (s.hoursSinceLastPoo != null && s.hoursSinceLastPoo > 72) notes.push('No poo nappy logged for over 3 days.');
  $('#nappy-notes').innerHTML = notes.map((n) => `<div class="banner warn" style="margin:.75rem 0 0">${esc(n)}</div>`).join('');
  const by = nappiesByDay(rows, days);
  drawChart($('#nappy-chart'), {
    type: 'bar', stacked: true, unit: 'changes', labels: days.map(shortDay),
    series: ['wet', 'soiled', 'mixed', 'dry'].map((t) => ({ name: t[0].toUpperCase() + t.slice(1), color: COLORS[t], values: days.map((d) => by[d][t]) })),
  });
}

// ---------------- HEALTH ----------------
async function renderHealth() {
  const id = state.childId, { from, to } = lastNDays(state.periods.health);
  const [temps, doses, plans, allDoses] = await Promise.all([
    api.getTemperatures(id, from, to), api.getMedicationDoses(id, from, to), api.getMedicationPlans(id),
    api.getMedicationDoses(id, addDays(todayString(), -90), todayString()),
  ]);

  // Plans with next dose + schedule
  $('#health-plans').innerHTML = plans.length ? plans.slice().reverse().map((p) => {
    const s = planStatus(p, allDoses);
    const slotHtml = s.slots.map((sl) => `<span class="pill ${sl.status === 'given' ? 'ok' : sl.status}" title="${sl.status}">${shortDateTime(sl.time)}${sl.status === 'given' ? ' ✓' : sl.status === 'missed' ? ' missed' : sl.status === 'due' ? ' due' : ''}</span>`).join(' ');
    const nextBtn = s.next ? `<button type="button" data-give-plan="${p.id}">Log this dose now</button>` : '';
    return `<div class="card" style="margin-bottom:1rem">
      <div class="next-dose">
        <div><h2 style="margin:0">${esc(p.medicine)} ${p.amount} ${esc(p.unit)} for ${esc(p.reason)}</h2>
          <div class="small muted">${p.times_per_day} times a day, ${p.hours_apart} hours apart, for ${p.days} days · ${s.given} given, ${s.missed} missed, ${s.total} in total</div></div>
        <div style="text-align:right">${s.next ? `<div class="small muted">Next dose ${shortDateTime(s.next.time)}</div><div class="countdown">${s.next.status === 'due' ? 'Due now' : countdownText(s.next.time)}</div>` : '<span class="pill ok">Course finished</span>'}</div>
      </div>
      <div style="margin:.6rem 0;display:flex;flex-wrap:wrap;gap:.3rem">${slotHtml}</div>${nextBtn}
    </div>`;
  }).join('') : '';
  $$('[data-give-plan]').forEach((b) => b.addEventListener('click', async () => {
    const p = plans.find((x) => x.id === Number(b.dataset.givePlan));
    await api.saveMedicationDose({ childId: id, givenAt: nowString(), medicine: p.medicine, reason: p.reason, amount: p.amount, unit: p.unit, planId: p.id });
    toast(`${p.medicine} dose logged`);
    await renderCurrent();
  }));
  const planSelect = $('#dose-form').planId;
  const chosen = planSelect.value;
  planSelect.innerHTML = '<option value="">No plan</option>' + plans.filter((p) => !planStatus(p, allDoses).finished).map((p) => `<option value="${p.id}">${esc(p.medicine)} for ${esc(p.reason)}</option>`).join('');
  planSelect.value = chosen;

  const ts = tempStats(temps);
  $('#temp-stats').innerHTML = [
    stat('Latest', ts.latest ? `${ts.latest.c.toFixed(1)} °C` : '–', ts.latest ? shortDateTime(ts.latest.measured_at) : ''),
    stat('Highest', ts.highest ? `${ts.highest.c.toFixed(1)} °C` : '–', ts.highest ? shortDateTime(ts.highest.measured_at) : ''),
    stat('Readings', ts.count, `${ts.feverReadings} at 38 °C or above`),
  ].join('');
  drawChart($('#temp-chart'), {
    type: 'line', unit: '°C', min: 35, max: 41, height: 260, labels: temps.map((r) => shortDateTime(r.measured_at)),
    refLine: { value: FEVER_C, label: 'High temperature 38 °C' }, emptyText: 'No temperatures logged in this period.',
    series: [{ name: 'Temperature', color: COLORS.temp, values: temps.map((r) => round(toCelsius(r.temperature, r.unit), 1)) }],
  });
  const withGaps = doseGaps(doses).reverse();
  $('#dose-list').innerHTML = withGaps.length ? `<table><thead><tr><th>When</th><th>Medicine</th><th>For</th><th class="num">Amount</th><th class="num">Hours since last</th><th></th></tr></thead><tbody>${
    withGaps.map((d) => `<tr><td>${shortDateTime(d.given_at)}</td><td>${esc(d.medicine)}${d.plan_id ? ' <span class="pill">plan</span>' : ''}</td><td>${esc(d.reason)}</td><td class="num">${d.amount} ${esc(d.unit)}</td><td class="num">${d.hoursSincePrevious == null ? '–' : round(d.hoursSincePrevious, 1)}</td><td>${deleteBtn('medication_doses', d.id)}</td></tr>`).join('')
  }</tbody></table>` : emptyRow('No medication given in this period.');
}

// ---------------- GROWTH ----------------
async function renderGrowth() {
  const c = state.child, rows = await api.getGrowth(c.id);
  const last = rows[rows.length - 1], prev = rows[rows.length - 2];
  const ageAt = (d) => ageInMonths(c.date_of_birth, parseDate(d));
  $('#growth-last').innerHTML = last ? [
    stat('Height', `${last.height_cm} cm`, prev ? `${last.height_cm - prev.height_cm >= 0 ? '+' : ''}${round(last.height_cm - prev.height_cm, 1)} cm since ${ukDate(prev.measured_on)}` : `Measured ${ukDate(last.measured_on)}`),
    stat('Weight', `${last.weight_kg} kg`, prev ? `${last.weight_kg - prev.weight_kg >= 0 ? '+' : ''}${round(last.weight_kg - prev.weight_kg, 2)} kg since ${ukDate(prev.measured_on)}` : `Measured ${ukDate(last.measured_on)}`),
    stat('Weight percentile <span class="demo-badge">Demo</span>', `${temp_needtodo_thing_estimate_percentile(c.sex, ageAt(last.measured_on), last.weight_kg)}th`, 'rough estimate, not WHO data'),
    stat('Growth rate', rows.length >= 2 ? `${round(((last.weight_kg - rows[0].weight_kg) * 1000) / Math.max(1, (parseDate(last.measured_on) - parseDate(rows[0].measured_on)) / (7 * DAY_MS)), 0)} g/week` : '–', 'weight, over all entries'),
  ].join('') : emptyRow('No measurements yet.');
  const labels = rows.map((r) => ukDate(r.measured_on).slice(0, 5));
  const hs = rows.map((r) => r.height_cm), ws = rows.map((r) => r.weight_kg);
  drawChart($('#growth-chart-height'), { type: 'line', unit: 'cm', labels, min: hs.length ? Math.floor(Math.min(...hs) - 1) : 0, emptyText: 'No measurements yet.', series: [{ name: 'Height', color: COLORS.height, values: hs }] });
  drawChart($('#growth-chart-weight'), { type: 'line', unit: 'kg', labels, min: ws.length ? Math.floor(Math.min(...ws) - 0.5) : 0, emptyText: 'No measurements yet.', series: [{ name: 'Weight', color: COLORS.weight, values: ws }] });
  $('#growth-list').innerHTML = rows.length ? `<table><thead><tr><th>Date</th><th>Age</th><th class="num">Height</th><th class="num">Weight</th><th></th></tr></thead><tbody>${
    rows.slice().reverse().map((r) => `<tr><td>${ukDate(r.measured_on)}</td><td>${ageText(c.date_of_birth, parseDate(r.measured_on))}</td><td class="num">${r.height_cm} cm</td><td class="num">${r.weight_kg} kg</td><td>${deleteBtn('growth_records', r.id)}</td></tr>`).join('')
  }</tbody></table>` : emptyRow('No measurements yet.');
}

// ---------------- DAILY REPORT ----------------
async function renderReport() {
  const input = $('#report-date');
  if (!input.value) input.value = todayString();
  const day = input.value, c = state.child, id = c.id;
  const [sleep, feeds, nappies, temps, doses] = await Promise.all([
    api.getSleep(id, addDays(day, -1), day), api.getFeeding(id, day, day), api.getNappies(id, day, day),
    api.getTemperatures(id, day, day), api.getMedicationDoses(id, day, day),
  ]);
  const daySleep = sleep.filter((r) => r.start_datetime.startsWith(day) || r.end_datetime.startsWith(day));
  const naps = daySleep.filter((r) => r.sleep_type === 'nap');
  const nights = daySleep.filter((r) => r.sleep_type === 'night');
  const meals = feeds.filter((f) => f.kind === 'solid');
  const milk = feeds.filter((f) => f.kind === 'milk');
  const n = nappiesByDay(nappies, [day])[day];
  const list = (items, empty) => (items.length ? `<ul>${items.map((x) => `<li>${x}</li>`).join('')}</ul>` : `<p class="muted">${empty}</p>`);
  const cap = (s) => s[0].toUpperCase() + s.slice(1);

  $('#report-body').innerHTML = `
    <h1>Daily report</h1>
    <p><strong>Name:</strong> ${esc(c.name)} &nbsp; <strong>Age:</strong> ${ageText(c.date_of_birth, parseDate(day))} &nbsp; <strong>Date:</strong> ${ukDate(day)}</p>
    <h2>Meals</h2>
    ${list(meals.map((m) => `${cap(m.meal)} at ${m.fed_at.slice(11)}: ${esc(m.food)}, ${PORTIONS[m.portion].toLowerCase()} of the portion`), 'No solid meals logged.')}
    <h2>Milk</h2>
    ${list(milk.map((m) => `${m.fed_at.slice(11)}: ${esc(m.milk_type)}, ${m.amount_ml} ml`), 'No milk feeds logged.')}
    ${milk.length ? `<p><strong>Total milk:</strong> ${milk.reduce((s, m) => s + m.amount_ml, 0)} ml</p>` : ''}
    <h2>Sleep</h2>
    ${list([
      ...nights.map((r) => `Night: ${shortDateTime(r.start_datetime)} to ${shortDateTime(r.end_datetime)} (${formatDuration(minutesBetween(r.start_datetime, r.end_datetime))})`),
      ...naps.map((r) => `Nap: ${r.start_datetime.slice(11)} to ${r.end_datetime.slice(11)} (${formatDuration(minutesBetween(r.start_datetime, r.end_datetime))})`),
    ], 'No sleep logged.')}
    ${naps.length ? `<p><strong>Total nap time:</strong> ${formatDuration(naps.reduce((s, r) => s + minutesBetween(r.start_datetime, r.end_datetime), 0))} across ${naps.length} nap(s)</p>` : ''}
    <h2>Nappies</h2>
    ${n.total ? `<p>${n.total} changes: ${n.wet} wet, ${n.soiled} soiled, ${n.mixed} mixed, ${n.dry} dry.</p>${list(nappies.map((r) => `${r.changed_at.slice(11)}: ${r.nappy_type}`), '')}` : '<p class="muted">No nappy changes logged.</p>'}
    <h2>Temperature</h2>
    ${list(temps.map((t) => `${t.measured_at.slice(11)}: ${t.temperature} °${t.unit}${t.unit === 'F' ? ` (${toCelsius(t.temperature, 'F').toFixed(1)} °C)` : ''}${toCelsius(t.temperature, t.unit) >= FEVER_C ? ' <span class="pill fever">high</span>' : ''}`), 'No temperatures taken.')}
    <h2>Medication</h2>
    ${list(doses.map((d) => `${d.given_at.slice(11)}: ${esc(d.medicine)} ${d.amount} ${esc(d.unit)} for ${esc(d.reason)}`), 'No medication given.')}
    <p class="small muted" style="margin-top:1.5rem">Generated by Child Tracker on ${ukDate(todayString())} at ${timeString()}.</p>`;
}

const RENDER = { home: renderHome, sleep: renderSleep, feeding: renderFeeding, nappies: renderNappies, health: renderHealth, growth: renderGrowth, report: renderReport };


function temp_needtodo_thing_print_report_as_pdf() {
  const old = document.title;
  document.title = `Daily report - ${state.child.name} - ${$('#report-date').value}`;
  window.print();
  document.title = old;
}

// ---------------- Wire up forms ----------------
function wireForms() {
  // Sign in (fake)
  $('#sign-in-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = e.target.name.value.trim();
    if (!name) { $('.form-error', e.target).textContent = 'Enter your name.'; return; }
    temp_needtodo_thing_sign_in(name);
    await enterApp();
  });
  $('#sign-out').addEventListener('click', () => { temp_needtodo_thing_sign_out(); showWelcome(); });

  // Children
  const openAdd = () => { $('#child-form').reset(); $('.form-error', $('#child-form')).textContent = ''; showModal('#add-child-modal'); $('#child-form').name.focus(); };
  $('#open-add-child').addEventListener('click', openAdd);
  $('#big-add-child').addEventListener('click', openAdd);
  $('#add-another-yes').addEventListener('click', () => { hideModal('#another-child-modal'); openAdd(); });
  $$('[data-close]').forEach((b) => b.addEventListener('click', () => b.closest('.modal-backdrop').classList.add('hidden')));
  $('#child-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target, err = $('.form-error', f);
    err.textContent = '';
    try {
      const height = f.heightCm.value ? Number(f.heightCm.value) : null;
      const weight = f.weightKg.value ? Number(f.weightKg.value) : null;
      if ((height == null) !== (weight == null)) throw new ValidationError('Enter both height and weight, or leave both empty.');
      if (height != null) validate.growth({ childId: 1, measuredOn: todayString(), heightCm: height, weightKg: weight });
      const newId = await api.saveChild({ name: f.name.value, sex: f.sex.value, dateOfBirth: f.dateOfBirth.value });
      // children has no height/weight columns, so they become the first growth entry.
      if (height != null) await api.saveGrowth({ childId: newId, measuredOn: todayString(), heightCm: height, weightKg: weight });
      hideModal('#add-child-modal');
      await refreshChildren(newId);
      location.hash = '#home';
      await renderCurrent();
      toast(`${f.name.value.trim()} added`);
      showModal('#another-child-modal');
    } catch (ex) {
      err.textContent = ex instanceof ValidationError ? ex.message : 'Could not save the child.';
      if (!(ex instanceof ValidationError)) console.error(ex);
    }
  });
  $('#child-select').addEventListener('change', async (e) => {
    await refreshChildren(Number(e.target.value));
    await renderCurrent();
  });
  $('#delete-child').addEventListener('click', async () => {
    if (!confirm(`Delete ${state.child.name} and all their records? This cannot be undone.`)) return;
    await api.deleteChild(state.childId);
    state.childId = null;
    localStorage.removeItem(SELECTED_CHILD_KEY);
    await refreshChildren();
    await renderCurrent();
  });
  const loadDemo = async () => {
    const id = temp_needtodo_thing_load_demo_data();
    await refreshChildren(id);
    location.hash = '#home';
    await renderCurrent();
    toast('Demo data loaded: Alex and Maya');
  };
  $('#load-demo').addEventListener('click', loadDemo);
  $('#load-demo-empty').addEventListener('click', loadDemo);

  // Sleep
  const sleepForm = $('#sleep-form');
  wireToggle('#sleep-type-seg', sleepForm, 'sleepType');
  handleForm(sleepForm, async (v) => {
    if (!v.date || !v.start || !v.end) throw new ValidationError('Enter the date, sleep time and wake-up time.');
    if (v.start === v.end) throw new ValidationError('Start and end times must differ.');
    // Same rule as sleep_input.py: an end time earlier than the start means the next day.
    const endDate = v.end < v.start ? addDays(v.date, 1) : v.date;
    await api.saveSleep({ childId: state.childId, start: joinDateTime(v.date, v.start), end: joinDateTime(endDate, v.end), sleepType: v.sleepType });
  }, { success: 'Sleep saved', after: (f) => { f.start.value = ''; f.end.value = ''; } });

  // Feeding
  const feedForm = $('#feeding-form');
  wireToggle('#feed-kind-seg', feedForm, 'kind', (kind) => {
    $$('[data-kind]', feedForm).forEach((el) => el.classList.toggle('hidden', el.dataset.kind !== kind));
  });
  handleForm(feedForm, async (v) => {
    await api.saveFeeding({
      childId: state.childId, fedAt: joinDateTime(v.date, v.time), kind: v.kind,
      milkType: v.milkType, amountMl: v.amountMl === '' ? NaN : Number(v.amountMl),
      food: v.food, portion: Number(v.portion), meal: v.meal,
    });
  }, { success: 'Feed saved', after: (f) => { f.amountMl.value = ''; f.food.value = ''; f.time.value = timeString(); } });

  // Nappies
  handleForm($('#nappy-form'), async (v) => {
    await api.saveNappy({ childId: state.childId, changedAt: joinDateTime(v.date, v.time), nappyType: v.nappyType });
  }, { success: 'Nappy change saved', after: (f) => { f.time.value = timeString(); } });

  // Temperature
  handleForm($('#temp-form'), async (v) => {
    await api.saveTemperature({ childId: state.childId, measuredAt: joinDateTime(v.date, v.time), temperature: v.temperature === '' ? NaN : Number(v.temperature), unit: v.unit });
  }, { success: 'Temperature saved', after: (f) => { f.temperature.value = ''; } });

  // Medication dose
  handleForm($('#dose-form'), async (v) => {
    await api.saveMedicationDose({ childId: state.childId, givenAt: joinDateTime(v.date, v.time), medicine: v.medicine, reason: v.reason, amount: v.amount === '' ? NaN : Number(v.amount), unit: v.unit, planId: v.planId ? Number(v.planId) : null });
  }, { success: 'Dose saved', after: (f) => { f.medicine.value = ''; f.reason.value = ''; f.amount.value = ''; f.planId.value = ''; } });

  // Medication plan
  handleForm($('#plan-form'), async (v) => {
    await api.saveMedicationPlan({
      childId: state.childId, medicine: v.medicine, reason: v.reason, amount: Number(v.amount), unit: v.unit,
      startAt: joinDateTime(v.date, v.time), timesPerDay: Number(v.timesPerDay), hoursApart: Number(v.hoursApart), days: Number(v.days),
    });
  }, { success: 'Medication plan saved', after: (f) => { f.medicine.value = ''; f.reason.value = ''; $('#plan-details').open = false; } });

  // Growth (once a week, per the design doc)
  handleForm($('#growth-form'), async (v) => {
    const rows = await api.getGrowth(state.childId);
    const last = rows[rows.length - 1];
    if (last && v.date && Math.abs(parseDate(v.date) - parseDate(last.measured_on)) < 7 * DAY_MS) {
      throw new ValidationError(`Growth is recorded weekly. The last entry was ${ukDate(last.measured_on)}; the next can be on or after ${ukDate(addDays(last.measured_on, 7))}.`);
    }
    await api.saveGrowth({ childId: state.childId, measuredOn: v.date, heightCm: v.heightCm === '' ? NaN : Number(v.heightCm), weightKg: v.weightKg === '' ? NaN : Number(v.weightKg) });
  }, { success: 'Measurements saved', after: (f) => { f.heightCm.value = ''; f.weightKg.value = ''; } });

  // Report
  $('#report-date').addEventListener('change', renderReport);
  $('#report-pdf').addEventListener('click', temp_needtodo_thing_print_report_as_pdf);

  // Default dates and times on every form
  $$('form').forEach(setDefaultsNow);
}


(async function start() {
  wireForms();
  renderPeriodButtons();
  // Keep "next dose" countdowns fresh.
  setInterval(() => { if (['home', 'health'].includes(currentTab()) && state.child) renderCurrent(); }, 60000);
  if (temp_needtodo_thing_current_user()) await enterApp(); else showWelcome();
})();
