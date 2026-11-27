
const api = {

  async saveChild({ name, sex, dateOfBirth }) {
    validate.child({ name, sex, dateOfBirth });
    return temp_needtodo_thing_insert('children', { name: name.trim(), sex: sex.trim(), date_of_birth: dateOfBirth });
  },

  async listChildren() {
    return temp_needtodo_thing_load().tables.children.slice().sort((a, b) => a.name.localeCompare(b.name) || a.id - b.id);
  },

  async getChild(childId) {
    return temp_needtodo_thing_load().tables.children.find((c) => c.id === childId) || null;
  },

  async deleteChild(childId) { temp_needtodo_thing_delete_child(childId); },


  async saveSleep({ childId, start, end, sleepType }) {
    validate.sleep({ childId, start, end, sleepType });
    return temp_needtodo_thing_insert('sleep_records', { child_id: childId, start_datetime: start, end_datetime: end, sleep_type: sleepType });
  },
  /** -> MISSING in backend: get_sleep(child_id, from_date, to_date) */
  async getSleep(childId, from, to) { return temp_needtodo_thing_select('sleep_records', childId, 'start_datetime', from, to); },

  // ---------- Nappies (table exists: nappy_records) ----------

  async saveNappy({ childId, changedAt, nappyType }) {
    validate.nappy({ childId, changedAt, nappyType });
    return temp_needtodo_thing_insert('nappy_records', { child_id: childId, changed_at: changedAt, nappy_type: nappyType });
  },
  /** -> MISSING in backend: get_nappies(child_id, from_date, to_date) */
  async getNappies(childId, from, to) { return temp_needtodo_thing_select('nappy_records', childId, 'changed_at', from, to); },


  async saveTemperature({ childId, measuredAt, temperature, unit }) {
    validate.temperature({ childId, measuredAt, temperature, unit });
    return temp_needtodo_thing_insert('temperature_records', { child_id: childId, measured_at: measuredAt, temperature, unit });
  },
  /** -> MISSING in backend: get_temperatures(child_id, from_date, to_date) */
  async getTemperatures(childId, from, to) { return temp_needtodo_thing_select('temperature_records', childId, 'measured_at', from, to); },

  // ---------- Feeding (table MISSING: feeding_records) ----------
  /** -> MISSING in backend: save_feeding(...) */
  async saveFeeding(f) {
    validate.feeding(f);
    const row = f.kind === 'milk'
      ? { child_id: f.childId, fed_at: f.fedAt, kind: 'milk', milk_type: f.milkType, amount_ml: f.amountMl, food: null, portion: null, meal: null }
      : { child_id: f.childId, fed_at: f.fedAt, kind: 'solid', milk_type: null, amount_ml: null, food: f.food.trim(), portion: f.portion, meal: f.meal };
    return temp_needtodo_thing_insert('feeding_records', row);
  },
  /** -> MISSING in backend: get_feeding(child_id, from_date, to_date) */
  async getFeeding(childId, from, to) { return temp_needtodo_thing_select('feeding_records', childId, 'fed_at', from, to); },

  // ---------- Medication (tables MISSING: medication_doses, medication_plans) ----------
  /** -> MISSING in backend: save_medication_dose(...) */
  async saveMedicationDose(d) {
    validate.medicationDose(d);
    return temp_needtodo_thing_insert('medication_doses', {
      child_id: d.childId, given_at: d.givenAt, medicine: d.medicine.trim(), reason: d.reason.trim(),
      amount: d.amount, unit: d.unit, plan_id: d.planId || null,
    });
  },
  /** -> MISSING in backend: get_medication_doses(child_id, from_date, to_date) */
  async getMedicationDoses(childId, from, to) { return temp_needtodo_thing_select('medication_doses', childId, 'given_at', from, to); },
  /** -> MISSING in backend: save_medication_plan(...) */
  async saveMedicationPlan(p) {
    validate.medicationPlan(p);
    return temp_needtodo_thing_insert('medication_plans', {
      child_id: p.childId, medicine: p.medicine.trim(), reason: p.reason.trim(), amount: p.amount, unit: p.unit,
      start_at: p.startAt, times_per_day: p.timesPerDay, hours_apart: p.hoursApart, days: p.days,
    });
  },
  /** -> MISSING in backend: get_medication_plans(child_id) */
  async getMedicationPlans(childId) { return temp_needtodo_thing_select('medication_plans', childId, 'start_at'); },

  // ---------- Growth (table MISSING: growth_records) ----------
  /** -> MISSING in backend: save_growth(child_id, measured_on, height_cm, weight_kg) */
  async saveGrowth(g) {
    validate.growth(g);
    return temp_needtodo_thing_insert('growth_records', { child_id: g.childId, measured_on: g.measuredOn, height_cm: g.heightCm, weight_kg: g.weightKg });
  },
  /** -> MISSING in backend: get_growth(child_id) */
  async getGrowth(childId) { return temp_needtodo_thing_select('growth_records', childId, 'measured_on'); },

  // ---------- Delete one record (MISSING in backend for every table) ----------
  async deleteRecord(table, id) { temp_needtodo_thing_delete_row(table, id); },
};
