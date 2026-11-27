
const temp_needtodo_thing_STORAGE_KEY = 'temp_needtodo_thing_childcare_db_v1';

const temp_needtodo_thing_TABLES = [
  'children', 'sleep_records', 'nappy_records', 'temperature_records',
  'feeding_records', 'medication_doses', 'medication_plans', 'growth_records',
];

function temp_needtodo_thing_load() {
  let db = null;
  try { db = JSON.parse(localStorage.getItem(temp_needtodo_thing_STORAGE_KEY)); } catch (e) { db = null; }
  if (!db || typeof db !== 'object') db = {};
  db.tables = db.tables || {};
  db.nextId = db.nextId || {};
  for (const t of temp_needtodo_thing_TABLES) {
    db.tables[t] = db.tables[t] || [];
    db.nextId[t] = db.nextId[t] || 1;
  }
  return db;
}

function temp_needtodo_thing_save(db) {
  localStorage.setItem(temp_needtodo_thing_STORAGE_KEY, JSON.stringify(db));
}

/** Insert a row and return its new id, like cursor.lastrowid in the Python code. */
function temp_needtodo_thing_insert(table, row) {
  const db = temp_needtodo_thing_load();
  if (table !== 'children' && !db.tables.children.some((c) => c.id === row.child_id)) {
    // Same outcome as the FOREIGN KEY check in SQLite (sqlite3.IntegrityError).
    throw new ValidationError('That child does not exist any more. Pick another child.');
  }
  const id = db.nextId[table]++;
  db.tables[table].push({ id, ...row });
  temp_needtodo_thing_save(db);
  return id;
}

function temp_needtodo_thing_select(table, childId, field, from, to) {
  const db = temp_needtodo_thing_load();
  return db.tables[table]
    .filter((r) => r.child_id === childId)
    .filter((r) => !field || ((!from || r[field].slice(0, 10) >= from) && (!to || r[field].slice(0, 10) <= to)))
    .sort((a, b) => (field ? a[field].localeCompare(b[field]) : a.id - b.id));
}

function temp_needtodo_thing_delete_row(table, id) {
  const db = temp_needtodo_thing_load();
  db.tables[table] = db.tables[table].filter((r) => r.id !== id);
  temp_needtodo_thing_save(db);
}


function temp_needtodo_thing_delete_child(childId) {
  const db = temp_needtodo_thing_load();
  db.tables.children = db.tables.children.filter((c) => c.id !== childId);
  for (const t of temp_needtodo_thing_TABLES) {
    if (t !== 'children') db.tables[t] = db.tables[t].filter((r) => r.child_id !== childId);
  }
  temp_needtodo_thing_save(db);
}

function temp_needtodo_thing_reset_all() {
  localStorage.removeItem(temp_needtodo_thing_STORAGE_KEY);
}


const temp_needtodo_thing_USER_KEY = 'temp_needtodo_thing_signed_in_user';
function temp_needtodo_thing_sign_in(name) { localStorage.setItem(temp_needtodo_thing_USER_KEY, name); }
function temp_needtodo_thing_sign_out() { localStorage.removeItem(temp_needtodo_thing_USER_KEY); }
function temp_needtodo_thing_current_user() { return localStorage.getItem(temp_needtodo_thing_USER_KEY); }
