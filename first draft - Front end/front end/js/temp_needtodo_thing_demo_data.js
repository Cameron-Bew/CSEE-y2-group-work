
function temp_needtodo_thing_random(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

function temp_needtodo_thing_load_demo_data() {
  const rand = temp_needtodo_thing_random(20261125);
  const between = (a, b) => a + rand() * (b - a);
  const pick = (xs) => xs[Math.floor(rand() * xs.length)];
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const at = (daysAgo, hhmm, plusMin = 0) => {
    const [h, m] = hhmm.split(':').map(Number);
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - daysAgo, h, m + Math.round(plusMin));
    return d;
  };
  const past = (d) => d.getTime() <= now.getTime();
  const fmt = (d) => toDateTimeString(d);

  const db = temp_needtodo_thing_load();
  const add = (table, row, rule) => {
    rule(row);
    const id = db.nextId[table]++;
    db.tables[table].push({ id, ...row });
    return id;
  };
  const dobAgo = (days) => toDateString(new Date(today.getFullYear(), today.getMonth(), today.getDate() - days));

  // ---------- Alex, ~10 months ----------
  const alex = add('children', { name: 'Alex', sex: 'Male', date_of_birth: dobAgo(305) },
    (r) => validate.child({ name: r.name, sex: r.sex, dateOfBirth: r.date_of_birth }));
  const sleepRule = (r) => validate.sleep({ childId: r.child_id, start: r.start_datetime, end: r.end_datetime, sleepType: r.sleep_type });
  const nappyRule = (r) => validate.nappy({ childId: r.child_id, changedAt: r.changed_at, nappyType: r.nappy_type });
  const feedRule = (r) => validate.feeding({ childId: r.child_id, fedAt: r.fed_at, kind: r.kind, milkType: r.milk_type, amountMl: r.amount_ml, food: r.food, portion: r.portion, meal: r.meal });
  const tempRule = (r) => validate.temperature({ childId: r.child_id, measuredAt: r.measured_at, temperature: r.temperature, unit: r.unit });
  const doseRule = (r) => validate.medicationDose({ childId: r.child_id, givenAt: r.given_at, medicine: r.medicine, reason: r.reason, amount: r.amount, unit: r.unit });

  const nappyTypes = () => { const x = rand(); return x < 0.5 ? 'wet' : x < 0.65 ? 'soiled' : x < 0.88 ? 'mixed' : 'dry'; };
  const foods = {
    breakfast: { Porridge: 0.85, Weetabix: 0.7, 'Toast with banana': 0.6, Yoghurt: 0.9 },
    lunch: { Pasta: 0.85, 'Jacket potato': 0.75, 'Vegetable soup': 0.35, 'Chicken curry with rice': 0.65, 'Scrambled egg': 0.55 },
    dinner: { Risotto: 0.55, 'Chilli con carne': 0.45, 'Fish pie': 0.6, Pasta: 0.8, "Shepherd's pie": 0.7, Broccoli: 0.2 },
  };
  const portionNear = (p) => {
    const v = Math.min(1, Math.max(0, p + (rand() - 0.5) * 0.5));
    return Math.round(v * 4) / 4;
  };

  for (let d = 29; d >= 0; d--) {
    const sick = d >= 6 && d <= 9;
    // Night sleep starting this evening (only if it has already ended).
    const nStart = at(d, '19:30', between(0, 70) + (sick ? 20 : 0));
    const nEnd = at(d - 1, '06:00', between(0, 75) - (sick ? 25 : 0));
    if (past(nEnd)) add('sleep_records', { child_id: alex, start_datetime: fmt(nStart), end_datetime: fmt(nEnd), sleep_type: 'night' }, sleepRule);
    // Two naps (a third short one some days).
    const naps = [['09:15', 40, 75, 45], ['12:45', 60, 110, 45]];
    if (rand() < 0.3 || sick) naps.push(['16:00', 20, 40, 20]);
    for (const [t, minLen, maxLen, jitter] of naps) {
      const s = at(d, t, between(0, jitter));
      const e = new Date(s.getTime() + between(minLen, maxLen) * 60000);
      if (past(e)) add('sleep_records', { child_id: alex, start_datetime: fmt(s), end_datetime: fmt(e), sleep_type: 'nap' }, sleepRule);
    }
    // Nappies, 5 to 8 a day.
    const count = 5 + Math.floor(rand() * 4);
    for (let i = 0; i < count; i++) {
      const t = at(d, '06:30', (i * 13 * 60) / count + between(0, 40));
      if (past(t)) add('nappy_records', { child_id: alex, changed_at: fmt(t), nappy_type: nappyTypes() }, nappyRule);
    }
    // Milk.
    for (const [t, lo, hi] of [['07:00', 170, 220], ['15:30', 110, 160], ['19:00', 170, 210]]) {
      const time = at(d, t, between(-10, 20));
      const ml = Math.round(between(lo, hi) / 5) * 5 - (sick ? 30 : 0);
      if (past(time)) add('feeding_records', { child_id: alex, fed_at: fmt(time), kind: 'milk', milk_type: 'Formula', amount_ml: ml, food: null, portion: null, meal: null }, feedRule);
    }
    // Solids.
    for (const [meal, t] of [['breakfast', '08:00'], ['lunch', '12:00'], ['dinner', '17:00']]) {
      const time = at(d, t, between(-10, 25));
      const food = pick(Object.keys(foods[meal]));
      const portion = portionNear(foods[meal][food] - (sick ? 0.3 : 0));
      if (past(time)) add('feeding_records', { child_id: alex, fed_at: fmt(time), kind: 'solid', milk_type: null, amount_ml: null, food, portion, meal }, feedRule);
    }
  }

  // Fever last week: temperatures and paracetamol / ibuprofen.
  const fever = { 9: [37.6, 38.4, 38.9, 38.7], 8: [39.1, 38.6, 38.8, 38.2], 7: [38.0, 37.8, 37.9, 37.5], 6: [37.2, 37.0] };
  for (const [d, temps] of Object.entries(fever)) {
    ['07:00', '13:00', '19:00', '23:00'].slice(0, temps.length).forEach((t, i) => {
      const asF = d === '8' && i === 1; // one reading entered in Fahrenheit, to show conversion
      const value = asF ? Math.round((temps[i] * 9 / 5 + 32) * 10) / 10 : temps[i];
      add('temperature_records', { child_id: alex, measured_at: fmt(at(+d, t, between(0, 15))), temperature: value, unit: asF ? 'F' : 'C' }, tempRule);
    });
  }
  for (const d of [27, 20, 13, 3, 1]) {
    add('temperature_records', { child_id: alex, measured_at: fmt(at(d, '18:30', between(0, 30))), temperature: Math.round(between(36.5, 37.1) * 10) / 10, unit: 'C' }, tempRule);
  }
  for (const [d, t, med] of [[9, '13:15', 'Paracetamol'], [9, '19:20', 'Ibuprofen'], [9, '23:10', 'Paracetamol'], [8, '07:10', 'Paracetamol'],
    [8, '13:10', 'Ibuprofen'], [8, '19:05', 'Paracetamol'], [7, '07:20', 'Paracetamol']]) {
    add('medication_doses', { child_id: alex, given_at: fmt(at(d, t)), medicine: med, reason: 'General fever', amount: med === 'Paracetamol' ? 5 : 2.5, unit: 'ml', plan_id: null }, doseRule);
  }

#
  const plan = { child_id: alex, medicine: 'Amoxicillin', reason: 'Ear infection', amount: 5, unit: 'ml', start_at: fmt(at(3, '07:00')), times_per_day: 3, hours_apart: 8, days: 5 };
  validate.medicationPlan({ childId: plan.child_id, medicine: plan.medicine, reason: plan.reason, amount: plan.amount, unit: plan.unit, startAt: plan.start_at, timesPerDay: plan.times_per_day, hoursApart: plan.hours_apart, days: plan.days });
  const planId = db.nextId.medication_plans++;
  db.tables.medication_plans.push({ id: planId, ...plan });
  planSchedule({ ...plan, id: planId }).forEach((slot, i) => {
    if (i === 5) return; // one missed dose, so the plan shows a gap
    const given = new Date(parseDateTime(slot).getTime() + between(0, 25) * 60000);
    if (past(given)) add('medication_doses', { child_id: alex, given_at: fmt(given), medicine: 'Amoxicillin', reason: 'Ear infection', amount: 5, unit: 'ml', plan_id: planId }, doseRule);
  });

  // Weekly growth for the last 10 weeks (latest a week ago, so a new entry can be added today).
  for (let w = 10; w >= 1; w--) {
    const k = 10 - w;
    add('growth_records', { child_id: alex, measured_on: toDateString(at(w * 7, '09:00')), height_cm: Math.round((70.2 + k * 0.27 + between(-0.15, 0.15)) * 10) / 10, weight_kg: Math.round((8.35 + k * 0.075 + between(-0.05, 0.05)) * 100) / 100 },
      (r) => validate.growth({ childId: r.child_id, measuredOn: r.measured_on, heightCm: r.height_cm, weightKg: r.weight_kg }));
  }

  // ---------- Maya, ~3 months ----------
  const maya = add('children', { name: 'Maya', sex: 'Female', date_of_birth: dobAgo(95) },
    (r) => validate.child({ name: r.name, sex: r.sex, dateOfBirth: r.date_of_birth }));
  for (let d = 13; d >= 0; d--) {
    for (let i = 0; i < 6; i++) {
      const t = at(d, '06:00', i * 180 + between(-20, 20));
      if (past(t)) add('feeding_records', { child_id: maya, fed_at: fmt(t), kind: 'milk', milk_type: i % 2 ? 'Formula' : 'Breast milk', amount_ml: Math.round(between(90, 130) / 5) * 5, food: null, portion: null, meal: null }, feedRule);
    }
    const nEnd = at(d - 1, '05:30', between(0, 60));
    if (past(nEnd)) add('sleep_records', { child_id: maya, start_datetime: fmt(at(d, '19:00', between(0, 40))), end_datetime: fmt(nEnd), sleep_type: 'night' }, sleepRule);
    for (const t of ['08:30', '11:30', '14:30', '17:00']) {
      const s = at(d, t, between(0, 30));
      const e = new Date(s.getTime() + between(35, 95) * 60000);
      if (past(e)) add('sleep_records', { child_id: maya, start_datetime: fmt(s), end_datetime: fmt(e), sleep_type: 'nap' }, sleepRule);
    }
    for (let i = 0; i < 8; i++) {
      const t = at(d, '06:15', i * 100 + between(0, 30));
      if (past(t)) add('nappy_records', { child_id: maya, changed_at: fmt(t), nappy_type: nappyTypes() }, nappyRule);
    }
  }
  for (const [w, h, kg] of [[21, 57.5, 5.3], [14, 58.6, 5.6], [7, 59.5, 5.85]]) {
    add('growth_records', { child_id: maya, measured_on: toDateString(at(w, '09:00')), height_cm: h, weight_kg: kg },
      (r) => validate.growth({ childId: r.child_id, measuredOn: r.measured_on, heightCm: r.height_cm, weightKg: r.weight_kg }));
  }

  temp_needtodo_thing_save(db);
  return alex;
}


function temp_needtodo_thing_estimate_percentile(sex, ageMonths, weightKg) {
  const boy = /^m/i.test(sex);
  const median = ageMonths <= 6 ? 3.4 + 0.72 * ageMonths : ageMonths <= 12 ? 7.7 + 0.25 * (ageMonths - 6) : 9.2 + 0.2 * (ageMonths - 12);
  const med = boy ? median : median * 0.94;
  const z = (weightKg - med) / (med * 0.11);
  // Normal CDF approximation.
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989423 * Math.exp((-z * z) / 2);
  let p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  if (z > 0) p = 1 - p;
  return Math.max(1, Math.min(99, Math.round(p * 100)));
}
