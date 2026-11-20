// ═══════════════════════════════════════════════════════════════════════════
// The app side of the WhatsApp reminders — the REAL code sliced out of
// index.html between the WA-SLICE-START / WA-SLICE-END markers (plus the real
// normalizeWaPhone), run against a stub fetch. No network, no worker, no key
// leaves this process.
//
//   1. rdWaPayload: a clean booking becomes the exact /wa/schedule body;
//      the KAPALI blocker, a mangled phone and a broken datetime become null
//   2. no key on the device → rdWaSchedule never even calls fetch
//   3. a scheduled booking stores its uids on the LIVE record (a.wa.u),
//      stamped for the sync merge
//   4. rdWaCancel posts exactly those uids, moves them to a.wa.x, and a
//      second cancel finds nothing to send
//   5. rdWaReschedule = cancel the old + schedule the new
//   6. TEMPLATES_NOT_CONFIGURED surfaces a toast; other errors stay quiet
//
// Run:  node tests/wa-app.test.js
// ═══════════════════════════════════════════════════════════════════════════
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const i0 = html.indexOf('// WA-SLICE-START');
const i1 = html.indexOf('// WA-SLICE-END');
if (i0 < 0 || i1 <= i0) { console.error('✗ WA-SLICE markers not found in index.html'); process.exit(1); }
const slice = html.slice(i0, i1);
const npMatch = html.match(/function normalizeWaPhone\(phone\)\{[\s\S]*?\n\}/);
if (!npMatch) { console.error('✗ normalizeWaPhone not found in index.html'); process.exit(1); }
// The covered-row label lives outside the slice (it is render code) but
// reads rdWaNeedsR1 from inside it — pulled in the same way.
const r24Match = html.match(/function r24AutoHtml\(g\)\{[\s\S]*?\n\}/);
if (!r24Match) { console.error('✗ r24AutoHtml not found in index.html'); process.exit(1); }

let pass = 0, fail = 0;
function is(actual, expected, what) {
  const a = JSON.stringify(actual), e = JSON.stringify(expected);
  if (a === e) { pass++; console.log('  ✓', what); }
  else { fail++; console.log('  ✗', what, '\n      got     ', a, '\n      expected', e); }
}
const tick = () => new Promise(r => setTimeout(r, 0));

// One fresh device per scenario: its own localStorage, appointment book,
// fetch recorder and canned worker replies.
function makeDevice() {
  const store = {}, calls = [], toasts = [];
  let touched = 0, saved = 0;
  const ctx = {
    localStorage: {
      getItem: k => (k in store ? store[k] : null),
      setItem: (k, v) => { store[k] = String(v); },
      removeItem: k => { delete store[k]; },
    },
    console: { log: () => {}, warn: () => {}, error: () => {} },
    document: { getElementById: () => null },
    setTimeout, Date, JSON, Math, Object, Array, String, Number, Boolean, RegExp, Promise,
    clients: [], appointments: [],
    apptById: id => ctx.appointments.find(x => String(x.id) === String(id)) || null,
    apptTouch: () => { touched++; },
    saveAll: () => { saved++; },
    toast: (i, t, m) => { toasts.push(t); },
    prompt: () => null, ownerPin: () => true,
    reply: { ok: true, scheduled: [], skipped: [] },
    fetch: (url, opts) => {
      calls.push({ url, opts });
      return Promise.resolve({ json: () => Promise.resolve(ctx.reply) });
    },
  };
  vm.createContext(ctx);
  vm.runInContext(npMatch[0] + '\n' + slice + '\n' + r24Match[0], ctx, { filename: 'wa-slice.js' });
  return { ctx, store, calls, toasts, touched: () => touched, saved: () => saved };
}

