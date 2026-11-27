
const NAPPY_TYPES = ['wet', 'soiled', 'mixed', 'dry'];
const SLEEP_TYPES = ['nap', 'night'];
const MILK_TYPES = ['Formula', 'Breast milk', 'Cow milk', 'Other milk'];
const MEALS = ['breakfast', 'lunch', 'dinner', 'snack'];
const PORTIONS = { 0: 'None', 0.25: 'Some', 0.5: 'Half', 0.75: 'Most', 1: 'All' };

class ValidationError extends Error {}

function pad2(n) { return String(n).padStart(2, '0'); }

/** "2026-11-25" + "08:05" -> "2026-11-25 08:05" (the backend format YYYY-MM-DD HH:MM). */
function joinDateTime(date, time) { return `${(date || '').trim()} ${(time || '').trim()}`; }

function toDateTimeString(d) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}
function toDateString(d) { return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; }

/** Parse "YYYY-MM-DD HH:MM" (local time). Returns a Date or null if not exactly valid. */
function parseDateTime(value) {
  if (typeof value !== 'string') return null;
  const m = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})$/.exec(value);
  if (!m) return null;
  const d = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  return toDateTimeString(d) === value ? d : null;
}
function parseDate(value) {
  if (typeof value !== 'string') return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return null;
  const d = new Date(+m[1], +m[2] - 1, +m[3]);
  return toDateString(d) === value ? d : null;
}

function requireChildId(childId) {
  if (!Number.isInteger(childId) || childId <= 0) throw new ValidationError('Child ID must be a positive integer.');
}
function requireDateTime(value, message) {
  if (!parseDateTime(value)) throw new ValidationError(message);
}
function requireNumber(value, message, { min = -Infinity, max = Infinity } = {}) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) throw new ValidationError(message);
}
function notInFuture(value, message) {
  const d = parseDateTime(value) || parseDate(value);
  if (d && d.getTime() > Date.now() + 60 * 1000) throw new ValidationError(message);
}

const validate = {
  child({ name, sex, dateOfBirth }) {
    if (typeof name !== 'string' || !name.trim()) throw new ValidationError('Child name must not be empty.');
    if (typeof sex !== 'string' || !sex.trim()) throw new ValidationError('Sex must not be empty.');
    const dob = parseDate(dateOfBirth);
    if (!dob) throw new ValidationError('Date of birth must be a valid date in YYYY-MM-DD format.');
    if (dob > new Date()) throw new ValidationError('Date of birth cannot be in the future.');
  },
  sleep({ childId, start, end, sleepType }) {
    requireChildId(childId);
    if (!SLEEP_TYPES.includes(sleepType)) throw new ValidationError("Sleep type must be 'nap' or 'night'.");
    if (!parseDateTime(start) || !parseDateTime(end)) throw new ValidationError('Enter valid sleep dates and times in YYYY-MM-DD HH:MM format.');
    if (end <= start) throw new ValidationError('Sleep end must be after sleep start.');
    notInFuture(end, 'Sleep end cannot be in the future.');
  },
  nappy({ childId, changedAt, nappyType }) {
    requireChildId(childId);
    if (!NAPPY_TYPES.includes(nappyType)) throw new ValidationError("Nappy type must be 'wet', 'soiled', 'mixed', or 'dry'.");
    requireDateTime(changedAt, 'Enter a valid change time in YYYY-MM-DD HH:MM format.');
    notInFuture(changedAt, 'Change time cannot be in the future.');
  },
  temperature({ childId, measuredAt, temperature, unit }) {
    requireChildId(childId);
    if (!['C', 'F'].includes(unit)) throw new ValidationError("Temperature unit must be 'C' or 'F'.");
    requireNumber(temperature, 'Temperature must be a finite number.');
    const c = unit === 'F' ? (temperature - 32) * 5 / 9 : temperature;
    if (c < 30 || c > 45) throw new ValidationError('That temperature looks wrong. Check the number and the unit.');
    requireDateTime(measuredAt, 'Enter a valid measurement time in YYYY-MM-DD HH:MM format.');
    notInFuture(measuredAt, 'Measurement time cannot be in the future.');
  },
  // ---- Proposed rules for tables that do not exist yet (see TODO.md) ----
  feeding({ childId, fedAt, kind, milkType, amountMl, food, portion, meal }) {
    requireChildId(childId);
    requireDateTime(fedAt, 'Enter a valid feeding time in YYYY-MM-DD HH:MM format.');
    notInFuture(fedAt, 'Feeding time cannot be in the future.');
    if (kind === 'milk') {
      if (!MILK_TYPES.includes(milkType)) throw new ValidationError('Choose a type of milk.');
      requireNumber(amountMl, 'Amount must be between 1 and 500 ml.', { min: 1, max: 500 });
    } else if (kind === 'solid') {
      if (typeof food !== 'string' || !food.trim()) throw new ValidationError('Enter what the child ate.');
      if (!(String(portion) in PORTIONS)) throw new ValidationError('Choose how much of the portion was eaten.');
      if (!MEALS.includes(meal)) throw new ValidationError('Choose a meal.');
    } else {
      throw new ValidationError("Feeding kind must be 'milk' or 'solid'.");
    }
  },
  medicationDose({ childId, givenAt, medicine, reason, amount, unit }) {
    requireChildId(childId);
    requireDateTime(givenAt, 'Enter a valid time in YYYY-MM-DD HH:MM format.');
    notInFuture(givenAt, 'Dose time cannot be in the future.');
    if (!medicine || !medicine.trim()) throw new ValidationError('Enter the medicine name.');
    if (!reason || !reason.trim()) throw new ValidationError('Enter what the medicine is for.');
    requireNumber(amount, 'Amount must be a positive number.', { min: 0.01 });
    if (!['ml', 'mg', 'tablet', 'drops'].includes(unit)) throw new ValidationError('Choose a unit.');
  },
  medicationPlan({ childId, medicine, reason, amount, unit, startAt, timesPerDay, hoursApart, days }) {
    requireChildId(childId);
    if (!medicine || !medicine.trim()) throw new ValidationError('Enter the medicine name.');
    if (!reason || !reason.trim()) throw new ValidationError('Enter what the medicine is for.');
    requireNumber(amount, 'Amount must be a positive number.', { min: 0.01 });
    if (!['ml', 'mg', 'tablet', 'drops'].includes(unit)) throw new ValidationError('Choose a unit.');
    requireDateTime(startAt, 'Enter a valid first dose time.');
    if (!Number.isInteger(timesPerDay) || timesPerDay < 1 || timesPerDay > 8) throw new ValidationError('Times per day must be 1 to 8.');
    requireNumber(hoursApart, 'Hours apart must be between 1 and 24.', { min: 1, max: 24 });
    if (timesPerDay * hoursApart > 24) throw new ValidationError('Times per day multiplied by hours apart cannot be more than 24.');
    if (!Number.isInteger(days) || days < 1 || days > 60) throw new ValidationError('Number of days must be 1 to 60.');
  },
  growth({ childId, measuredOn, heightCm, weightKg }) {
    requireChildId(childId);
    const d = parseDate(measuredOn);
    if (!d) throw new ValidationError('Enter a valid date.');
    if (d > new Date()) throw new ValidationError('Date cannot be in the future.');
    requireNumber(heightCm, 'Height must be between 30 and 200 cm.', { min: 30, max: 200 });
    requireNumber(weightKg, 'Weight must be between 1 and 100 kg.', { min: 1, max: 100 });
  },
};
