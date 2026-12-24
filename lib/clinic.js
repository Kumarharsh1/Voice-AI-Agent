// Shared clinic booking rules. Used by the browser app and the Netlify Function.
export const CLINIC = 'Sunrise Clinic';
export const DOCTOR = 'Dr. Meera Nair (General Physician)';
// Demo doctors. All share the same opening hours; each has separate slots.
export const DOCTORS = {
  general: DOCTOR,
  dentist: 'Dr. Arjun Rao (Dentist)',
  skin: 'Dr. Sana Sheikh (Dermatologist)',
  child: 'Dr. Vivek Das (Paediatrician)',
};
export const doctorId = d => (Object.hasOwn(DOCTORS, d) ? d : 'general');
export const TIMES = ['10:00', '10:30', '11:00', '11:30', '12:00', '12:30', '17:00', '17:30', '18:00', '18:30', '19:00', '19:30'];
export const DAYS_AHEAD = 21;

const pad = n => String(n).padStart(2, '0');

// Today's date in India (UTC+5:30) as YYYY-MM-DD.
export function istToday() {
  return new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
}

function dayNumber(date) {
  return Math.floor(Date.parse(date + 'T00:00:00Z') / 86400000);
}

export function dateError(date) {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return 'Use the date as YYYY-MM-DD, for example 2026-12-26.';
  const t = Date.parse(date + 'T00:00:00Z');
  if (!Number.isFinite(t) || new Date(t).toISOString().slice(0, 10) !== date) return 'That date does not exist.';
  const diff = dayNumber(date) - dayNumber(istToday());
  if (diff < 0) return 'That date is in the past.';
  if (diff > DAYS_AHEAD) return `Bookings open only ${DAYS_AHEAD} days ahead.`;
  return '';
}

export function isClosed(date) {
  return new Date(date + 'T00:00:00Z').getUTCDay() === 0;
}

export function normTime(t) {
  const m = String(t ?? '').trim().match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*(am|pm)?$/i);
  if (!m) return '';
  let h = +m[1];
  const min = +m[2];
  const ap = m[3]?.toLowerCase();
  if (min > 59) return '';
  if (ap === 'pm' && h < 12) h += 12;
  if (ap === 'am' && h === 12) h = 0;
  if (h > 23) return '';
  return pad(h) + ':' + pad(min);
}

export function normPhone(p) {
  let d = String(p ?? '').replace(/\D/g, '');
  if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
  if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  return d;
}

export function cleanBooking(inp = {}) {
  const name = String(inp.name ?? inp.patient_name ?? '').replace(/\s+/g, ' ').trim().slice(0, 80);
  if (name.length < 2) return { error: 'Please give the patient name.' };
  const phone = normPhone(inp.phone);
  if (!/^[6-9]\d{9}$/.test(phone)) return { error: 'Please give a valid 10-digit Indian mobile number.' };
  const date = String(inp.date ?? '').trim();
  const de = dateError(date);
  if (de) return { error: de };
  if (isClosed(date)) return { error: 'The clinic is closed on Sunday. Please choose Monday to Saturday.' };
  const time = normTime(inp.time);
  if (!TIMES.includes(time)) return { error: 'That time is not a clinic slot. Open slots are 10:00 to 12:30 and 17:00 to 19:30, every 30 minutes.' };
  const reason = String(inp.reason ?? '').replace(/\s+/g, ' ').trim().slice(0, 200);
  return { value: { name, phone, date, time, reason, doctorId: doctorId(inp.doctorId) } };
}

export function freeSlots(booked = []) {
  return TIMES.filter(t => !booked.includes(t));
}

export function newId() {
  const b = crypto.getRandomValues(new Uint8Array(3));
  return 'SC-' + Array.from(b, x => x.toString(16).padStart(2, '0')).join('').toUpperCase();
}