(async () => {
  console.log('1. rdWaPayload — the /wa/schedule body, or null');
  {
    const d = makeDevice();
    const a = { id: 1756000000001, clientId: 7, service: 'Manikür', datetime: '2026-09-01T14:00' };
    is(vm.runInContext('rdWaPayload(' + JSON.stringify(a) + ', {id:7,name:"Ayşe Yılmaz",phone:"0533 866 9933"})', d.ctx),
       { apptId: '1756000000001', phone: '905338669933', name: 'Ayşe Yılmaz', dateISO: '2026-09-01', timeHHMM: '14:00', service: 'Manikür' },
       'a clean booking, phone normalised through the real normalizeWaPhone');
    is(vm.runInContext('rdWaPayload({id:1,datetime:"2026-09-01T14:00"}, {id:7,name:"KAPALI — Personel",phone:"05338669933"})', d.ctx),
       null, 'the KAPALI blocker → null');
    is(vm.runInContext('rdWaPayload({id:1,datetime:"2026-09-01T14:00"}, {id:7,name:"Ayşe",phone:"12345"})', d.ctx),
       null, 'a phone that does not clean up → null');
    is(vm.runInContext('rdWaPayload({id:2,datetime:"2026-09-04T08:00",service:"M"}, {id:8,name:"Suzsanna",phone:"35799716784"}).phone', d.ctx),
       '35799716784', 'a south Cyprus 357… number now schedules');
    is(vm.runInContext('rdWaPayload({id:3,datetime:"2026-09-01T10:00",service:"M"}, {id:9,name:"Pınar",phone:"+44 7493 876052"}).phone', d.ctx),
       '447493876052', 'a UK +44 number now schedules');
    is(vm.runInContext('rdWaPayload({id:4,datetime:"2026-09-01T10:00"}, {id:10,name:"X",phone:"99716784"})', d.ctx),
       null, 'a bare 8-digit local number stays rejected — and visible in the manual list');
    is(vm.runInContext('rdWaPayload({id:5,datetime:"2026-09-01T10:00"}, {id:11,name:"Pembe",phone:"44796186474"})', d.ctx),
       null, 'PEMBE\'s one-short UK number no longer schedules');
    is(vm.runInContext('rdWaPhoneCheck("44796186474").st', d.ctx), 'bad', 'known country, wrong length → bad');
    is(vm.runInContext('rdWaPhoneCheck("905338669933").st', d.ctx), 'ok', 'TR 12 digits → ok');
    is(vm.runInContext('rdWaPhoneCheck("35850123456").st', d.ctx), 'unverified', 'unknown country code → unverified, accepted but marked');
    is(vm.runInContext('rdWaPhoneCheck("357971569520027").st', d.ctx), 'bad', 'JULİA\'s 15-digit 357 → bad');
    is(vm.runInContext('rdWaPhoneCheck("9090909090").st', d.ctx), 'invalid', 'the OTEL placeholder → invalid');
    is(vm.runInContext('rdWaPhoneReason("44796186474")', d.ctx).includes('12 hane'), true,
       'the reason speaks reception\'s language: how many digits +44 needs');
    is(vm.runInContext('rdWaPayload({id:1,datetime:"yarın"}, {id:7,name:"Ayşe",phone:"05338669933"})', d.ctx),
       null, 'a broken datetime → null');
    is(vm.runInContext('rdWaPayload({id:1,datetime:"2026-09-01T14:00"}, null)', d.ctx),
       null, 'no client record → null');
  }

  console.log('2. no key on the device → dormant');
  {
    const d = makeDevice();
    d.ctx.clients.push({ id: 7, name: 'Ayşe', phone: '05338669933' });
    d.ctx.appointments.push({ id: 1, clientId: 7, service: 'M', datetime: '2026-09-01T14:00' });
    vm.runInContext('rdWaSchedule(appointments[0])', d.ctx);
    await tick();
    is(d.calls.length, 0, 'rdWaSchedule never calls fetch');
    vm.runInContext('rdWaCancel({id:1, wa:{u:["U1"]}})', d.ctx);
    await tick();
    is(d.calls.length, 0, 'rdWaCancel never calls fetch');
  }

  console.log('3. a booking stores its uids on the live record');
  {
    const d = makeDevice();
    d.store.rdns_wa_key_v1 = 'testkey';
    d.ctx.clients.push({ id: 7, name: 'Ayşe Yılmaz', phone: '0533 866 9933' });
    d.ctx.appointments.push({ id: 42, clientId: 7, service: 'Manikür', datetime: '2026-09-01T14:00' });
    d.ctx.reply = { ok: true, scheduled: [{ kind: 'r24', uid: 'U24' }, { kind: 'r1', uid: 'U1' }], skipped: [] };
    vm.runInContext('rdWaSchedule(appointments[0])', d.ctx);
    await tick(); await tick();
    is(d.calls.length, 1, 'one fetch');
    is(d.calls[0].url, 'https://rd-buttons.royaldiamond.workers.dev/wa/schedule', 'to /wa/schedule');
    is(d.calls[0].opts.headers['x-rd-key'], 'testkey', 'carrying the device key');
    is(JSON.parse(d.calls[0].opts.body).timeHHMM, '14:00', 'with the booking\'s own hour');
    is(d.ctx.appointments[0].wa.u, ['U24', 'U1'], 'uids stored on the live record');
    is(d.touched() >= 1 && d.saved() >= 1, true, 'stamped (apptTouch) and persisted (saveAll)');
  }

  console.log('4. cancel posts those uids once, and only once');
  {
    const d = makeDevice();
    d.store.rdns_wa_key_v1 = 'testkey';
    const a = { id: 42, wa: { u: ['U24', 'U1'], t: 1 } };
    d.ctx.appointments.push(a);
    d.ctx.reply = { ok: true, results: [{ uid: 'U24', ok: true }, { uid: 'U1', ok: true }] };
    vm.runInContext('rdWaCancel(appointments[0])', d.ctx);
    await tick(); await tick();
    is(d.calls.length, 1, 'one fetch');
    is(d.calls[0].url, 'https://rd-buttons.royaldiamond.workers.dev/wa/cancel', 'to /wa/cancel');
    is(JSON.parse(d.calls[0].opts.body), { uids: ['U24', 'U1'] }, 'exactly the stored uids');
    is(a.wa.u, undefined, 'pending uids cleared from the record');
    is(a.wa.x, ['U24', 'U1'], 'kept as the killed trace (wa.x)');
    vm.runInContext('rdWaCancel(appointments[0])', d.ctx);
    await tick();
    is(d.calls.length, 1, 'a second cancel finds nothing to send');
  }

  console.log('5. a moved booking: kill the old, book the new');
  {
    const d = makeDevice();
    d.store.rdns_wa_key_v1 = 'testkey';
    d.ctx.clients.push({ id: 7, name: 'Ayşe', phone: '05338669933' });
    const a = { id: 42, clientId: 7, service: 'M', datetime: '2026-09-02T11:00', status: 'confirmed', wa: { u: ['OLD24', 'OLD1'], t: 1 } };
    d.ctx.appointments.push(a);
    d.ctx.reply = { ok: true, scheduled: [{ kind: 'r24', uid: 'NEW24' }], skipped: [{ kind: 'r1', why: 'past' }], results: [] };
    vm.runInContext('rdWaReschedule(appointments[0])', d.ctx);
    await tick(); await tick();
    const urls = d.calls.map(c => c.url.split('/wa/')[1]);
    is(urls, ['cancel', 'schedule'], 'cancel first, then schedule');
    is(JSON.parse(d.calls[0].opts.body), { uids: ['OLD24', 'OLD1'] }, 'the old uids die');
    is(JSON.parse(d.calls[1].opts.body).timeHHMM, '11:00', 'the new hour is scheduled');
    is(a.wa.u, ['NEW24'], 'the record now carries the new uid');
  }

  console.log('6. failure surfacing');
  {
    const d = makeDevice();
    d.store.rdns_wa_key_v1 = 'testkey';
    d.ctx.clients.push({ id: 7, name: 'Ayşe', phone: '05338669933' });
    d.ctx.appointments.push({ id: 42, clientId: 7, service: 'M', datetime: '2026-09-01T14:00' });
    d.ctx.reply = { ok: false, error: { code: 'TEMPLATES_NOT_CONFIGURED', message: 'fill WA_R24/WA_R1' } };
    vm.runInContext('rdWaSchedule(appointments[0])', d.ctx);
    await tick(); await tick();
    is(d.toasts.length, 1, 'the not-configured failure gets a toast');
    is(d.ctx.appointments[0].wa, undefined, 'and nothing false lands on the record');
    d.ctx.reply = { ok: false, error: { code: 'SEND_FAILED', message: 'x' } };
    vm.runInContext('rdWaSchedule(appointments[0])', d.ctx);
    await tick(); await tick();
    is(d.toasts.length, 1, 'other errors log quietly, no toast storm');
  }

  console.log('7. the backfill scan — who still needs reminders, and why not');
  {
    const d = makeDevice();
    const now = new Date('2026-08-29T12:00').getTime();
    const H = 3600e3;
    const cls = [
      { id: 1, name: 'Ayşe Yılmaz', phone: '05338669933' },
      { id: 2, name: 'KAPALI — Personel', phone: '05330000000' },
      { id: 3, name: 'Telefonsuz Müşteri', phone: '' },
    ];
    const appts = [
      { id: 10, clientId: 1, status: 'confirmed', datetime: '2026-08-31T14:00', service: 'M' },  // 50h out → both
      { id: 11, clientId: 1, status: 'confirmed', datetime: '2026-08-29T18:00', service: 'M' },  // 6h out → r1 only
      { id: 12, clientId: 1, status: 'confirmed', datetime: '2026-08-29T13:30', service: 'M' },  // 1.5h → both past
      { id: 13, clientId: 1, status: 'confirmed', datetime: '2026-08-28T10:00', service: 'M' },  // yesterday
      { id: 14, clientId: 1, status: 'cancelled', datetime: '2026-08-31T10:00', service: 'M' },  // dead
      { id: 15, clientId: 1, status: 'confirmed', datetime: '2026-09-01T10:00', service: 'M', wa: { u: ['X'], t: 1 } }, // has uids
      { id: 16, clientId: 2, status: 'confirmed', datetime: '2026-09-01T11:00', service: 'M' },  // blocker
      { id: 17, clientId: 3, status: 'confirmed', datetime: '2026-09-01T12:00', service: 'M' },  // no phone
    ];
    const scan = vm.runInContext(
      'rdWaBackfillScan(' + JSON.stringify(appts) + ',' + JSON.stringify(cls) + ',' + now + ')', d.ctx);
    // One reminder per customer per day: 11 (18:00) rides 12's group — 12 is
    // the day's first booking, and 12 being too close to send is the day's
    // answer, not a reason to fall through to the later hour.
    is(scan.eligible.map(e => e.id), [10], 'only the un-reminded future CARRIER is eligible');
    is(scan.eligible.map(e => e.kinds), ['r24'], 'a 14:00 start gets the 24-hour only — the 1 SAAT KALA call covers its day');
    is([scan.already, scan.tooSoon, scan.blocked, scan.noPhone, scan.grouped], [1, 1, 1, 1, 1],
       'uids-already / too-soon / KAPALI / no-phone / covered-by-group each counted, none scheduled');
    is(scan.dupes, [], 'no later booking is still holding its own uids');
    is(scan.eligible[0].payload.timeHHMM, '14:00', 'the payload is the same one a fresh booking would send');
  }

  console.log('7a. the 2-hour message survives only where the call cannot be made');
  {
    const d = makeDevice();
    const now = new Date('2026-08-29T12:00').getTime();
    const cls = [{ id: 1, name: 'Ayşe Yılmaz', phone: '05338669933' }];
    const scan = vm.runInContext(
      'rdWaBackfillScan(' + JSON.stringify([
        { id: 30, clientId: 1, status: 'confirmed', datetime: '2026-08-31T08:00', service: 'M' },
        { id: 31, clientId: 1, status: 'confirmed', datetime: '2026-09-01T08:30', service: 'M' },
      ]) + ',' + JSON.stringify(cls) + ',' + now + ')', d.ctx);
    is(scan.eligible.map(e => e.kinds), ['both', 'both'],
       '08:00 and 08:30 starts keep both — their 07:00/07:30 call moments have nobody at the desk');
    is(vm.runInContext('rdWaNeedsR1("08:50")', d.ctx), false, '08:50 is the first start the desk call covers');
    is(vm.runInContext('rdWaNeedsR1("09:00")', d.ctx), false, 'a 09:00 start needs no message');
    // a same-day 10:00 booked at 07:00: r24 past, r1 not wanted → nothing at all
    const scan2 = vm.runInContext(
      'rdWaBackfillScan(' + JSON.stringify([
        { id: 32, clientId: 1, status: 'confirmed', datetime: '2026-08-29T17:00', service: 'M' },
      ]) + ',' + JSON.stringify(cls) + ',' + now + ')', d.ctx);
    is([scan2.eligible.length, scan2.tooSoon], [0, 1],
       'a same-day afternoon booking has nothing left to send — the call is its reminder');
  }

  console.log('7b. the scan finds pre-rule duplicates to cancel');
  {
    const d = makeDevice();
    const now = new Date('2026-08-29T12:00').getTime();
    const cls = [{ id: 1, name: 'Pınar Mahşeker', phone: '05338669933' }];
    const appts = [
      { id: 20, clientId: 1, status: 'confirmed', datetime: '2026-09-02T09:00', service: 'M', wa: { u: ['A24', 'A1'], t: 1 } },
      { id: 21, clientId: 1, status: 'confirmed', datetime: '2026-09-02T10:00', service: 'P', wa: { u: ['B24', 'B1'], t: 1 } },
    ];
    const scan = vm.runInContext(
      'rdWaBackfillScan(' + JSON.stringify(appts) + ',' + JSON.stringify(cls) + ',' + now + ')', d.ctx);
    is(scan.dupes.map(x => x.id), [21], 'the 10:00 booking\'s own reminder set is the duplicate');
    is(scan.already, 1, 'the 09:00 carrier keeps its set');
    is(scan.eligible, [], 'nothing new to schedule');
  }

  console.log('12. one visit, one reminder set — the group rules live');
  {
    // A second booking later the same day schedules NOTHING of its own.
    const d = makeDevice();
    d.store.rdns_wa_key_v1 = 'testkey';
    d.ctx.clients.push({ id: 7, name: 'Pınar Mahşeker', phone: '05338669933' });
    d.ctx.appointments.push(
      { id: 1, clientId: 7, status: 'confirmed', service: 'M', datetime: '2026-09-02T09:00', wa: { u: ['A24', 'A1'], d: '2026-09-02', t: 1 } },
      { id: 2, clientId: 7, status: 'confirmed', service: 'P', datetime: '2026-09-02T10:00' });
    vm.runInContext('rdWaSchedule(appointments[1])', d.ctx);
    await tick(); await tick();
    is(d.calls.length, 0, 'her 09:00 already carries the visit — the 10:00 sends nothing');
    is(d.ctx.appointments[1].wa, undefined, 'and stores nothing');
  }
  {
    // A booking EARLIER than the carrier takes the reminders over:
    // the new first is scheduled BEFORE the old set is cancelled.
    const d = makeDevice();
    d.store.rdns_wa_key_v1 = 'testkey';
    d.ctx.clients.push({ id: 7, name: 'Pınar Mahşeker', phone: '05338669933' });
    d.ctx.appointments.push(
      { id: 1, clientId: 7, status: 'confirmed', service: 'M', datetime: '2026-09-02T09:00', wa: { u: ['A24', 'A1'], d: '2026-09-02', t: 1 } },
      { id: 2, clientId: 7, status: 'confirmed', service: 'P', datetime: '2026-09-02T08:00' });
    d.ctx.reply = { ok: true, scheduled: [{ kind: 'r24', uid: 'N24' }, { kind: 'r1', uid: 'N1' }], skipped: [], results: [] };
    vm.runInContext('rdWaSchedule(appointments[1])', d.ctx);
    await tick(); await tick();
    is(d.calls.map(c => c.url.split('/wa/')[1]), ['schedule', 'cancel'],
       'new first scheduled first, old set cancelled after — a half-failure spams, never silences');
    is(JSON.parse(d.calls[0].opts.body).timeHHMM, '08:00', 'the messages now say 08:00 — when she must arrive');
    is(JSON.parse(d.calls[1].opts.body), { uids: ['A24', 'A1'] }, 'the 09:00\'s set dies');
    is(d.ctx.appointments[1].wa.u, ['N24', 'N1'], 'the 08:00 carries the visit now');
    is(d.ctx.appointments[0].wa.x, ['A24', 'A1'], 'the 09:00 keeps only the killed trace');
  }
  {
    // The same woman under TWO client records (one phone): still one visit.
    const d = makeDevice();
    d.store.rdns_wa_key_v1 = 'testkey';
    d.ctx.clients.push(
      { id: 71, name: 'Hamide Kucuk', phone: '0533 812 93 48' },
      { id: 72, name: 'HAMİDE KÜÇÜKOĞLU', phone: '05338129348' });
    d.ctx.appointments.push(
      { id: 1, clientId: 71, status: 'confirmed', service: 'Dolgu', datetime: '2026-09-01T13:00', wa: { u: ['A24', 'A1'], d: '2026-09-01', t: 1 } },
      { id: 2, clientId: 72, status: 'confirmed', service: 'Jel Pedikür', datetime: '2026-09-01T14:00' });
    vm.runInContext('rdWaSchedule(appointments[1])', d.ctx);
    await tick(); await tick();
    is(d.calls.length, 0, 'a duplicate client record does not earn her a second reminder set — the PHONE is the customer');
    const scan = vm.runInContext('rdWaBackfillScan(appointments, clients, ' + new Date('2026-08-29T12:00').getTime() + ')', d.ctx);
    is([scan.already, scan.grouped], [1, 1], 'and the scan reads the pair as one covered visit');
  }
  {
    // The carrier is CANCELLED → the reminders move to what is now first.
    const d = makeDevice();
    d.store.rdns_wa_key_v1 = 'testkey';
    d.ctx.clients.push({ id: 7, name: 'Sitare Hanım', phone: '05338669933' });
    const first = { id: 1, clientId: 7, status: 'confirmed', service: 'M', datetime: '2026-09-02T09:00', wa: { u: ['A24', 'A1'], d: '2026-09-02', t: 1 } };
    d.ctx.appointments.push(first,
      { id: 2, clientId: 7, status: 'confirmed', service: 'P', datetime: '2026-09-02T11:00' });
    first.status = 'cancelled';   // the caller flips status before rdWaCancel, as cancelAppt does
    d.ctx.reply = { ok: true, scheduled: [{ kind: 'r24', uid: 'N24' }, { kind: 'r1', uid: 'N1' }], skipped: [], results: [] };
    vm.runInContext('rdWaCancel(appointments[0])', d.ctx);
    await tick(); await tick();
    is(d.calls.map(c => c.url.split('/wa/')[1]), ['cancel', 'schedule'],
       'the dead booking\'s set dies, and the 11:00 inherits the visit');
    is(JSON.parse(d.calls[1].opts.body).timeHHMM, '11:00', 'timed off what is now her first appointment');
    is(d.ctx.appointments[1].wa.u, ['N24', 'N1'], 'she is never left reminder-less');
  }

  console.log('8. the manual panel no longer double-messages');
  {
    const m = html.match(/function r24AutoCovered\(g\)\{[\s\S]*?\n\}/);
    if (!m) { fail++; console.log('  ✗ r24AutoCovered not found in index.html'); }
    else {
      const d = makeDevice();
      vm.runInContext(m[0] + ';__r24=r24AutoCovered;', d.ctx);
      const covered = { wa: { u: ['U24', 'U1'] } };
      const bare = {};
      const emptyU = { wa: { t: 1 } };                      // both sends were past — u stripped
      is(vm.runInContext('__r24(' + JSON.stringify([covered]) + ')', d.ctx), true,
         'a booking with stored uids offers NO Generate');
      is(vm.runInContext('__r24(' + JSON.stringify([bare]) + ')', d.ctx), false,
         'a booking with no reminder stays generatable — the exception report');
      is(vm.runInContext('__r24(' + JSON.stringify([emptyU]) + ')', d.ctx), false,
         'a same-day booking whose sends were both past stays generatable');
      /* 13 Ekim 2026. Was: a mixed group errs toward the manual list. In the
         salon that erred the wrong way — the worker schedules ONE reminder
         per woman per day, so 15:00-with-uids beside 16:00-without is the
         worker working, not a gap. Listing it sent her a duplicate, and hid
         the customer who had no reminder at all in the same list. */
      is(vm.runInContext('__r24(' + JSON.stringify([covered, bare]) + ')', d.ctx), true,
         'one reminder in the group is the whole group covered — no duplicate');
      is(vm.runInContext('__r24(' + JSON.stringify([bare, bare]) + ')', d.ctx), false,
         'nobody reached at all is the real gap, and it stays generatable');
      is(vm.runInContext('__r24([])', d.ctx), false, 'an empty group is not "covered"');
    }
  }

  console.log('9. the answer mark on the appointment itself');
  {
    const m = html.match(/function rdWaAnsMark\(a, mini\)\{[\s\S]*?\n\}/);
    if (!m) { fail++; console.log('  ✗ rdWaAnsMark not found'); }
    else {
      const d = makeDevice();
      d.ctx.clients.push({ id: 7, name: 'Ayşe', phone: '05338669933' });
      vm.runInContext(m[0] + ';__mark=rdWaAnsMark;', d.ctx);
      const mk = (a, mini) => vm.runInContext('__mark(' + JSON.stringify(a) + ',' + !!mini + ')', d.ctx);
      is(mk({ id: 1, clientId: 7, status: 'confirmed', waAns: { v: 'confirm', at: 1 } }).includes('🟢'), true,
         'confirmed → the green dot (not the checkout tick)');
      const ch = mk({ id: 1, clientId: 7, status: 'confirmed', waAns: { v: 'change', at: 1 } });
      is(ch.includes('↻') && ch.includes('tel:+905338669933') && ch.includes('Ara'), true,
         'change → amber ↻ with 📞 Ara right on the row');
      is(mk({ id: 1, clientId: 7, status: 'confirmed', waAns: { v: 'change', at: 1 } }, true).includes('Ara'), false,
         'mini variant (tight calendar cells) drops the Ara button, keeps the mark');
      is(mk({ id: 1, clientId: 7, status: 'confirmed' }), '', 'no answer → no mark');
      is(mk({ id: 1, clientId: 7, status: 'cancelled', waAns: { v: 'confirm', at: 1 } }), '',
         'a cancelled booking shows no mark');
    }
  }
  {
    // A moved booking drops its answer — the question is asked afresh.
    const d = makeDevice();
    d.store.rdns_wa_key_v1 = 'testkey';
    d.ctx.clients.push({ id: 7, name: 'Ayşe', phone: '05338669933' });
    const a = { id: 42, clientId: 7, status: 'confirmed', datetime: '2026-09-02T11:00',
                wa: { u: ['U1'], t: 1 }, waAns: { v: 'confirm', at: 5 } };
    d.ctx.appointments.push(a);
    d.ctx.reply = { ok: true, scheduled: [], skipped: [], results: [] };
    vm.runInContext('rdWaReschedule(appointments[0])', d.ctx);
    await tick(); await tick();
    is(a.waAns, undefined, 'rdWaReschedule clears the old hour\'s answer');
  }

  console.log('10. the FX stale rule follows the Merkez Bankası calendar');
  {
    const m = html.match(/function rdFxExpectedDate\(now\)\{[\s\S]*?\n\}/);
    if (!m) { fail++; console.log('  ✗ rdFxExpectedDate not found'); }
    else {
      const d = makeDevice();
      vm.runInContext(m[0] + ';__exp=rdFxExpectedDate;', d.ctx);
      const exp = iso => vm.runInContext('__exp(new Date(' + JSON.stringify(iso) + '))', d.ctx);
      // 29 Aug 2026 is a Saturday; 28 Aug the Friday before; 31 Aug the Monday after.
      is(exp('2026-08-29T14:00'), '2026-08-28', 'Saturday expects Friday — Friday\'s rate is NOT stale');
      is(exp('2026-08-30T14:00'), '2026-08-28', 'Sunday still expects Friday');
      is(exp('2026-08-31T09:00'), '2026-08-28', 'Monday MORNING still runs on Friday\'s rate');
      is(exp('2026-08-31T14:00'), '2026-08-31', 'Monday afternoon expects Monday\'s fresh rate');
      is(exp('2026-09-01T09:00'), '2026-08-31', 'Tuesday morning runs on Monday\'s rate');
      is(exp('2026-09-02T14:00'), '2026-09-02', 'a working-day afternoon expects that day\'s rate');
      is('2026-08-28' < exp('2026-08-31T14:00'), true, 'a Friday rate on Monday afternoon IS stale');
      is('2026-08-28' < exp('2026-08-29T14:00'), false, 'a Friday rate on Saturday is NOT');
    }
  }

  console.log('11. checkout guards and the desk-side free times');
  {
    const mFree = html.match(/function rbFreeTimes\(staff, ds, dur\)\{[\s\S]*?\n\}/);
    const mStaff = html.match(/function rdStaffOn\(date\)\{[\s\S]*?\n\}/);   // rbFreeTimes reads the roster through it
    // The ladder of starts it offers (crown-config `starts`, Sep 2026) — pulled
    // in with CROWN absent, so its inline copy of the rule answers, same as a
    // page where crown-config failed to load.
    const mLad = html.match(/function rdStartLadder\(\)\{[\s\S]*?\n\}/);
    const mBlk = html.match(/function rdIsBlocker\(clientId\)\{[\s\S]*?\n\}/);
    const mPrc = html.match(/function rdPriceConfirm\(p\)\{[\s\S]*?\n\}/);
    if (!mFree || !mStaff || !mLad || !mBlk || !mPrc) { fail++; console.log('  ✗ guard/flow functions not found'); }
    else {
      const d = makeDevice();
      let confirms = [];
      // rbFreeTimes reads the roster (rdStaffOn → window.CROWN.rosterOn), so the
      // real crown-config.js is loaded into the device: Hannah is on it.
      d.ctx.window = d.ctx.window || {};
      vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'crown-config.js'), 'utf8'), d.ctx);
      d.ctx.confirm = q => { confirms.push(q); return false; };   // reception taps İptal
      vm.runInContext(mStaff[0] + '\n' + mLad[0] + '\n' + mFree[0] + '\n' + mBlk[0] + '\n' + mPrc[0]
        + ';__free=rbFreeTimes;__blk=rdIsBlocker;__prc=rdPriceConfirm;', d.ctx);
      d.ctx.clients.push({ id: 90, name: 'KAPALI — Personel', phone: '' }, { id: 91, name: 'Ayşe', phone: '05338669933' });
      d.ctx.appointments.push(
        { id: 1, clientId: 91, staff: 'Hannah', status: 'confirmed', datetime: '2026-09-03T10:00', duration: 60 },
        { id: 2, clientId: 91, staff: 'Hannah', status: 'cancelled', datetime: '2026-09-03T14:00', duration: 60 },
        { id: 3, clientId: 91, staff: 'Helen', status: 'confirmed', datetime: '2026-09-03T09:00', duration: 60 });
      const h = vm.runInContext('__free("Hannah","2026-09-03",60)', d.ctx);
      is(h.includes('10:00') || h.includes('10:30'), false, 'a booked hour blocks every start it overlaps');
      is(h.includes('09:00') && h.includes('14:00'), true, 'free starts offered — a CANCELLED booking blocks nothing');
      is(h[0], '08:00', 'the ladder starts at opening, 08:00');
      is(h.includes('09:30') || h.includes('11:30'), false, 'no half-hour start before 17:30 — a 60-minute job there would strand the hour after it');
      is([h.includes('17:30'), h.includes('18:00')], [false, true], 'no 17:30 either — lateHalfFrom is off since 2 Kasım 2026, the ladder is whole hours to 18:00');
      is(h.includes('18:30'), false, 'the last start is 18:00');
      is(h.length, 10, '11 rungs on the ladder, one taken by her 10:00');
      const he = vm.runInContext('__free("Helen","2026-09-03",60)', d.ctx);
      is(he.includes('09:00'), false, 'Helen loses her booked 09:00');
      is(he.includes('09:30'), false, 'Helen is on the same ladder — no half-hour starts before 17:30');
      is(vm.runInContext('__free("Nihal","2026-09-03",60)', d.ctx), null, 'no grid for an unknown column → null, not a guess');
      is(vm.runInContext('__blk(90)', d.ctx), true, 'KAPALI — Personel is the blocker');
      is(vm.runInContext('__blk(91)', d.ctx), false, 'a customer is not');
      is(vm.runInContext('__prc(1)', d.ctx), false, '₺1 asks, and İptal stops the write');
      is(vm.runInContext('__prc(1500)', d.ctx), true, '₺1.500 asks nothing');
      is(vm.runInContext('__prc(0)', d.ctx), true, '₺0 is allowed silently — sometimes real');
      is(confirms.length, 1, 'exactly one question was asked, for the ₺1');
    }
  }

  console.log('13. the booking confirmation — sent at once, one per customer-day');
  {
    const d = makeDevice();
    d.store.rdns_wa_key_v1 = 'testkey';
    d.ctx.clients.push({ id: 7, name: 'Ayşe Yılmaz', phone: '0533 866 9933' });
    d.ctx.appointments.push({ id: 42, clientId: 7, service: 'Manikür', status: 'confirmed', datetime: '2026-09-05T14:00' });
    d.ctx.reply = { ok: true, messageUid: 'MU1' };
    vm.runInContext('rdWaConfirmBooking(appointments[0])', d.ctx);
    await tick(); await tick();
    is(d.calls.length, 1, 'one fetch');
    is(d.calls[0].url, 'https://rd-buttons.royaldiamond.workers.dev/wa/confirm-booking', 'to /wa/confirm-booking');
    is(JSON.parse(d.calls[0].opts.body),
       { apptId: '42', phone: '905338669933', name: 'Ayşe Yılmaz', dateISO: '2026-09-05', timeHHMM: '14:00' },
       'the exact body — no scheduledAt anywhere');
    is(d.ctx.appointments[0].wa.c, 'MU1', 'the returned uid lands on wa.c');
    is(d.saved() >= 1, true, 'and is persisted');
    // A second slot the same day: one visit, one message.
    d.ctx.appointments.push({ id: 43, clientId: 7, service: 'Pedikür', status: 'confirmed', datetime: '2026-09-05T15:00' });
    vm.runInContext('rdWaConfirmBooking(appointments[1])', d.ctx);
    await tick(); await tick();
    is(d.calls.length, 1, 'the second same-day slot sends nothing');
    is(d.ctx.appointments[1].wa, undefined, 'and stores nothing');
    // A re-save / re-call of the sent booking: never twice.
    vm.runInContext('rdWaConfirmBooking(appointments[0])', d.ctx);
    await tick();
    is(d.calls.length, 1, 'a re-call for the sent booking sends nothing');
  }
  {
    // Two slots booked back-to-back, the first response still in the air:
    // the in-flight guard holds the line the wa.c mark cannot yet.
    const d = makeDevice();
    d.store.rdns_wa_key_v1 = 'testkey';
    d.ctx.clients.push({ id: 7, name: 'Pınar Mahşeker', phone: '05338669933' });
    d.ctx.appointments.push(
      { id: 1, clientId: 7, service: 'M', status: 'confirmed', datetime: '2026-09-05T09:00' },
      { id: 2, clientId: 7, service: 'P', status: 'confirmed', datetime: '2026-09-05T10:00' });
    d.ctx.reply = { ok: true, messageUid: 'MU9' };
    vm.runInContext('rdWaConfirmBooking(appointments[0]); rdWaConfirmBooking(appointments[1]);', d.ctx);
    await tick(); await tick();
    is(d.calls.length, 1, 'one message for the visit, even with both sends racing');
  }
  {
    // Dormant without the key; the KAPALI blocker and a bad phone never fetch.
    const d = makeDevice();
    d.ctx.clients.push({ id: 7, name: 'Ayşe', phone: '05338669933' });
    d.ctx.appointments.push({ id: 1, clientId: 7, status: 'confirmed', datetime: '2026-09-05T14:00' });
    vm.runInContext('rdWaConfirmBooking(appointments[0])', d.ctx);
    await tick();
    is(d.calls.length, 0, 'no key → dormant');
    const d2 = makeDevice();
    d2.store.rdns_wa_key_v1 = 'testkey';
    d2.ctx.clients.push({ id: 9, name: 'KAPALI — Personel', phone: '05338669933' }, { id: 10, name: 'Bozuk Numara', phone: '12345' });
    d2.ctx.appointments.push(
      { id: 2, clientId: 9, status: 'confirmed', datetime: '2026-09-05T14:00' },
      { id: 3, clientId: 10, status: 'confirmed', datetime: '2026-09-05T15:00' });
    vm.runInContext('rdWaConfirmBooking(appointments[0]); rdWaConfirmBooking(appointments[1]);', d2.ctx);
    await tick();
    is(d2.calls.length, 0, 'KAPALI and a mangled phone send nothing');
  }
  {
    // A failed send: logged and carried on — nothing stored, no toast, and
    // the day stays open so a later booking can still earn its message.
    const d = makeDevice();
    d.store.rdns_wa_key_v1 = 'testkey';
    d.ctx.clients.push({ id: 7, name: 'Ayşe', phone: '05338669933' });
    d.ctx.appointments.push({ id: 1, clientId: 7, status: 'confirmed', datetime: '2026-09-05T14:00' });
    d.ctx.reply = { ok: false, error: { code: 'TEMPLATES_NOT_CONFIGURED', message: 'fill WA_CONF' } };
    vm.runInContext('rdWaConfirmBooking(appointments[0])', d.ctx);
    await tick(); await tick();
    is(d.calls.length, 1, 'the send was attempted');
    is(d.ctx.appointments[0].wa, undefined, 'a failure stores nothing');
    is(d.toasts.length, 0, 'and raises no toast — log and carry on');
    d.ctx.reply = { ok: true, messageUid: 'MU2' };
    vm.runInContext('rdWaConfirmBooking(appointments[0])', d.ctx);
    await tick(); await tick();
    is(d.ctx.appointments[0].wa.c, 'MU2', 'a retry after the failure can still send');
  }
  {
    // The reminder callback landing AFTER the confirmation must not wipe
    // wa.c — and the cancel keeps the trace too: sent is sent.
    const d = makeDevice();
    d.store.rdns_wa_key_v1 = 'testkey';
    d.ctx.clients.push({ id: 7, name: 'Ayşe Yılmaz', phone: '05338669933' });
    d.ctx.appointments.push({ id: 42, clientId: 7, service: 'M', status: 'confirmed', datetime: '2026-09-05T14:00' });
    d.ctx.reply = { ok: true, messageUid: 'MUC' };
    vm.runInContext('rdWaConfirmBooking(appointments[0])', d.ctx);
    await tick(); await tick();
    d.ctx.reply = { ok: true, scheduled: [{ kind: 'r24', uid: 'U24' }], skipped: [] };
    vm.runInContext('rdWaScheduleNow(appointments[0])', d.ctx);
    await tick(); await tick();
    is(d.ctx.appointments[0].wa.u, ['U24'], 'the reminder uids land');
    is(d.ctx.appointments[0].wa.c, 'MUC', 'and wa.c survives the reminder callback');
    d.ctx.reply = { ok: true, results: [{ uid: 'U24', ok: true }] };
    vm.runInContext('rdWaCancelUids(appointments[0])', d.ctx);
    await tick(); await tick();
    is(d.ctx.appointments[0].wa.x, ['U24'], 'cancel moves the uids to the killed trace');
    is(d.ctx.appointments[0].wa.c, 'MUC', 'and wa.c survives the cancel too');
  }

  console.log('9. the covered row labels a lone uid by the rule that chose it');
  {
    const d = makeDevice();
    d.ctx.cObj = () => ({ id: 7, name: 'Ayşe Yılmaz', phone: '05338669933' });
    const label = a => {
      const html = vm.runInContext('r24AutoHtml(' + JSON.stringify([a]) + ')', d.ctx);
      return (html.match(/Otomatik · ([^<]*)</) || [])[1];
    };
    is(label({ id: 1, clientId: 7, datetime: '2026-09-15T14:00', wa: { u: ['U24'] } }),
       '24 saat kala planlandı (gönderim 14:00)',
       'a 14:00 start with one uid: the call covers the 2-hour, so this is the 24-hour reminder');
    is(label({ id: 2, clientId: 7, datetime: '2026-09-15T08:50', wa: { u: ['U24'] } }),
       '24 saat kala planlandı (gönderim 08:50)',
       '08:50 is the first start the call covers — still the 24-hour one');
    is(label({ id: 3, clientId: 7, datetime: '2026-09-15T08:00', wa: { u: ['U1'] } }),
       '2 saat kala planlandı (gönderim 06:00)',
       'an 08:00 start with one uid is the same-day case: only the 2-hour went');
    is(label({ id: 4, clientId: 7, datetime: '2026-09-15T14:00', wa: { u: ['U24', 'U1'] } }),
       '24s ve 2s planlandı (gönderim 14:00 ve 12:00)',
       'two uids keep the combined label untouched');
  }

  console.log('');
  console.log(fail ? `✗ ${fail} FAILED, ${pass} passed` : `✓ all ${pass} passed`);
  process.exit(fail ? 1 : 0);
})();
