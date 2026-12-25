/* ============================================================================
   Royal Diamond — Crown Board roster
   ----------------------------------------------------------------------------
   THIS IS THE ONE PLACE TO ADD OR REMOVE A TECHNICIAN.

   Add a line to `operators` below and everything picks her up on the next
   refresh: both TV boards (timers.html) and reception's monitor inside the main
   app. Nothing else needs editing.

       { key:'sara', name:'Sara', photo:'op-sara.png' }

   `key`   is what her jobs are filed under in Firebase. Lower case, no spaces,
           and it must never change once she has worked a day — the records
           already written are keyed by it.
   `name`  is what the boards show.
   `photo` is her picture, shown under her name on the boards and in reception's
           monitor. Drop the file next to this one and name it here. Leave it
           out and her tile simply shows no picture — nothing else changes.

   HOW LONG SHE GETS is no longer written here. Every technician runs on 60
   minutes — the one length offered in `slotChoices` below, shown on the Aylık
   page behind the owner password. A new name added here runs on 60 from her
   first minute.

   A technician who has left: take her line out and her tiles stop appearing.
   The sessions she already earned stay in Firebase for the commission.

   A technician who has left but must STAY on the books — her salary page,
   the takings history, her final pay all still read her line — keeps her
   line and gets `hiddenOnBoard: true` on it instead. That flag means one
   thing: keep her in the system, keep her off the wall board. The TV boards
   (timers.html) skip her tile; the main app, the booking page and every
   salary screen still see her exactly as before.

   A technician who STARTS on a known day gets `joinedOn: 'YYYY-MM-DD'`. She is
   in the roster from that day and out of every earlier one, so the diary, the
   booking page and the gap-filler only offer her from the day she actually
   began, and last month's screens stay exactly as they were.

   A technician who has left on a KNOWN DAY also gets `leftOn: 'YYYY-MM-DD'`.
   From that day on she is no longer somebody who is working: the diary's
   staff columns, the online booking availability and the free-time finder
   ask `rosterOn(date)` below and she is not in the answer for that date or
   any later one. Every earlier date still lists her, so her old bookings and
   tills keep their column — and every screen that counts money (salary,
   Aylık, kesinti, avans, komisyon, kasa) never asks rosterOn at all, so she
   stays on all of those in full.

   A technician who works only SOME DAYS OF THE WEEK gets `workdays`, an
   array of weekday numbers, 0 = Pazar … 6 = Cumartesi:

       { key:'zara', name:'Zara', hiddenOnBoard: true, hiddenOnDash: true, workdays: [1, 4] }

   is Pazartesi and Perşembe. `rosterOn(date)` leaves her out on every other
   weekday, so the diary's columns, the booking page, Uygun Saat Bul, the
   fill-call list and the worker's gap-filler all stop offering her the days
   she is not here — that one function is the gate they all ask. Leave
   `workdays` out and she works every open day, which is how Helen, Lissa
   and Hannah are written. The `leftOn` test still comes first: a technician
   who has left is out whatever her workdays say.
   THE RULE FAILS OPEN. A `workdays` that is missing, not an array, empty, or
   holds anything that is not a number 0–6 counts as "every day". A typo must
   never silently delete a technician's column — a wrong column is noticed
   in a minute, a missing one is noticed when a customer arrives.
   The money screens never ask rosterOn, so `workdays` changes nothing about
   what she is paid.

   ONE FILE, TWO RUNTIMES. The browser pages read it as window.CROWN, as they
   always have. The Cloudflare worker (worker/src/index.js) imports this same
   file — wrangler bundles it in at deploy — so the automatic gap-filler asks
   the very same serviceSkill, fillOrder, notBefore, gapFill and reviewAsk
   written here.
   That is why the file sets a plain `var CROWN` and exposes it at the bottom:
   a change to any of those settings needs a git push for the pages AND a
   `wrangler deploy` from the worker folder for the cron. Nothing in this file
   may touch `window` or `document` at load time — the worker has neither.
   ========================================================================== */
