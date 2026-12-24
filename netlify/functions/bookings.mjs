// Netlify Function: real bookings for the demo clinic (Sunrise Clinic).
// Slots live in Netlify Blobs, so two callers cannot book the same slot.
import { getStore } from '@netlify/blobs';
import { CLINIC, DOCTORS, doctorId, TIMES, DAYS_AHEAD, dateError, isClosed, cleanBooking, freeSlots, newId } from '../../lib/clinic.js';

const json = (obj, status = 200) => new Response(JSON.stringify(obj), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
});
// The general physician keeps the old key, so earlier bookings stay valid.
const slotPrefix = (doc, d) => (doc === 'general' ? `slot/${d}/` : `slot-${doc}/${d}/`);
const slotKey = (doc, d, t) => slotPrefix(doc, d) + t;
const idKey = id => `id/${id}`;
let store;
function db() {
  if (!store) store = getStore({ name: 'clinic-bookings', consistency: 'strong' });
  return store;
}

async function slots(date, doc) {
  const DOCTOR = DOCTORS[doc];
  const e = dateError(date);
  if (e) return json({ error: e }, 400);
  if (isClosed(date)) return json({ date, closed: true, available: [], booked: [], clinic: CLINIC, doctor: DOCTOR, daysAhead: DAYS_AHEAD });
  const prefix = slotPrefix(doc, date);
  const { blobs } = await db().list({ prefix });
  const booked = blobs.map(b => b.key.slice(prefix.length)).filter(t => TIMES.includes(t));
  return json({ date, closed: false, available: freeSlots(booked), booked, clinic: CLINIC, doctor: DOCTOR, daysAhead: DAYS_AHEAD });
}

async function book(body) {
  const c = cleanBooking(body);
  if (c.error) return json({ error: c.error }, 400);
  const v = c.value, s = db();
  const taken = await s.get(slotKey(v.doctorId, v.date, v.time), { consistency: 'strong' });
  if (taken) return json({ error: 'That slot is already booked. Please choose another time.' }, 409);
  const booking = { id: newId(), ...v, clinic: CLINIC, doctor: DOCTORS[v.doctorId], createdAt: new Date().toISOString() };
  await s.setJSON(slotKey(v.doctorId, v.date, v.time), { id: booking.id });
  await s.setJSON(idKey(booking.id), booking);
  return json({ ok: true, booking }, 201);
}

async function cancel(body) {
  const id = String(body.id ?? '').trim().toUpperCase();
  if (!/^SC-[0-9A-F]{6}$/.test(id)) return json({ error: 'That booking ID is not valid.' }, 400);
  const s = db();
  const b = await s.get(idKey(id), { consistency: 'strong', type: 'json' });
  if (!b) return json({ error: 'Booking not found. It may be already cancelled.' }, 404);
  await s.delete(slotKey(b.doctorId || 'general', b.date, b.time));
  await s.delete(idKey(id));
  return json({ ok: true });
}

export default async (req) => {
  try {
    if (req.method === 'GET') {
      const q = new URL(req.url).searchParams;
      return await slots(q.get('date') || '', doctorId(q.get('doctor')));
    }
    if (req.method === 'POST') {
      const body = await req.json().catch(() => ({}));
      if (body.action === 'book') return await book(body);
      if (body.action === 'cancel') return await cancel(body);
      return json({ error: 'Unknown action.' }, 400);
    }
    return json({ error: 'Method not allowed.' }, 405);
  } catch (e) {
    return json({ error: 'Booking service failed: ' + (e.message || e) }, 500);
  }
};