var CROWN = {

  operators: [
    /* The ORDER of this array is the order of the columns, left to right:
       Helen, Lissa, Zara, Beyhan, Hannah. The wall shows whoever is not
       hiddenOnBoard, in this order — today that is Helen, Lissa, Hannah,
       with Zara and Beyhan off the wall. The diary's columns for a day are
       the same order minus anyone not working that day (leftOn, workdays —
       see rosterOn), so the day-to-day picture is:
         Pazartesi          Helen, Lissa, Zara, Hannah
         Salı/Çarş/Cuma/Cmt Helen, Lissa, Hannah
         Perşembe           Helen, Lissa, Zara, Beyhan, Hannah

       RECEPTION'S DASHBOARD is a separate question from the wall, and the
       flag for it is `hiddenOnDash`. The wall hides whoever has
       hiddenOnBoard; the dashboard hides whoever has hiddenOnDash. Beyhan
       carries only the first, so she is off the television and ON reception's
       grid on her day. Zara carries both and stays off each.
       Take the hiddenOnBoard flag off a line and she appears on the wall in
       this position without any other line changing. */
    { key:'helen',  name:'Helen',  photo:'op-helen.png'  },
    { key:'lissa',  name:'Lissa',  photo:'op-lissa.png'  },
    /* Zara is temporary staff — no photo on purpose, her tile shows none.
       hiddenOnBoard keeps her OFF THE WALL BOARD and nothing else: her key,
       her manikur/pedikur skills, her diary column, her online booking
       availability and every salary screen still see her. workdays: she is
       here Pazartesi and Perşembe only, so on the other days the diary
       shows no column for her and nothing automatic offers her. */
    /* Emma — nails, every open day, from 3 Kasım 2026. She is on COMMISSION
       ONLY: 40% of her own client income, no salary (index.html carries the
       rate, as it does for everyone). The owner's other instruction about her
       is in index.html too: Helen's 25% is not worked out from anything Emma
       generates — RD_NO_BONUS_FROM there is the one place that decides it.
       `joinedOn` keeps her off every date before she started. No photo yet, so
       hiddenOnBoard keeps her tile off the television; take that flag off once
       there is a photograph and she appears on the wall with the others. */
    { key:'emma',   name:'Emma',   hiddenOnBoard: true, joinedOn: '2026-11-03' },
    /* Haley, from 6 Kasım 2026 — manikür ve pedikür, Emma'nın yanında, çünkü
       bu dizi sütun sırasıdır. Maaşlı: aylık 1.000 USD, ikinci bir karara
       kadar komisyon yok — bu yüzden TECH_COMM_RATES'te oranı sıfırdır ve
       DED_RATES'te (Crown Board'un %12 düzeni) hiç yoktur.
       Fotoğrafı 9 Kasım 2026'da geldi, bu yüzden hiddenOnBoard kalktı ve
       duvardaki televizyonda Hannah'nın yanında görünüyor. */
    { key:'haley',  name:'Haley',  photo:'op-haley.png', joinedOn: '2026-11-06' },
    { key:'zara',   name:'Zara',   hiddenOnBoard: true, hiddenOnDash: true, workdays: [1, 4] },
    /* Beyhan — brows and lashes, NOT nails: kas and kirpik in serviceSkill
       below, never manikur, pedikur or agda, so the diary warns, and the
       booking page and the gap-filler refuse, a manicure with her. SALI AND
       PERŞEMBE, restored 30 Eylül 2026. The Tuesday came off on 28 Eylül and
       went back on two days later at the owner's word — her printed Kaş &
       Kirpik card advertises "Salı & Perşembe", so the diary has to match the
       card or customers ring for a day nobody can book. That one array is the
       gate: the diary, the booking page, Uygun Saat Bul and the gap-filler all
       read it, so she appears on exactly the days it names and no others.
       No photo. hiddenOnBoard keeps her off the TELEVISION; she has no
       hiddenOnDash, so reception's dashboard grid shows her column on both her
       days, which is where the desk needs to see it.
       She is on commission only (80% of her own client income, no salary,
       paid monthly) — that is written on the money screens in index.html,
       not here. */
    /* Cumartesi 14 Kasım 2026: Beyhan bugün de içeride, sahibinin sözüyle.
       Haftası değişmedi — extraDays yalnız o günü açar, gün geçince kendi
       kendine kapanır ve geri alınacak bir şey kalmaz. */
    { key:'beyhan', name:'Beyhan', hiddenOnBoard: true, workdays: [2, 4],
      extraDays: ['2026-11-14'],
      /* HER OWN LIST, with how long each one takes. The owner wrote both out
         on 1 Ekim 2026, and this is the whole of what she renders — she does
         NOT do lash extensions (Klasik Kirpik, Volume/Rus, Kirpik Dolgu,
         Kirpik Çıkarma), which the serviceSkill groups below would otherwise
         have let reception and the gap-filler send her.

         Where an operator carries this map it WINS over the groups: canDo,
         skilledOn, her own page and the duration the diary fills in all read
         it. The three the salon's menu has no line for are hers from her
         printed card; they go on the booking page in the same patch so a
         customer who reads the card can find them.

         The number is minutes, and 0 would mean "no idea" — every one here
         is a real figure from the owner, not a default. */
      services: {
        'Altın Oran Kaş Alımı':    30,
        'Kaş Boyama':              30,
        'Kaş Laminasyon':          60,
        'Kirpik Lifting & Boyama': 60,
        'Kaş Vitamini (dermapen)': 60,
        'Kaş Silme (solüsyon)':    60,
        'Microblading':            90,
        'Pudralama':               90
      } },
    /* Hannah's commission is STOPPED. From `commissionPausedSince` (that day
       included) her jobs earn no commission on any screen that counts money;
       everything she earned BEFORE that date stays exactly as it was, and her
       base salary is not touched — this is the commission only. The salary
       page says "Komisyon durduruldu" next to her name while this is on.
       To start her commission again: set commissionPaused to false. Leave
       `commissionPausedSince` where it is — it is the answer to "from when
       was it stopped". (Note: switching it back on mid-month lets the days of
       that month from the date onward earn again; if the paused stretch must
       stay unpaid, flip the flag at the start of a month or record those jobs
       as ✂️ kesinti.) */
    /* Hannah LEFT on 22 Ekim 2026 — her last working day. `leftOn` is the day
       AFTER it, because rosterOn() counts her out from that date onward and
       every earlier date must keep her exactly as it was: her columns in the
       diary, her tills, her salary and her commission history are all still
       there to be read. From 23 Ekim she is simply not someone who works
       here — the diary's staff columns, the online booking page, Uygun Saat
       Bul, the fill-call list and the worker's gap-filler all ask rosterOn
       and none of them will offer her again. Her line STAYS in this file:
       taking it out would take her final pay and her history with it. */
    { key:'hannah', name:'Hannah', photo:'op-hannah.png',
      leftOn: '2026-10-23', hiddenOnBoard: true,
      commissionPaused: true, commissionPausedSince: '2026-08-01' },
    /* Saeideh left at the end of June 2026 and was never in this list at all,
       which made her own two bookings — one of them ₺3.500 of completed work —
       read as records against a stranger. She belongs here with a leftOn, the
       same as Hannah: the roster then leaves her out of every day from 30
       Haziran onward, no column appears anywhere, and her June work is simply
       June work again instead of something the clean-up has to be told to
       leave alone. Her 50% rate lives in TECH_COMM_RATES and is untouched.

       BACK FOR GOOD — 20 Kasım 2026, at the owner's word. She was first
       brought back for the single Saturday of 14 Kasım, fenced by a
       joinedOn/leftOn pair; leftOn is now GONE. joinedOn stays at
       '2026-11-14', so that Saturday keeps its column and from it she is
       on the roster every day, with no end date, exactly like any other
       technician. hiddenOnDash is gone too — that flag was the second
       thing keeping her off the grid. hiddenOnBoard STAYS until she has a
       photograph: without op-saeideh.png the television would show an
       empty tile. Drop that flag the day the picture lands in the repo
       and she joins the other girls on the wall.
       THE COST, written down rather than discovered: a line holds one
       spell, not two. joinedOn shuts her out of June, so her two June
       bookings have no diary column — the money screens never ask
       rosterOn, so the ₺3.500 is untouched on every page that counts it.
       That is the price of having her on the grid now, and it is paid.
       HER SKILLS: she is in no serviceSkill list and carries no services
       map of her own, which is right — her work is facials and beauty
       treatments, and canDo rule 3 leaves those open to her. A manicure
       or a pedicure would be REFUSED: those two groups name their
       technicians and she is not among them. */
    { key:'saeideh', name:'Saeideh',
      joinedOn: '2026-11-14', hiddenOnBoard: true }
  ],

  /* ── How long each technician gets ──────────────────────────────────────────
     One number per technician, and it does two jobs at once:

       · the Crown Board countdown — her limit for EVERY kind of work, manicure
         and pedicure alike, so a tile is read the same way whatever she is on;
       · the online booking page — how much of her day one appointment takes,
         so the next start she is offered is this long after the last one.

     The two used to be set apart, which is how a technician could be given
     more time at the chair than the diary left room for. They are the same
     number now — 60 minutes for everyone — shown on the Aylık page behind the
     owner password.

     It is stored in Firebase at `timers/limits/<key>` so every screen agrees —
     the wall boards, reception's monitor and the customer's booking page all
     read the one value. `setSlots` below is what puts it into this object when
     it arrives; nothing writes to `slotMins` by hand.

     Doksan dakika seçeneği kaldırıldı; Firebase'de kalmış eski 90 değerleri
     normSlot testinden geçemeyip slotDefault'a, yani 60'a düşer — elle
     temizlemeye gerek yok. */
  slotChoices: [60],
  slotDefault: 60,
  slotMins: {},        // key -> 60, filled from Firebase at runtime

  /* ── When the salon is CLOSED ───────────────────────────────────────────────
     THIS IS THE ONE PLACE. The customer booking page, the Gap Report, the
     checkout calendar, auto-rebook and the diary's own save all ask
     isClosedDay() below — change these two lists and every screen follows.

     closedWeekdays — the weekly closing days, as weekday numbers:
       0=Pazar, 1=Pazartesi … 6=Cumartesi. Today that is Sunday only.

     closedDates — one-off closures: a bayram, a public holiday, a day the
     salon simply shuts. One 'YYYY-MM-DD' string per day, e.g.:

       closedDates: ['2026-10-29', '2027-01-01'],

     Add the date and the booking page greys it out with "Kapalı" the same
     as a Sunday; remove it when the day is past (stale ones are harmless —
     a date already gone blocks nothing). Bookings ALREADY in the diary on a
     date you close are never touched: the dashboard raises a 🚫 line
     listing them so reception can ring each customer.

     openDates — one-off OPENINGS: a date that falls on a weekly closing day
     but the salon opens anyway (a busy bayram week, a Sunday worked as an
     exception). Same 'YYYY-MM-DD' strings. A date here overrides the
     closedWeekdays rule for that one day and NOTHING else: every other
     Sunday stays closed, and a date that somehow sits in BOTH lists counts
     as closed — when the two disagree, the salon stays shut. Stale past
     dates are as harmless here as in closedDates. */
  closedWeekdays: [0],
  /* 1 Ocak 2027 — yılbaşı, salon KAPALI. 25 Aralık 2026, sahibinin sözüyle:
     bayram döneminde her gün açığız, yalnız 1 Ocak kapalı. */
  closedDates: ['2026-09-04', '2027-01-01'],
  /* 27 Aralık 2026 Pazar — TEK SEFERLİK AÇIK. Yalnız o Pazar: diğer bütün
     Pazarlar closedWeekdays yüzünden kapalı kalır, çünkü openDates sadece o
     günün haftalık kuralını kaldırır, başka hiçbir şeyi değiştirmez.
     DİKKAT — bu dosya worker'a da paketleniyor: boşluk doldurucunun Pazar'ı
     açık görmesi için git push'tan sonra `npx wrangler deploy` şart. Yalnız
     push edilirse site Pazar'ı açık gösterir ama otomatik doldurucu hâlâ
     kapalı sanar ve kimseye saat teklif etmez.
     Worker'ın saati Pazartesi–Cumartesi çalışır, yani Pazar'ın boşluklarını
     satan gün CUMARTESİ'dir; Pazar günü içinde otomatik bir tur yoktur. */
  openDates: ['2026-09-06', '2026-12-27'],  // 6 Eylül · 27 Aralık — tek seferlik

  /* When the salon OPENS, HH:MM. Today this drives one rule: the 2-hour
     WhatsApp reminder goes only to appointments whose one-hour phone-call
     moment falls before reception is at the desk (this time minus ten
     minutes) — everyone later gets the 1 SAAT KALA call instead. Keep in
     step with WA_OPEN in worker/wrangler.toml, which applies the same rule
     at the worker's end. */
  openTime: '08:00',

  /* THE LADDER OF START TIMES — the one place it is written.
     Every job is 60 minutes (slotDefault above), so a start on the half hour
     strands the hour after it: a 10:30 start blocks 11:00 and leaves
     11:30–12:00 too short for anybody. So a NEW start is offered on the whole
     hour only, from `first` to `last`.

     `lateHalfFrom` used to make one exception — from that time on a :30 start
     was offered too, on the grounds that at the end of the day it strands
     nothing. It is OFF from 2 Kasım 2026 at the owner's word ("can we lose
     the 17.30 not to show"): set it to a time to bring the late half hours
     back, leave it null and the ladder is whole hours end to end.
     This is what may be OFFERED, never what exists: the diary's columns, the
     free-time finder, the customer's booking page, the availability the
     salon publishes and the Gap Report all read it, and a booking already
     sitting on a :30 stays exactly where it is and shows exactly as before.
     If the job length ever stops being 60 minutes, change `step` here and
     nothing else. */
  starts: { first:'08:00', last:'18:00', step:60, lateHalfFrom:null },
  hmToMin: function(hm){ var p = String(hm || '').split(':'); return (+p[0] || 0) * 60 + (+p[1] || 0); },
  minToHm: function(m){ var p = function(n){ return (n < 10 ? '0' : '') + n; }; return p(Math.floor(m / 60)) + ':' + p(m % 60); },
  // May a NEW booking be offered starting at this minute of the day?
  canStartAt: function(mins){
    var s = this.starts, m = Number(mins);
    var first = this.hmToMin(s.first), last = this.hmToMin(s.last);
    if (isNaN(m) || m < first || m > last) return false;
    if ((m - first) % s.step === 0) return true;
    // No lateHalfFrom (null, '', missing) means no half-hour starts at all —
    // the ladder is whole hours. Guarded here rather than at the caller so
    // every screen that asks this question gets the same answer.
    var half = String(s.lateHalfFrom || '');
    if (!/^\d{1,2}:\d{2}$/.test(half)) return false;
    return m % 30 === 0 && m >= this.hmToMin(half);
  },
  // Every start that may be offered, as minutes of the day, first to last.
  startLadder: function(){
    var out = [], s = this.starts, a = this.hmToMin(s.first), b = this.hmToMin(s.last);
    for (var m = a; m <= b; m += 30) if (this.canStartAt(m)) out.push(m);
    return out;
  },
  // The same ladder as 'HH:MM' — what the pages print and publish.
  startLadderHM: function(){ var self = this; return this.startLadder().map(function(m){ return self.minToHm(m); }); },
  // The first offered start at or after this minute; null when the day has none left.
  nextStartFrom: function(mins){
    var l = this.startLadder(), m = Number(mins) || 0;
    for (var i = 0; i < l.length; i++) if (l[i] >= m) return l[i];
    return null;
  },


  /* FILLING A GAP — how far ahead a customer must be booked before the
     fill-call list may suggest moving her into it. Moving somebody up by a
     day or two adds no booking: it relocates one and opens a fresh gap where
     she was, with no time left to re-sell it. So the list only offers a
     customer whose EXISTING booking is at least this many days after the gap
     being filled. Whole days, counted from the gap day: 3 means a gap on the
     11th is offered bookings from the 14th on. Change it here and nothing
     else. */
  fillMinDaysAhead: 3,

  /* ── WHO CAN DO WHAT, and whose empty hours are sold first ────────────────
     serviceSkill — for each GROUP of services, the technicians who perform
     it, best first. The groups are the headings of the service list the
     booking page and the diary already use (💅 MANİKÜR, 🦶 PEDİKÜR,
     👁 KİRPİK, 🤨 KAŞ, 🪒 AĞDA); serviceGroup() below sorts any service
     name into one by its wording, so "Jel Pedikür" is pedikur, "Kaş
     Laminasyon" is kas, and "Bıyık / Çene Ağda" — the lip and chin wax;
     there is no separate lip category in the list — is agda. Every path
     asks canDo() below, and they answer it two different ways:
       · the DIARY WARNS. Reception's booking form labels a technician who
         is not down for the service ("— bu hizmeti yapmıyor") but leaves her
         selectable, and saving — a new booking, or an edit that changes the
         pairing — asks once ("Yine de kaydedilsin mi?") and goes ahead if she
         says yes. Reception knows the staff better than this list does.
       · EVERYTHING AUTOMATIC OR CUSTOMER-FACING REFUSES. The customer booking
         page, the online request handler, Uygun Saat Bul, the fill-call list
         and the automatic gap-filler never offer or book a technician for a
         service she is not listed under. If the only technician who can do a
         service is busy, the answer is "no availability" — nobody is
         substituted quietly. A machine offering a customer the wrong
         technician is a problem; reception overriding on purpose is not.
     A service that fits no group ("Güzellik Uygulaması", "Diğer / Other") is
     open to everyone, and so is a name that is not a technician at all
     (Manager).

     fillOrder — whose empty hours the gap-filler offers FIRST. Helen is 95%
     manicures and already in demand: her gaps fill themselves. Lissa is
     growing. Hannah has the most to fill. A technician on the roster but not
     in this list is taken after the ones that are.

     notBefore — no gap-fill offers for a technician's hours dated before
     this date. It is the SLOT's date that is judged, not the day the run
     happens: with 2026-09-14 here, a run on the 11th offers her Monday
     the 14th and leaves her Friday and Saturday alone. Remove her line
     when the date is past (a past date blocks nothing). */
  staffPrefs: {
    serviceSkill: {
      manikur: ['helen', 'lissa', 'zara', 'hannah', 'emma', 'haley'],
      pedikur: ['helen', 'lissa', 'zara', 'hannah', 'emma', 'haley'],
      // Beyhan is in neither list: she carries her own `services` map above,
      // which answers for her instead. She does brow work and the lash LIFT,
      // not lash extensions, and these groups are too coarse to say that.
      kirpik:  ['lissa', 'hannah'],             // Helen does not do lashes
      kas:     ['helen'],                       // Altın Oran, Kaş Boyama, Laminasyon, Microblading
      agda:    ['helen']                        // Helen only — every wax, the lip/chin wax included
    },
    /* Emma first, for the reason the order has always followed: whoever has
       the most to fill. She started on 3 Kasım with an empty book, so her
       hours are the ones worth offering before anybody else's. Move her down
       this list the day that stops being true. (rosterOn still gates it — she
       is not offered on any date before she joined.) */
    fillOrder: ['haley', 'emma', 'hannah', 'lissa', 'helen'],
    notBefore: { hannah: '2026-09-14' }
  },

  /* ── THE AUTOMATIC GAP-FILLER (worker/src/index.js, on a cron) ────────────
     It runs in the Cloudflare worker every hour 09:00–18:00 Monday to
     Saturday, with every salon device switched off: it reads the diary from
     Firebase, walks the empty hours today, tomorrow, +2, +3 and +4 in fillOrder,
     and sends ONE customer ONE WhatsApp offer per slot — the fixed marketing
     template in worker/templates/gapfill-offer.md, no name, no variables.

     enabled   — the kill switch. false: the hourly run logs "switched off"
                 and reads nothing, sends nothing. (The app's panel also has
                 a ⏸ Durdur button that pauses it without a deploy.)
     dryRun    — LIVE since 14 Eylül 2026, when Meta approved the template.
                 true: every run works out exactly what it would send,
                 writes that list to Firebase (rdns_gapfill_v1/runs, shown
                 in the app's panel) and sends NOTHING. Set it back to true
                 and `wrangler deploy` to rehearse again without sending.
     dailyCap  — hard ceiling of real messages per salon day, re-runs
                 included: what the day's log already holds counts against it.
                 Was 5 for the first live day (14 Eylül 2026) as a safety
                 limit; 25 since 15 Eylül, that day having gone 5 sent,
                 0 failed, no complaints.
     holdMinutes — an offered slot is "teklif edildi" for this long: no other
                 customer is offered it. When the time is up with no booking
                 it is released on the next run, automatically. 45 clears
                 before the next hourly run, so a silent customer's slot is
                 re-offered at the top of the next hour instead of sitting
                 dead (it was 120 on the first live day).
     daysAhead — how many days are worked, today first: 5 = today … +4.
     cooldownDays — a customer hears from the gap-filler at most once in this
                 many days, whatever the slot.
     noticeMinutes — a slot TODAY must start at least this far ahead.
     dueAfterDays / dueUntilDays — who counts as DUE. A customer with no
                 booking ahead is offered a gap only if her last visit was
                 between these many days ago: sooner and she is not due
                 yet, later and she belongs to the win-back template, not
                 to a gap. THE DUE COME FIRST — a due customer in the chair
                 is a visit the till would not otherwise have had. A
                 customer who HOLDS a booking further out (a pull-forward)
                 is used only when no due customer is left for the slot:
                 moving her up relocates a booking and opens a gap where
                 she was, so on its own it adds nothing.
     cancelledWindowDays — THE SECOND WAY IN. A woman who CANCELLED a
                 booking she still wanted — the appointment was ahead of
                 her when she cancelled it — and has nothing in the diary
                 now is the best person to offer an empty hour to: she has
                 already said she wants one. The due window cannot see her
                 (she may have been in last week), so the gap-filler also
                 reads the app's cancel log and offers her, if the
                 cancellation is within this many days. Her phone is found
                 through the cancelled appointment's client record, never
                 guessed from a name two customers share. THE CANCELLED
                 COME FIRST, before the due; the Gap Report's "neden"
                 column says "12 Eyl iptal" for her, not "son ziyaret".
                 A row closing off an hour that had already passed does
                 not count, and neither does the 24 Ağustos "toplu
                 kapatma" sweep, ever.
                 WHY 14 AND NOT 30: the first preview on 15 Eylül 2026
                 found about 74 women with a cancellation in the last 30
                 days. At a cap of 25 a day that pool would crowd the
                 due-route customers out for three days, and would put an
                 unusual burst of marketing messages through the one
                 number whose quality rating the appointment reminders
                 depend on. Fourteen days is the fresher half of that
                 pool, and the half likelier to book.
     cancelMinNoticeHours — how much NOTICE she gave: a cancel-log row
                 counts on this route only when the appointment was at
                 least this many hours after the moment she cancelled.
                 24 means a woman who cancels on the morning of her
                 appointment is NOT chased — that is Bülent's decision,
                 not a rounding choice, so do not "tidy" this number. The
                 argument runs the other way too, and it is not wrong:
                 she wanted the hour, and she still needs her nails
                 done. Set this to 0 and deploy, and same-day cancellers
                 are back in (any row whose hour was still ahead of her
                 when she cancelled then counts). This is also what keeps
                 out a row that merely closed off an hour already gone.
     offerNoShows — false: a woman whose row says "gelmedi" is NOT offered
                 anything on that route. Holding an hour for somebody with
                 a record of not turning up costs a real slot, so this is
                 off by default; set it to true and deploy to include
                 her — Bülent's decision, not the program's.
     Every customer, on either route, also needs a usable phone, no
     booking within fillMinDaysAhead days of the gap, no offer in the last
     cooldownDays and no offer for that same day, ever; the daily cap, one
     offer per phone per run and the serviceSkill check all apply to her
     alike; the KAPALI blocker and anyone opted out (waOptOut on her
     record, "STOP" or "mesaj istemiyor" in her notes, or the panel's 🚫)
     are never offered anything. */
  gapFill: {
    enabled: true,
    dryRun: false,
    dailyCap: 25,
    holdMinutes: 45,
    daysAhead: 5,
    cooldownDays: 7,
    noticeMinutes: 60,
    dueAfterDays: 10,
    dueUntilDays: 120,
    cancelledWindowDays: 14,
    cancelMinNoticeHours: 24,
    offerNoShows: false
  },

  /* THE AUTOMATIC GOOGLE REVIEW REQUEST — the worker's evening run
     (runReviewAsk in worker/src/index.js, the last tick of the gap-filler's
     cron, at sendHourLocal on the salon clock). It asks a customer who was
     in the chair in the last lookbackDays days AND was marked 😊 Memnun at
     checkout to leave a Google review; the message is the approved
     MARKETING template pyz_google_yorum_istegi, whose button lands on the
     Royal Diamond review page. 'Memnun değil', 'sorulmadı' and a record
     with no satisfaction answer at all are never asked — Bülent's decision,
     15 Eylül 2026: a review request is an invitation to a public star
     rating. Bundled into the worker like gapFill: a change here is a push
     AND a wrangler deploy.
       enabled        the kill switch.
       dryRun         true = the run records what it WOULD send under
                      rdns_review_v1/runs and sends nothing. false since
                      15 Eylül 2026, after Bülent checked the template on his
                      own phone: the button appears and lands on the review
                      page.
       dailyCap       the most review requests in one day. Every MARKETING
                      template is billed by Meta per conversation, so this is
                      a MONEY cap, not just a politeness cap: a busy Saturday
                      cannot turn into an unbounded bill. Counted against the
                      day's sent log, so a re-run cannot leak past it.
       sendHourLocal  the hour of the run on the salon clock (19 — the
                      evening of the visit, when the nails are still new).
       lookbackDays   a visit this many days back (today included) still
                      qualifies, so a run the cron missed is caught up.
       cooldownDays   no second ask to the same customer within this many
                      days, on any record carrying her phone. A customer on a
                      3-week rhythm would otherwise be asked seventeen times
                      a year — and Google takes one review per person anyway. */
  reviewAsk: {
    enabled: true,
    dryRun: false,
    /* 9 Ekim 2026 — the ask moved to the moment of checkout.
       😊 Memnun at the desk now sends the review request on the spot
       (worker: reviewNow, page: rdReviewNow). The 19:00 run below stays as
       the safety net for anyone the instant send could not reach.

       dailyCap 15 → 40: the cap was sized for an evening batch. Twenty
       happy customers in a day is an ordinary Saturday, and a cap of 15
       would have silenced the last five of them. It is a circuit breaker
       now, not a ration.

       cooldownDays 180 → 60 → 21 (9 Ekim, the same day): the real brake.
       Of 219 happy customers in the 30 days to 9 Ekim, 113 had been asked
       inside 30 days, 21 inside 60 and 62 inside 90 — so at 180 days almost
       everyone was locked out and the evening run was reaching three people
       a night out of twenty. Sixty freed the 90-day group; 21 is Bülent's
       own number and his own words: "I want it to go out every time I
       trigger the Memnun button. That could be every 21 days." Nail to
       nail IS about three weeks, so 21 days means in practice: every
       visit, once.
       The cost, stated plainly because it is real: a review request is a
       MARKETING template, and what costs a salon its number is blocks and
       reports, not sends. Twenty-one days is the shortest wait that is
       still a wait. If the same regular is asked at six visits running and
       has never reviewed, she is not going to — the thing to add then is a
       stop after three asks, not a longer wait for everybody.

       lookbackDays 3 → 7: only the evening run uses this. A customer the
       instant send missed — no key on that device, Piyzi down, a bad
       number fixed later — now has a week to be picked up instead of three
       days.                                                              */
    dailyCap: 40,
    sendHourLocal: 19,
    lookbackDays: 7,
    cooldownDays: 21
  },

  /* Which GROUP a service name belongs to — the headings of the service list:
     'manikur' | 'pedikur' | 'kirpik' | 'kas' | 'agda', or null for a name that
     fits none ("Güzellik Uygulaması", "Diğer / Other", an old free-typed
     service). Turkish letters are folded (ş→s, ğ→g, ı→i, İ→i…) so "KİRPİK",
     "Kirpik" and "kirpik" read the same. The order matters: pedikur before
     manikur so "Jel Pedikür" is not a manicure, kirpik before manikur so
     "Kirpik Dolgu" is not an infill. */
  /* Treatments that belong to the person who brought them, not to a group.
     Pudralama, Kaş Vitamini and Kaş Silme came in with Beyhan on 1 Ekim 2026
     and nobody else in the salon does them. Two of the three would otherwise
     fall into `kas` on the word "kaş" alone, and Helen — who IS in `kas`, and
     does the brow work the group was written for — would silently become
     bookable for a dermapen she has never done.

     Named here, they have no group, so the only people who may do them are
     the ones who name them in a list of their own. Helen keeps every brow
     service she actually does; nothing of hers changes. */
  soloServices: ['Pudralama', 'Kaş Vitamini (dermapen)', 'Kaş Silme (solüsyon)'],
  serviceGroup: function(service){
    // 9 Ekim 2026 — bir randevu artık iki iş taşıyabilir: "Dolgu + Pedikür".
    // Grup TEK olmak zorunda (tahtadaki sütun, rapor, filtre), ve bir işin
    // grubu baştaki işidir: müşteri asıl onun için gelmiştir.
    var _plus = String(service || '').indexOf(' + ');
    if (_plus > 0) return this.serviceGroup(String(service).slice(0, _plus));
    var self = this, want = this.svcKey(service);
    if (want && (this.soloServices || []).some(function(n){ return self.svcKey(n) === want; })) return null;
    var s = String(service || '').toLowerCase()
      .replace(/i̇/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g').replace(/ı/g, 'i')
      .replace(/ö/g, 'o').replace(/ü/g, 'u').replace(/ç/g, 'c');
    if (!s.trim()) return null;
    // "Man Pedi" — fiyat listesinin 4 numarası — "pedik" içermediği için
    // hiçbir gruba düşmüyordu, yani salondaki HERKESİN yapabileceği bir iş
    // gibi görünüyordu. Tek başına "pedi" kelimesi de pedikürdür.
    // Ayak işi ayak işidir: "Renkli Jel — Ayak" üzerindeki "jel" yüzünden
    // aşağıda maniküre düşüyordu. Salonda "ayak" geçen başka hizmet yok.
    if (/pedik|pedic|\bpedi\b|\bayak\b/.test(s)) return 'pedikur';
    if (/kirpi|lash/.test(s)) return 'kirpik';
    if (/\bkas\b|microblad|brow/.test(s)) return 'kas';
    if (/agda|wax/.test(s)) return 'agda';
    if (/manik|manic|jel|gel|dolgu|infill|nail|french|ombre|tirnak|akrilik|acrylic|biab|builder|oje|protez/.test(s)) return 'manikur';
    return null;
  },
  // May `who` (key or name) be booked for this service? A name that is not
  // a technician (Manager, a blank) is not governed here — true. A service
  // with no group, or a group nobody has written down, is open — true. A
  // technician missing from the group's list — false, everywhere.
  /* A service name, compared the way a person would: case and the Turkish
     letters ignored, spacing tidied. 'KAŞ BOYAMA' and 'Kas  Boyama' are the
     same job, and a list that only matched one of them would quietly drop
     half of somebody's work. */
  svcKey: function(service){
    return String(service || '').toLowerCase()
      .replace(/i̇/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g').replace(/ı/g, 'i')
      .replace(/ö/g, 'o').replace(/ü/g, 'u').replace(/ç/g, 'c')
      .replace(/\s+/g, ' ').trim();
  },
  /* An operator's OWN list, as {service: minutes} or a plain array of names,
     or null where she has none. The groups are a blunt instrument — they say
     "lashes", and Beyhan does the lash LIFT but not lash extensions. Where a
     technician's work does not divide along the group lines, she carries the
     list itself and it answers for her. */
  servicesOf: function(who){
    var o = this.find(who);
    var v = o && o.services;
    if (Array.isArray(v)) { var m = {}; v.forEach(function(n){ m[n] = 0; }); return m; }
    return (v && typeof v === 'object') ? v : null;
  },
  // How long one job of hers takes, in minutes — null where nobody has said.
  // Never guesses a number: a wrong length double-books her or wastes an hour.
  serviceMinutes: function(who, service){
    var m = this.servicesOf(who);
    if (!m) return null;
    var want = this.svcKey(service), self = this, hit = null;
    Object.keys(m).forEach(function(k){ if (hit === null && self.svcKey(k) === want) hit = m[k]; });
    return (typeof hit === 'number' && hit > 0) ? hit : null;
  },
  // May `who` (key or name) be booked for this service? A name that is not
  // a technician (Manager, a blank) is not governed here — true. An operator
  // with her own `services` list is answered from THAT, and from nothing
  // else: it is the whole of what she does, so a service missing from it is
  // a no even when the group she sits in would have allowed it. Otherwise a
  // service with no group, or a group nobody has written down, is open —
  // true. A technician missing from the group's list — false, everywhere.
  // Everyone who names this service in a list of her own. Empty means nobody
  // has claimed it and the groups decide; non-empty means it is THEIRS — a
  // treatment one technician brought with her is not quietly open to the rest
  // of the salon just because the group regex has no word for it.
  claimedBy: function(service){
    var self = this, want = this.svcKey(service), out = [];
    if (!want) return out;
    (this.operators || []).forEach(function(o){
      var m = self.servicesOf(o.key);
      if (m && Object.keys(m).some(function(k){ return self.svcKey(k) === want; })) out.push(o.key);
    });
    return out;
  },
  canDo: function(who, service){
    var o = this.find(who);
    if (!o) return true;
    // İki işli randevuda ikisini de yapabiliyor olmalı. Gruba göre karar
    // verilseydi "Dolgu + Pedikür" yalnızca pedikür diye okunur, manikür
    // yapmayan biri o randevuya yazılabilirdi.
    var _plus = String(service || '').indexOf(' + ');
    if (_plus > 0) {
      return this.canDo(who, String(service).slice(0, _plus))
          && this.canDo(who, String(service).slice(_plus + 3));
    }
    // 1. Her own list, where she has one, is the whole of her work. Beyhan's
    //    names the lash LIFT and not lash extensions, which the groups cannot
    //    tell apart, and that distinction is the point of the list existing.
    var mine = this.servicesOf(o.key);
    if (mine) {
      var want = this.svcKey(service), self = this;
      return Object.keys(mine).some(function(k){ return self.svcKey(k) === want; });
    }
    // 2. For everybody else the groups answer, exactly as they always have.
    var g = this.serviceGroup(service);
    if (g) {
      var list = this.staffPrefs && this.staffPrefs.serviceSkill && this.staffPrefs.serviceSkill[g];
      if (!Array.isArray(list)) return true;
      return list.indexOf(o.key) !== -1;
    }
    // 3. A service the groups have no word for. Open to all, UNLESS somebody
    //    has claimed it in a list of her own — a treatment one technician
    //    brought with her (Pudralama, Kaş Vitamini, Kaş Silme) must not fall
    //    open to the whole salon merely because the regex cannot name it.
    return this.claimedBy(service).length === 0;
  },
  // Who on the day's roster can do this service, best first (serviceSkill
  // order). Empty means nobody — say "no availability", never substitute.
  skilledOn: function(service, date){
    var roster = this.rosterOn(date), self = this;
    var g = this.serviceGroup(service);
    var list = g && this.staffPrefs && this.staffPrefs.serviceSkill && this.staffPrefs.serviceSkill[g];
    // Whoever carries her own list is judged by it, wherever the groups put
    // her — she is added at the end, after the group's own order, so the
    // existing preference order is untouched.
    var own = roster.filter(function(o){ return self.servicesOf(o.key) && self.canDo(o.key, service); });
    if (!Array.isArray(list)) return roster.filter(function(o){ return self.canDo(o.key, service); });
    var out = list.map(function(k){ return roster.filter(function(o){ return o.key === k; })[0]; })
                  .filter(Boolean).filter(function(o){ return self.canDo(o.key, service); });
    own.forEach(function(o){ if (out.indexOf(o) === -1) out.push(o); });
    return out;
  },
  // The day's roster in the order the gap-filler works it: fillOrder first,
  // then anyone on the roster the list does not name, in roster order.
  fillOrderOn: function(date){
    var roster = this.rosterOn(date);
    var order = (this.staffPrefs && this.staffPrefs.fillOrder) || [];
    var out = order.map(function(k){ return roster.filter(function(o){ return o.key === k; })[0]; }).filter(Boolean);
    roster.forEach(function(o){ if (out.indexOf(o) === -1) out.push(o); });
    return out;
  },

  /* Is the salon shut on this day? Takes a Date or anything that starts
     'YYYY-MM-DD' (a date key, a datetime string). Unreadable INPUT counts
     as open — a parse failure must never grey the whole calendar out. But a
     missing or emptied closedWeekdays list fails CLOSED: it falls back to
     Sunday, because "someone deleted a line" must never quietly open the
     salon's closing day to customers. Genuinely opening Sundays is done by
     writing the real closed days here, not by leaving the list empty. */
  isClosedDay: function(d){
    var dt = (d instanceof Date) ? d : new Date(String(d).slice(0,10) + 'T12:00:00');
    if (isNaN(dt)) return false;
    var p = function(n){ return String(n).padStart(2,'0'); };
    var key = dt.getFullYear() + '-' + p(dt.getMonth()+1) + '-' + p(dt.getDate());
    // Date lists first, and closed beats open: a one-off closure stands
    // whatever else is written, a one-off opening lifts ONLY the weekday rule.
    if ((this.closedDates || []).indexOf(key) !== -1) return true;
    if ((this.openDates || []).indexOf(key) !== -1) return false;
    var wds = (Array.isArray(this.closedWeekdays) && this.closedWeekdays.length)
      ? this.closedWeekdays : [0];
    return wds.indexOf(dt.getDay()) !== -1;
  },

  /* The kinds of job. Manicure and pedicure each have a wall screen of their
     own (?area=…); eyelashes do not — a lash job shows on BOTH boards the way
     an other-screen job always has, counting down with its own colour. That
     colour is the `color` field: any type carrying one gets its job label
     tinted with it on the wall boards and on reception's panel alike, so
     "kirpik rengi" is the same purple everywhere it appears. Every screen
     walks this object rather than naming types, so adding one here is the
     whole of adding it. */
  types: {
    manicure: { label:'Manicure',  short:'Mani',   icon:'💅' },
    pedicure: { label:'Pedicure',  short:'Pedi',   icon:'🦶' },
    lash:     { label:'Eyelashes', short:'Kirpik', icon:'👁', color:'#b8a0d8' }
  },

  warnMs: 15*60000,   // amber, and the two-note chime, at fifteen minutes left
  undoMs:  2*60000,   // a start pressed by mistake can be taken back this long

  // The limits above are what a job normally runs on, and nothing below changes
  // them. Management may set a DIFFERENT limit for one single job — either as it
  // is started or on one already running. These four are the quick buttons; an
  // "Other" box next to them takes any number of minutes. Both screens put the
  // whole thing behind the owner password, so it is management's to give: an
  // operator working the floor cannot reach it.
  customLimits: [15, 30, 45, 60],
  // The Other box is free to type in, so it needs an outer edge: a limit is a
  // whole number of minutes, and these are the bounds a typo has to stay inside.
  // Ten hours is longer than the salon is open — it is here to catch a stray
  // keypress, not to tell management what to choose.
  customLimitMin: 1,
  customLimitMax: 600,

  /* ── ADD-ONS A PRESS MAY CARRY ──────────────────────────────────────────────
     THIS IS THE ONE PLACE. A job normally runs on the length its type is worth.
     Some jobs are longer because of what the customer asked for, and the phone
     says so when the job is started: a nail design, or a volume lash set rather
     than a classic one. The extra minutes are hers only because the work is
     really there.

         key     what the phone sends as `d`
         label   what the wall board writes after the job name
         addMin  what it adds to the ordinary length, in minutes
         types   the kinds of work it may be asked for — a design on a pedicure
                 is ignored, quietly, rather than argued with

     Change a number here and the phone, the relay and both boards follow on the
     next refresh. Nothing else names these. */
  designs: {
    a:   { label: 'Design A', addMin: 15, types: ['manicure'] },
    b:   { label: 'Design B', addMin: 30, types: ['manicure'] },
    vol: { label: 'Volume',  addMin: 15, types: ['lash']     }
  },

  /* The only job lengths a PRESS is allowed to ask for. A press is a tap on a
     phone that anybody in the salon can pick up, so it may not name any number
     it likes the way management can — it may only choose from this short list,
     and anything else is dropped. The press still lands, on the ordinary
     length: a crown is worth more than a minute, and a girl who has done the
     work should never lose it to a typo in a web address. */
  pressLimits: [45, 60, 75, 90, 105],

  /* The voice the screens announce in — one place, so reception and the wall
     boards always sound like the same person.

     Turkish, and a woman's voice for preference. The catch worth knowing: the
     only Turkish voice Windows ships with — Tolga — is male, so a female
     Turkish voice has to be installed on the machine (a Windows voice pack) or
     come from Google Türkçe, which is female but served over the network. The
     prefer list names the usual female Turkish voices first (Yelda, Emel,
     Filiz, Google Türkçe), matched loosely because the full name differs from
     machine to machine.

     After the named list, ANY Turkish voice is taken before a non-Turkish one:
     a correct Turkish reading in the wrong voice still beats an English voice
     mangling the words. So on a laptop with only Tolga and no network, the
     announcement is spoken by Tolga — right language, wrong gender, never
     silent. To guarantee a woman's voice offline, install a female Turkish
     voice on the salon laptops.

     And if the machine has no Turkish voice at all, it STILL speaks — in
     whatever default voice it does have — and logs that it fell back, so we
     can tell. A silent board is far worse than an accented one: the
     announcement is how the room is told, and it must always be said. See
     pickVoice().

     The Bluetooth speaker wakes from silence by eating the first ~third of a
     second of whatever it is handed, so a name must never be the first thing
     in the stream or "Lissa" arrives as "issa". The recordings answer this
     with 400ms of real silence baked into the START of every voice/*.mp3 —
     the wake-up eats the silence, and the line itself is just the name and
     the message. The speech-engine fallback cannot carry leading silence, so
     THERE the old protection stands: its announce() texts still open with a
     throwaway word ("Canım") that can be sacrificed instead of the name.

     pitch and rate are left where the English voice had them. A Turkish voice
     may want retuning; that is done by ear, not guessed at here.

     volume sets the level of the recorded announcements (the voice/*.mp3
     files) as well as the speech-engine fallback — tune it here, by ear in
     the salon, not in the pages. */
  voice: {
    prefer: ['Yelda', 'Emel', 'Filiz', 'Google Türkçe', 'Türkçe', 'Turkish'],
    lang:   'tr-TR',
    pitch:  1.1,
    rate:   0.95,
    volume: 0.396,
    /* WHO does the talking. The line was heard twice not because anything
       said it twice, but because two devices each said it once: reception's
       laptop (index.html, wired to the speaker) and a wall board
       (timers.html) both announced. One room, two mouths.

       So the spoken line belongs to ONE device: reception's laptop. The wall
       boards keep everything else — the lead chime, the tail chime, all of
       it visual — but stay out of the sentence unless this is switched to
       true. The boards check the flag itself, so a board running an old
       cached copy of this file simply finds it missing and stays quiet —
       the safe way round. */
    boardsSpeak: false
  },

  /* The generated tones — the fifteen-minute chime, the over-the-limit alarm
     and the crown fanfare. They are synthesised at full scale so the limiter
     they pass through can do its work; this one number is then the last gain
     in the chain they all share — after the limiter, where a level set in
     front of it would mostly be compressed straight back — on reception's
     laptop and the wall boards alike, so the whole set is turned up or down
     together. Tune it here, by ear in
     the salon, not in the pages — and quieter is fine, silent is not: an
     alarm nobody hears is far worse than one that is too loud. */
  tones: {
    volume: 0.396
  },

  /* The boss ↔ reception message presets — the three one-tap buttons above
     the message box in index.html. Words only, changed here without touching
     code. This is data for reception's screen and Bülent's; the wall boards
     never read it and never show a message. */
  msgPresets: ['Beni ara', 'Geliyorum', 'Tamam'],

  /* Music, and how it gets out of the way.

     Reception's laptop feeds the Bluetooth speaker, so it is the machine that
     plays the salon's music and the machine that has to stop the music burying
     an alarm. Every sound the panel makes cuts it: the music stops dead, three
     seconds of silence pass, the announcement plays into a quiet room, and three
     seconds after the last note the music fades back up. Nothing plays underneath
     it — the announcement is not mixed over the song, it replaces it — and the
     way back is slow so the room does not notice the seam.

     The two three-second gaps are the point of it. The one in front is what
     makes the room look up: the music stopping is itself the signal, and by the
     time the chime sounds there is nothing left to talk over. The one behind
     stops the song walking back in over the tail of a sentence.

     The music itself comes off a USB stick: reception points the panel at a
     folder once and the laptop remembers which one, so it comes back on its own
     the next morning. Nothing streams, nothing needs the wifi, and there is
     nothing to sign into.  */
  music: {
    shuffle:   true,    // the DEFAULT only — the panel's 🔀 button decides per laptop
    loop:      true,
    volume:    21,      // 0-100, what it plays at normally — under the room, not in it
    duckTo:     0,      // silent, not merely quiet: nothing plays under an announcement
    fadeDownMs: 0,      // a cut, not a fade — the silence starts the instant it is asked for
    fadeUpMs:   900,    // slow, so the room does not hear it come back
    leadGapMs: 3000,    // silence BEFORE the first note, so the room looks up into quiet
    holdMs:    3000,    // silence AFTER the last note before the music is allowed back
    // What counts as music on the stick. Anything else in the folder — cover
    // art, a stray document, the player software that came with it — is ignored.
    types:     ['mp3','m4a','aac','wav','ogg','oga','opus','flac','weba','webm','mp4'],
    maxTracks: 2000,    // a stick with more than this on it is scanned this far and no further
    maxDepth:  6,       // album folders inside artist folders inside a year — but not forever
    // The permanent library: tracks are copied off the stick into the page's
    // own storage (OPFS) so the music survives every refresh without asking
    // for the folder again. Copying stops at this many megabytes and says so.
    maxLibraryMB: 2048
  },

  // Helpers both pages use, so the lookup rules live here too.
  isMusicFile: function(name){
    var m = String(name||'').toLowerCase().match(/\.([a-z0-9]+)$/);
    return !!m && this.music.types.indexOf(m[1]) !== -1;
  },
  // What the panel shows for a track: the file's name, with the extension and
  // any leading track number taken off.
  trackName: function(name){
    return String(name||'').replace(/\.[^.]+$/,'').replace(/^\s*\d{1,3}[\s._-]+/,'').trim()
      || String(name||'');
  },
  pickVoice: function(){
    try{
      var vs = (window.speechSynthesis && window.speechSynthesis.getVoices()) || [];
      // Engine not ready yet — say() then leaves u.voice unset and the browser
      // speaks in its own default. Still not silence.
      if (!vs.length) return null;
      var pref = this.voice.prefer, i, hit;
      // 1. a named voice from the prefer list — female Turkish voices first
      for (i = 0; i < pref.length; i++){
        hit = vs.filter(function(v){
          return (v.name||'').toLowerCase().indexOf(pref[i].toLowerCase()) !== -1;
        })[0];
        if (hit) return hit;
      }
      // 2. failing a name match, any voice whose language is Turkish
      var tr = vs.filter(function(v){ return /^tr\b|^tr[-_]/i.test(v.lang||''); })[0];
      if (tr) return tr;
      // 3. no Turkish voice on this machine. Speak anyway, in whatever it has,
      //    and say so in the console — silence is the one outcome worse than an
      //    accent, so this never returns nothing when a voice exists.
      var fb = vs.filter(function(v){ return v.default; })[0] || vs[0] || null;
      try{ console.warn('[voice] no Turkish voice installed — falling back to',
                        fb && fb.name, '(' + (fb && fb.lang) + ')'); }catch(e){}
      return fb;
    }catch(e){ return null; }
  },
  find: function(who){
    if (!who) return null;
    var k = String(who).trim().toLowerCase();
    return this.operators.filter(function(o){
      return o.key === k || o.name.toLowerCase() === k;
    })[0] || null;
  },
  // Does this operator line carry a USABLE workdays rule? Only an array of
  // one or more whole numbers 0–6, nothing else in it. Anything else — the
  // field missing, a string, an empty array, a 7, 'Salı', null in the list —
  // is NOT a rule, and rosterOn treats her as working every day: the rule
  // fails open, because a typo here must never delete a column.
  workdaysOf: function(o){
    var w = o && o.workdays;
    if (!Array.isArray(w) || !w.length) return null;
    for (var i = 0; i < w.length; i++) {
      if (typeof w[i] !== 'number' || !isFinite(w[i]) || w[i] % 1 !== 0 || w[i] < 0 || w[i] > 6) return null;
    }
    return w;
  },
  // A ONE-OFF DAY, for a technician who is in on a day her workdays do not
  // cover. Beyhan works Salı and Perşembe; a Cumartesi she comes in for is
  // not a change to her week, and bolting 6 onto her workdays would give her
  // a column EVERY Cumartesi until somebody remembered to take it out again.
  // `extraDays: ['2026-11-14']` says only that date, and the moment it is
  // past she is off again with nothing to undo. Dates are 'YYYY-MM-DD'.
  // Same discipline as workdays: anything malformed is ignored rather than
  // guessed at, and leftOn and joinedOn still come first — a day on this
  // list can add a technician to her own calendar, never bring back one who
  // has gone or one who has not started.
  extraDaysOf: function(o){
    var x = o && o.extraDays;
    if (!Array.isArray(x) || !x.length) return null;
    var out = [];
    for (var i = 0; i < x.length; i++) {
      if (typeof x[i] === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x[i])) out.push(x[i]);
    }
    return out.length ? out : null;
  },
  // Who is WORKING on the day given — the roster minus anyone whose leftOn is
  // on or before that day, minus anyone whose workdays do not include that
  // weekday. `date` is 'YYYY-MM-DD' (a Date is accepted and read in local
  // time); asked without one it answers for today. An operator with no
  // leftOn is always in; one with leftOn is in for every day BEFORE it and
  // out from that day on, so a past date keeps her column and a future one
  // does not. The leftOn test comes first; then, for a line with a usable
  // workdays list (workdaysOf above — a malformed one fails open to every
  // day), the day's weekday must be in it. This is the ONLY question the
  // diary, the booking page, Uygun Saat Bul, the fill-call list and the
  // worker's gap-filler ask about who works; the money screens read
  // `operators` whole and never come through here.
  /* ── WHO IS ACTUALLY A TECHNICIAN ─────────────────────────────────────────
     6 Kasım 2026. The book carried 87 appointments against names that are not
     in `operators` at all:
       "Hanna"   63, all June, 53 of them completed — ₺90.100 of real work.
                 Hannah, misspelt. The money is hers; only the name is wrong.
       "Manager" 22, June to November, and NOT ONE ever completed or took a
                 lira. These were never appointments at all.
       "Saeideh"  2, June — a real person who is simply not in this list.

     A name with no column is invisible on the diary and on the wall, but it
     is entirely real in the data: it holds the hour, and worst of all it can
     become the carrier of the customer's one WhatsApp reminder of the day.
     Çiğdem Yaşar Çankaya, 5 Kasım: a "Manager" booking at 19:22 took the
     message her real 17:00 appointment should have had, and she was never
     reminded. That is what this list exists to stop.

     `staffAliases` are misspellings of a real technician — correct the name
     and the work goes back where it belongs. `staffPhantoms` were never a
     technician. Anything else off the roster is LEFT ALONE and listed, never
     guessed at, because somebody's money may be attached to it. */
  staffAliases:  { 'hanna': 'Hannah' },
  staffPhantoms: ['Manager'],

  /* Is this a name the salon employs, ever? This is NOT "is she working that
     day" — that is rosterOn, and asking it here would refuse every edit to a
     booking made before somebody joined or after she left. */
  knownStaff: function(name){
    var s = String(name == null ? '' : name).trim().toLocaleLowerCase('tr');
    if (!s) return false;
    for (var i = 0; i < this.operators.length; i++){
      if (String(this.operators[i].name || '').toLocaleLowerCase('tr') === s) return true;
    }
    return false;
  },

  /* The real technician behind a name — herself, or the one a misspelling
     points at. '' when there is nobody behind it. */
  canonicalStaff: function(name){
    var s = String(name == null ? '' : name).trim();
    if (!s) return '';
    var low = s.toLocaleLowerCase('tr'), i;
    for (i = 0; i < this.operators.length; i++){
      var n = String(this.operators[i].name || '');
      if (n.toLocaleLowerCase('tr') === low) return n;
    }
    var a = (this.staffAliases || {})[low];
    return a ? String(a) : '';
  },

  // A name that was never a technician, however many bookings carry it.
  isPhantomStaff: function(name){
    var s = String(name == null ? '' : name).trim().toLocaleLowerCase('tr');
    if (!s) return false;
    var list = this.staffPhantoms || [];
    for (var i = 0; i < list.length; i++){
      if (String(list[i]).toLocaleLowerCase('tr') === s) return true;
    }
    return false;
  },

  rosterOn: function(date){
    var d, self = this;
    if (date instanceof Date && !isNaN(date)) {
      var p = function(n){ return (n < 10 ? '0' : '') + n; };
      d = date.getFullYear() + '-' + p(date.getMonth() + 1) + '-' + p(date.getDate());
    } else {
      d = String(date || '').slice(0, 10);
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) {
      var t = new Date(), q = function(n){ return (n < 10 ? '0' : '') + n; };
      d = t.getFullYear() + '-' + q(t.getMonth() + 1) + '-' + q(t.getDate());
    }
    // The weekday of d, read at local noon so no timezone edge moves the day.
    var wd = new Date(d + 'T12:00:00').getDay();
    return this.operators.filter(function(o){
      var left = String(o.leftOn || '').slice(0, 10);
      if (left && d >= left) return false;
      // A technician who STARTED on a known day: she is nobody's option before
      // it. Without this a new line appears on every date in the book, so last
      // month's diary and Kasa Kontrol grow a column for somebody who was not
      // yet here. `joinedOn` is the mirror of `leftOn` and is read the same
      // way — in on the day itself, out on every day before it.
      var joined = String(o.joinedOn || '').slice(0, 10);
      if (joined && d < joined) return false;
      // An extra day beats the weekly pattern, and only that pattern: both
      // leftOn and joinedOn have already had their say above.
      var extra = self.extraDaysOf(o);
      if (extra && extra.indexOf(d) !== -1) return true;
      var days = self.workdaysOf(o);
      return !days || days.indexOf(wd) !== -1;
    });
  },
  // Does `who` earn NO commission on the day given? True only while her
  // commissionPaused flag is up AND the day is on or after the date it was
  // raised — never before it, so nothing already earned is ever touched.
  // `day` is 'YYYY-MM-DD'; asked without a day it answers for right now,
  // i.e. simply "is she paused". Every screen that counts commission money
  // asks this one question, so switching the flag off switches all of it.
  commissionPausedOn: function(who, day){
    var o = this.find(who);
    if (!o || !o.commissionPaused) return false;
    var since = String(o.commissionPausedSince || '').slice(0, 10);
    if (!since || !day) return true;
    return String(day).slice(0, 10) >= since;
  },
  // Anything that is not an offered length is not a choice — a stray value
  // out of Firebase, an old 90 from before the option was removed, a typo in
  // the console — and comes back null so the caller falls through to the
  // default.
  normSlot: function(v){
    var n = Number(v);
    return this.slotChoices.indexOf(n) !== -1 ? n : null;
  },
  // Her chosen length, by key or by name. Never returns nothing: a technician
  // nobody has set yet runs on the default, which is how a newly added name
  // works from her first minute without anybody visiting the settings page.
  slotFor: function(who){
    var o = this.find(who);
    if (!o) return this.slotDefault;
    return this.normSlot(this.slotMins[o.key]) || this.slotDefault;
  },
  // The whole map, replaced at once, from whatever Firebase last sent. Every
  // technician on the roster comes out with a real number whether she was in
  // the incoming data or not, so no caller has to think about a missing key.
  setSlots: function(map){
    var out = {}, self = this;
    this.operators.forEach(function(o){
      out[o.key] = self.normSlot(map && map[o.key]) || self.slotDefault;
    });
    this.slotMins = out;
    return out;
  },
  // Kept for callers that ask per kind of work. There is one limit now and it
  // covers both, so `type` is accepted and ignored rather than made a lie of.
  limitFor: function(who, type){
    return this.slotFor(who);
  },
  // Every custom limit — quick button or typed into the Other box — comes
  // through here, and it is the only thing that decides what counts as one.
  // Nothing chosen, a stray word, a number outside the bounds above: all come
  // back null, and the caller carries on with her automatic limit untouched.
  // A limit asked for by a press: only the short list above, or null.
  pressLimit: function(min){
    if (min == null || min === '') return null;
    var m = Number(String(min).trim());
    if (!isFinite(m)) return null;
    m = Math.round(m);
    return this.pressLimits.indexOf(m) !== -1 ? m : null;
  },
  // The add-on a press asked for, but only if it belongs on that kind of work.
  // Anything unknown, or asked for on the wrong type, comes back null.
  designFor: function(key, type){
    var d = this.designs[String(key == null ? '' : key).toLowerCase().trim()];
    if (!d) return null;
    if (type && d.types.indexOf(type) === -1) return null;
    return d;
  },
  customLimit: function(min){
    if (min == null || min === '') return null;
    var m = Number(String(min).trim().replace(',', '.'));
    if (!isFinite(m)) return null;
    m = Math.round(m);
    if (m < this.customLimitMin || m > this.customLimitMax) return null;
    return m;
  }
};
// The same object for whoever loaded the file: the pages as window.CROWN,
// the worker (which has no window) as globalThis.CROWN. See the note at the
// top of the file.
if (typeof window !== 'undefined') window.CROWN = CROWN;
else if (typeof globalThis !== 'undefined') globalThis.CROWN = CROWN;
