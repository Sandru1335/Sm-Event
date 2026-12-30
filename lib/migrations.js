// Schema bazei de date, pas cu pas. Un pas deja aplicat nu se mai rulează.
// Pași noi se adaugă la final, nu se modifică cei vechi.
//
// Convenții (ca SQL-ul să meargă identic pe SQLite și PostgreSQL):
//   • datele și orele: TEXT în format ISO (2026-11-23T15:00:00.000Z), zilele: TEXT 2026-11-23
//   • da/nu: INTEGER 0/1
//   • liste și obiecte: TEXT cu JSON
//   • sumele de bani: INTEGER, în eurocenți (1 € = 100)

import fs from 'node:fs';
import path from 'node:path';
import defaults from './defaults.js';

const dataFile = (name) => path.join(process.cwd(), 'data', name);

function readLegacyJson(name) {
  try {
    return JSON.parse(fs.readFileSync(dataFile(name), 'utf8'));
  } catch {
    return null;
  }
}

function readLegacyLines(name) {
  try {
    return fs
      .readFileSync(dataFile(name), 'utf8')
      .split('\n')
      .filter(Boolean)
      .map((l) => {
        try {
          return JSON.parse(l);
        } catch {
          return null;
        }
      })
      .filter(Boolean);
  } catch {
    return [];
  }
}

// Prima pornire: preia ce era în data/site.json și data/requests.jsonl (versiunea fără bază de date).
// Fișierele vechi rămân pe loc, neatinse.
async function seedFromLegacy(t) {
  const at = new Date().toISOString();
  const legacy = readLegacyJson('site.json');
  const media = { ...defaults.media, ...(legacy?.media || {}) };
  const members = legacy?.members?.length ? legacy.members : defaults.members;

  for (const [slot, m] of Object.entries(media)) {
    await t.run('INSERT INTO site_media (slot, video, poster, updated_at) VALUES (?, ?, ?, ?)', [slot, m.video || '', m.poster || '', at]);
  }

  let sort = 0;
  for (const m of members) {
    await t.run(
      `INSERT INTO members (slug, name, role, visible, sort, tagline, bio, genres, events, photo, video, poster, links, calendar_url, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        m.slug,
        m.name,
        m.role === 'lights' ? 'lights' : 'dj',
        m.visible === false ? 0 : 1,
        (sort += 10),
        m.tagline || '',
        m.bio || '',
        JSON.stringify(m.genres || []),
        JSON.stringify(m.events || []),
        m.photo || '',
        m.video || '',
        m.poster || '',
        JSON.stringify(m.links || {}),
        m.calendarUrl || '',
        at,
      ]
    );
  }

  const slugs = new Set(members.map((m) => m.slug));
  const requests = readLegacyLines('requests.jsonl');
  for (const r of requests) {
    const when = r.receivedAt || at;
    await t.run(
      `INSERT INTO leads (created_at, updated_at, source, client_name, phone, email, event_date, event_type, message, dj_slug)
       VALUES (?, ?, 'site', ?, ?, ?, ?, ?, ?, ?)`,
      [when, when, r.name || '?', r.phone || '', r.email || '', r.date || null, r.type || '', r.message || '', slugs.has(r.dj) ? r.dj : null]
    );
  }

  if (legacy || requests.length) {
    await t.run('INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)', [
      'legacy_import',
      JSON.stringify({ members: members.length, leads: requests.length }),
      at,
    ]);
  }
}

// Pachetele cu care pornește catalogul. Prețurile sunt 0: boss-ul le pune pe cele reale în /boss → Pachete.
const STARTER_PACKAGES = [
  ['dj', 'DJ eveniment', 'Până la 6 ore de muzică, cu MC pentru momentele serii.'],
  ['dj', 'Oră suplimentară DJ', ''],
  ['sunet', 'Sunet, sală mică', 'Pentru evenimente de până la 100 de invitați.'],
  ['sunet', 'Sunet, sală medie', 'Pentru 100 până la 250 de invitați.'],
  ['sunet', 'Sunet, sală mare sau exterior', 'Line array și subwoofere, peste 250 de invitați.'],
  ['sunet', 'Microfon wireless', 'Pentru discursuri și momente speciale.'],
  ['lumini', 'Lumini ambientale', 'Uplighting LED în culorile evenimentului.'],
  ['lumini', 'Lumini de ring', 'Moving heads și efecte programate pe muzică.'],
  ['efecte', 'Fum greu (dans pe nori)', 'Pentru primul dans.'],
  ['efecte', 'Scântei reci', ''],
  ['efecte', 'Confetti', ''],
  ['efecte', 'Laser', ''],
  ['altele', 'Transport în afara Timișoarei', ''],
];

async function seedPackages(t) {
  const at = new Date().toISOString();
  let sort = 0;
  for (const [category, name, description] of STARTER_PACKAGES) {
    await t.run('INSERT INTO packages (category, name, description, price, active, sort, updated_at) VALUES (?, ?, ?, 0, 1, ?, ?)', [
      category,
      name,
      description,
      (sort += 10),
      at,
    ]);
  }
}

// Onorariul DJ-ului din contractele care existau deja înainte de etapa 5.
async function seedPay(t) {
  const rows = await t.all(
    `SELECT ev.id AS event_id, c.dj_slug, c.dj_fee FROM events ev JOIN contracts c ON c.id = ev.contract_id
     WHERE c.dj_fee > 0 AND c.dj_slug IS NOT NULL`
  );
  for (const r of rows) {
    await t.run('INSERT INTO event_pay (event_id, member_slug, amount, paid, note, sort) VALUES (?, ?, ?, 0, ?, 10)', [r.event_id, r.dj_slug, r.dj_fee, 'din contract']);
  }
}

// Evenimentele pentru contractele care existau deja înainte de etapa 3.
// Fiecare eveniment are un client: cele adăugate fără ofertă primesc o fișă de client.
async function seedClientsForEvents(t) {
  const rows = await t.all('SELECT * FROM events WHERE lead_id IS NULL');
  for (const e of rows) {
    const at = e.created_at || new Date().toISOString();
    const lead = await t.get(
      `INSERT INTO leads (created_at, updated_at, source, client_name, phone, email, event_date, event_type, location, guests, status)
       VALUES (?, ?, 'manual', ?, ?, ?, ?, ?, ?, ?, 'confirmat') RETURNING id`,
      [at, at, e.client_name || e.title, e.client_phone || '', e.client_email || '', e.event_date, e.event_type || '', e.location || '', e.guests]
    );
    await t.run('UPDATE events SET lead_id = ? WHERE id = ?', [Number(lead.id), Number(e.id)]);
  }
}

// Fiecare client primește linkul paginii lui.
async function seedPortalTokens(t) {
  const crypto = await import('node:crypto');
  const rows = await t.all('SELECT id FROM leads WHERE portal_token IS NULL');
  for (const r of rows) await t.run('UPDATE leads SET portal_token = ? WHERE id = ?', [crypto.randomBytes(18).toString('base64url'), Number(r.id)]);
  // Evenimentele trecute s-au încasat în afara aplicației: restul lor nu mai apare de verificat.
  const today = new Date().toISOString().slice(0, 10);
  await t.run('UPDATE contracts SET balance_paid = 1 WHERE event_date < ?', [today]);
}

// Rolurile de pornire pentru echipa evenimentelor de dinainte: cel din profil.
async function seedCrewRoles(t) {
  const members = Object.fromEntries((await t.all('SELECT slug, role FROM members')).map((m) => [m.slug, m.role]));
  for (const e of await t.all("SELECT id, crew FROM events WHERE crew <> '[]'")) {
    let crew = [];
    try {
      crew = JSON.parse(e.crew);
    } catch {}
    const roles = Object.fromEntries(crew.map((s) => [s, members[s] === 'dj' ? 'dj' : 'lumini']));
    await t.run('UPDATE events SET crew_roles = ? WHERE id = ?', [JSON.stringify(roles), Number(e.id)]);
  }
}

// Programul și muzica din chestionarul vechi trec în planul pe momente, ca să nu se piardă nimic.
const OLD_PLAN_KEYS = ['guestsArrive', 'entrance', 'firstDance', 'cake', 'moments', 'firstDanceSong', 'entranceSong', 'mustPlay', 'doNotPlay', 'styles'];
async function seedPlanFromAnswers(t) {
  const { cleanPlan } = await import('./plan.js');
  const split = (s) => String(s || '').split('\n').map((x) => x.trim()).filter(Boolean);
  for (const e of await t.all("SELECT id, q_answers FROM events WHERE q_answers <> '{}'")) {
    let a = {};
    try {
      a = JSON.parse(e.q_answers);
    } catch {}
    if (!OLD_PLAN_KEYS.some((k) => a[k])) continue;
    const m = [];
    if (a.guestsArrive) m.push({ name: 'Sosirea invitaților', time: a.guestsArrive, limit: 5 });
    if (a.entrance || a.entranceSong) m.push({ name: 'Intrarea', time: a.entrance, songs: [a.entranceSong].filter(Boolean), limit: 1 });
    if (a.firstDance || a.firstDanceSong) m.push({ name: 'Primul dans', time: a.firstDance, songs: [a.firstDanceSong].filter(Boolean), limit: 1 });
    if (a.cake) m.push({ name: 'Tortul', time: a.cake, limit: 1 });
    if (a.moments) m.push({ name: 'Alte momente', wish: a.moments, limit: 3 });
    if (a.mustPlay) m.push({ name: 'Ring', songs: split(a.mustPlay), limit: 20 });
    const plan = cleanPlan({ moments: m.map((x, i) => ({ id: `v${i}`, ...x })), noPlay: split(a.doNotPlay), styles: a.styles });
    const rest = Object.fromEntries(Object.entries(a).filter(([k]) => !OLD_PLAN_KEYS.includes(k)));
    await t.run('UPDATE events SET plan = ?, q_answers = ? WHERE id = ?', [JSON.stringify(plan), JSON.stringify(rest), Number(e.id)]);
  }
}

async function seedEvents(t) {
  const { createEventFromContract } = await import('./events.js');
  const rows = await t.all('SELECT id FROM contracts ORDER BY id');
  for (const r of rows) await createEventFromContract(t, Number(r.id));
}

// Statusurile noi: neconfirmat, confirmat, anulat. Evenimentele de dinainte (programate sau terminate) erau toate confirmate.
// Fiecare fișă devine un eveniment: clienții fără eveniment primesc unul neconfirmat (anulat, dacă erau pierduți).
async function seedEventStates(t) {
  const crypto = await import('node:crypto');
  await t.run("UPDATE events SET state = CASE WHEN status = 'anulat' THEN 'anulat' ELSE 'confirmat' END");
  await t.run("UPDATE events SET state = 'anulat' WHERE lead_id IN (SELECT id FROM leads WHERE status = 'pierdut')");
  const leads = await t.all('SELECT * FROM leads WHERE id NOT IN (SELECT lead_id FROM events WHERE lead_id IS NOT NULL) ORDER BY id');
  for (const l of leads) {
    const title = [l.event_type, l.client_name].filter(Boolean).join(' · ') || 'Eveniment';
    await t.run(
      `INSERT INTO events (lead_id, title, event_type, event_date, location, guests, client_name, client_phone, client_email, crew, state, q_token, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        Number(l.id),
        title,
        l.event_type || '',
        l.event_date || null,
        l.location || '',
        l.guests ?? null,
        l.client_name || '',
        l.phone || '',
        l.email || '',
        JSON.stringify(l.dj_slug ? [l.dj_slug] : []),
        l.status === 'pierdut' ? 'anulat' : 'neconfirmat',
        crypto.randomBytes(18).toString('base64url'),
        l.created_at,
        l.updated_at || l.created_at,
      ]
    );
  }
}

export const MIGRATIONS = [
  {
    id: 1,
    name: 'echipa, site, cereri, setări, jurnal',
    sql: `
      CREATE TABLE settings (
        key        TEXT PRIMARY KEY,
        value      TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE members (
        slug         TEXT PRIMARY KEY,
        name         TEXT NOT NULL,
        role         TEXT NOT NULL CHECK (role IN ('dj', 'lights', 'tech')),
        visible      INTEGER NOT NULL DEFAULT 1,
        sort         INTEGER NOT NULL DEFAULT 0,
        tagline      TEXT NOT NULL DEFAULT '',
        bio          TEXT NOT NULL DEFAULT '',
        genres       TEXT NOT NULL DEFAULT '[]',
        events       TEXT NOT NULL DEFAULT '[]',
        photo        TEXT NOT NULL DEFAULT '',
        video        TEXT NOT NULL DEFAULT '',
        poster       TEXT NOT NULL DEFAULT '',
        links        TEXT NOT NULL DEFAULT '{}',
        calendar_url TEXT NOT NULL DEFAULT '',
        updated_at   TEXT NOT NULL
      );

      CREATE TABLE site_media (
        slot       TEXT PRIMARY KEY,
        video      TEXT NOT NULL,
        poster     TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE leads (
        id          {{id}},
        created_at  TEXT NOT NULL,
        updated_at  TEXT NOT NULL,
        source      TEXT NOT NULL DEFAULT 'site',
        client_name TEXT NOT NULL,
        phone       TEXT NOT NULL,
        email       TEXT NOT NULL DEFAULT '',
        event_date  TEXT,
        event_type  TEXT NOT NULL DEFAULT '',
        location    TEXT NOT NULL DEFAULT '',
        guests      INTEGER,
        message     TEXT NOT NULL DEFAULT '',
        dj_slug     TEXT REFERENCES members (slug) ON DELETE SET NULL,
        status      TEXT NOT NULL DEFAULT 'nou' CHECK (status IN ('nou', 'contactat', 'oferta', 'confirmat', 'pierdut')),
        boss_notes  TEXT NOT NULL DEFAULT ''
      );
      CREATE INDEX leads_created_idx ON leads (created_at);
      CREATE INDEX leads_status_idx ON leads (status);
      CREATE INDEX leads_event_date_idx ON leads (event_date);

      CREATE TABLE activity (
        id     {{id}},
        at     TEXT NOT NULL,
        zone   TEXT NOT NULL,
        actor  TEXT NOT NULL,
        action TEXT NOT NULL,
        target TEXT NOT NULL DEFAULT '',
        detail TEXT NOT NULL DEFAULT ''
      );
      CREATE INDEX activity_at_idx ON activity (at);
    `,
    seed: seedFromLegacy,
  },
  {
    id: 2,
    name: 'pachete, oferte, contracte',
    sql: `
      CREATE TABLE packages (
        id          {{id}},
        category    TEXT NOT NULL CHECK (category IN ('dj', 'sunet', 'lumini', 'efecte', 'altele')),
        name        TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        price       INTEGER NOT NULL DEFAULT 0 CHECK (price >= 0),
        active      INTEGER NOT NULL DEFAULT 1,
        sort        INTEGER NOT NULL DEFAULT 0,
        updated_at  TEXT NOT NULL
      );

      CREATE TABLE offers (
        id          {{id}},
        lead_id     INTEGER NOT NULL REFERENCES leads (id) ON DELETE CASCADE,
        token       TEXT NOT NULL UNIQUE,
        status      TEXT NOT NULL DEFAULT 'ciorna' CHECK (status IN ('ciorna', 'trimisa', 'acceptata', 'refuzata')),
        dj_slug     TEXT REFERENCES members (slug) ON DELETE SET NULL,
        dj_fee      INTEGER NOT NULL DEFAULT 0 CHECK (dj_fee >= 0),
        discount    INTEGER NOT NULL DEFAULT 0 CHECK (discount >= 0),
        client_note TEXT NOT NULL DEFAULT '',
        valid_until TEXT,
        created_at  TEXT NOT NULL,
        updated_at  TEXT NOT NULL,
        sent_at     TEXT
      );
      CREATE INDEX offers_lead_idx ON offers (lead_id);

      CREATE TABLE offer_items (
        id          {{id}},
        offer_id    INTEGER NOT NULL REFERENCES offers (id) ON DELETE CASCADE,
        package_id  INTEGER REFERENCES packages (id) ON DELETE SET NULL,
        category    TEXT NOT NULL DEFAULT 'altele',
        name        TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        qty         INTEGER NOT NULL DEFAULT 1 CHECK (qty > 0),
        unit_price  INTEGER NOT NULL DEFAULT 0 CHECK (unit_price >= 0),
        sort        INTEGER NOT NULL DEFAULT 0
      );
      CREATE INDEX offer_items_offer_idx ON offer_items (offer_id);

      CREATE TABLE counters (
        key   TEXT PRIMARY KEY,
        value INTEGER NOT NULL
      );

      CREATE TABLE contracts (
        id              {{id}},
        offer_id        INTEGER NOT NULL UNIQUE REFERENCES offers (id),
        lead_id         INTEGER NOT NULL REFERENCES leads (id),
        series          TEXT NOT NULL,
        year            INTEGER NOT NULL,
        number          INTEGER NOT NULL,
        code            TEXT NOT NULL UNIQUE,
        status          TEXT NOT NULL DEFAULT 'in_asteptare' CHECK (status IN ('in_asteptare', 'semnat', 'anulat')),
        client_name     TEXT NOT NULL,
        event_date      TEXT,
        total           INTEGER NOT NULL CHECK (total >= 0),
        advance         INTEGER NOT NULL DEFAULT 0 CHECK (advance >= 0),
        advance_paid    INTEGER NOT NULL DEFAULT 0,
        advance_paid_at TEXT,
        dj_slug         TEXT REFERENCES members (slug) ON DELETE SET NULL,
        dj_fee          INTEGER NOT NULL DEFAULT 0,
        notes           TEXT NOT NULL DEFAULT '',
        created_at      TEXT NOT NULL,
        updated_at      TEXT NOT NULL,
        UNIQUE (series, year, number)
      );
      CREATE INDEX contracts_event_date_idx ON contracts (event_date);
    `,
    seed: seedPackages,
  },
  {
    id: 3,
    name: 'evenimente, notițe, chestionar',
    sql: `
      CREATE TABLE events (
        id            {{id}},
        contract_id   INTEGER UNIQUE REFERENCES contracts (id) ON DELETE SET NULL,
        lead_id       INTEGER REFERENCES leads (id) ON DELETE SET NULL,
        title         TEXT NOT NULL,
        event_type    TEXT NOT NULL DEFAULT '',
        event_date    TEXT,
        arrive_time   TEXT NOT NULL DEFAULT '',
        start_time    TEXT NOT NULL DEFAULT '',
        end_time      TEXT NOT NULL DEFAULT '',
        location      TEXT NOT NULL DEFAULT '',
        address       TEXT NOT NULL DEFAULT '',
        guests        INTEGER,
        client_name   TEXT NOT NULL DEFAULT '',
        client_phone  TEXT NOT NULL DEFAULT '',
        client_email  TEXT NOT NULL DEFAULT '',
        crew          TEXT NOT NULL DEFAULT '[]',
        status        TEXT NOT NULL DEFAULT 'programat' CHECK (status IN ('programat', 'terminat', 'anulat')),
        brief         TEXT NOT NULL DEFAULT '',
        tech          TEXT NOT NULL DEFAULT '[]',
        q_token       TEXT NOT NULL UNIQUE,
        q_answers     TEXT NOT NULL DEFAULT '{}',
        q_saved_at    TEXT,
        created_at    TEXT NOT NULL,
        updated_at    TEXT NOT NULL
      );
      CREATE INDEX events_date_idx ON events (event_date);

      CREATE TABLE event_notes (
        id        {{id}},
        event_id  INTEGER NOT NULL REFERENCES events (id) ON DELETE CASCADE,
        at        TEXT NOT NULL,
        actor     TEXT NOT NULL,
        actor_slug TEXT,
        text      TEXT NOT NULL
      );
      CREATE INDEX event_notes_event_idx ON event_notes (event_id);
    `,
    seed: seedEvents,
  },
  {
    id: 4,
    name: 'depozit, încărcare, defecte',
    sql: `
      CREATE TABLE equipment (
        id             {{id}},
        name           TEXT NOT NULL,
        category       TEXT NOT NULL DEFAULT 'altele' CHECK (category IN ('sunet', 'lumini', 'dj', 'efecte', 'scena', 'cabluri', 'altele')),
        qty            INTEGER NOT NULL DEFAULT 1 CHECK (qty >= 0),
        serial         TEXT NOT NULL DEFAULT '',
        location       TEXT NOT NULL DEFAULT '',
        notes          TEXT NOT NULL DEFAULT '',
        purchase_date  TEXT,
        purchase_price INTEGER NOT NULL DEFAULT 0 CHECK (purchase_price >= 0),
        active         INTEGER NOT NULL DEFAULT 1,
        created_at     TEXT NOT NULL,
        updated_at     TEXT NOT NULL
      );
      CREATE INDEX equipment_category_idx ON equipment (category);

      CREATE TABLE event_gear (
        event_id     INTEGER NOT NULL REFERENCES events (id) ON DELETE CASCADE,
        equipment_id INTEGER NOT NULL REFERENCES equipment (id) ON DELETE CASCADE,
        qty          INTEGER NOT NULL DEFAULT 1 CHECK (qty > 0),
        loaded       INTEGER NOT NULL DEFAULT 0,
        returned     INTEGER NOT NULL DEFAULT 0,
        sort         INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY (event_id, equipment_id)
      );
      CREATE INDEX event_gear_equipment_idx ON event_gear (equipment_id);

      CREATE TABLE repairs (
        id           {{id}},
        equipment_id INTEGER NOT NULL REFERENCES equipment (id) ON DELETE CASCADE,
        qty          INTEGER NOT NULL DEFAULT 1 CHECK (qty > 0),
        status       TEXT NOT NULL DEFAULT 'defect' CHECK (status IN ('defect', 'in_reparatie', 'reparat', 'casat')),
        problem      TEXT NOT NULL,
        event_id     INTEGER REFERENCES events (id) ON DELETE SET NULL,
        reported_by  TEXT NOT NULL,
        reported_at  TEXT NOT NULL,
        repair_notes TEXT NOT NULL DEFAULT '',
        cost         INTEGER NOT NULL DEFAULT 0 CHECK (cost >= 0),
        closed_at    TEXT,
        updated_at   TEXT NOT NULL
      );
      CREATE INDEX repairs_equipment_idx ON repairs (equipment_id);
      CREATE INDEX repairs_status_idx ON repairs (status);
    `,
  },
  {
    id: 5,
    name: 'bani: onorarii, cheltuieli, amortizare',
    sql: `
      ALTER TABLE events ADD COLUMN revenue INTEGER NOT NULL DEFAULT 0;

      CREATE TABLE event_pay (
        id          {{id}},
        event_id    INTEGER NOT NULL REFERENCES events (id) ON DELETE CASCADE,
        member_slug TEXT,
        amount      INTEGER NOT NULL DEFAULT 0 CHECK (amount >= 0),
        paid        INTEGER NOT NULL DEFAULT 0,
        paid_at     TEXT,
        note        TEXT NOT NULL DEFAULT '',
        sort        INTEGER NOT NULL DEFAULT 0
      );
      CREATE INDEX event_pay_event_idx ON event_pay (event_id);

      CREATE TABLE expenses (
        id          {{id}},
        spent_on    TEXT NOT NULL,
        category    TEXT NOT NULL DEFAULT 'altele' CHECK (category IN ('combustibil', 'transport', 'personal', 'echipament', 'consumabile', 'marketing', 'chirie', 'taxe', 'altele')),
        amount      INTEGER NOT NULL CHECK (amount > 0),
        description TEXT NOT NULL DEFAULT '',
        event_id    INTEGER REFERENCES events (id) ON DELETE SET NULL,
        created_by  TEXT NOT NULL DEFAULT '',
        created_at  TEXT NOT NULL
      );
      CREATE INDEX expenses_spent_idx ON expenses (spent_on);
      CREATE INDEX expenses_event_idx ON expenses (event_id);

      CREATE TABLE event_depreciation (
        event_id     INTEGER NOT NULL REFERENCES events (id) ON DELETE CASCADE,
        equipment_id INTEGER NOT NULL REFERENCES equipment (id) ON DELETE CASCADE,
        amount       INTEGER NOT NULL CHECK (amount >= 0),
        PRIMARY KEY (event_id, equipment_id)
      );
      CREATE INDEX event_depreciation_equipment_idx ON event_depreciation (equipment_id);
    `,
    seed: seedPay,
  },
  {
    id: 6,
    name: 'emailuri, Google Calendar',
    sql: `
      ALTER TABLE events ADD COLUMN gcal_id TEXT;

      CREATE TABLE email_outbox (
        id         {{id}},
        to_addr    TEXT NOT NULL,
        subject    TEXT NOT NULL,
        body       TEXT NOT NULL,
        reply_to   TEXT NOT NULL DEFAULT '',
        kind       TEXT NOT NULL DEFAULT '',
        status     TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'failed')),
        attempts   INTEGER NOT NULL DEFAULT 0,
        last_error TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        sent_at    TEXT
      );
      CREATE INDEX email_outbox_status_idx ON email_outbox (status);
    `,
  },
  {
    id: 7,
    name: 'mixurile DJ-ilor',
    sql: `ALTER TABLE members ADD COLUMN mixes TEXT NOT NULL DEFAULT '[]';`,
  },
  {
    id: 8,
    name: 'întâlnirea de consultanță, emailul echipei, fără defecte',
    sql: `
      ALTER TABLE leads ADD COLUMN contact_when TEXT NOT NULL DEFAULT '';
      ALTER TABLE leads ADD COLUMN meet_mode TEXT NOT NULL DEFAULT '';
      ALTER TABLE members ADD COLUMN email TEXT NOT NULL DEFAULT '';
      DROP TABLE IF EXISTS repairs;
    `,
  },
  {
    id: 9,
    name: 'membri scoși din echipă',
    sql: `ALTER TABLE members ADD COLUMN removed_at TEXT;`,
  },
  {
    id: 10,
    name: 'fișa clientului: întâlnirea, fiecare eveniment cu client',
    sql: `ALTER TABLE leads ADD COLUMN meeting_at TEXT;`,
    seed: seedClientsForEvents,
  },
  {
    id: 11,
    name: 'pagina clientului: link, avansul pe ofertă, semnătura, restul de plată',
    sql: `
      ALTER TABLE leads ADD COLUMN portal_token TEXT;
      CREATE UNIQUE INDEX leads_portal_token_idx ON leads (portal_token);
      ALTER TABLE offers ADD COLUMN advance INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE contracts ADD COLUMN signed_name TEXT NOT NULL DEFAULT '';
      ALTER TABLE contracts ADD COLUMN signed_at TEXT;
      ALTER TABLE contracts ADD COLUMN balance_paid INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE contracts ADD COLUMN balance_paid_at TEXT;
    `,
    seed: seedPortalTokens,
  },
  {
    id: 12,
    name: 'roluri la eveniment, zile libere, mesaje automate',
    sql: `
      ALTER TABLE events ADD COLUMN crew_roles TEXT NOT NULL DEFAULT '{}';

      CREATE TABLE days_off (
        id          {{id}},
        member_slug TEXT NOT NULL REFERENCES members (slug) ON DELETE CASCADE,
        day         TEXT NOT NULL,
        note        TEXT NOT NULL DEFAULT '',
        created_at  TEXT NOT NULL,
        UNIQUE (member_slug, day)
      );
      CREATE INDEX days_off_day_idx ON days_off (day);

      CREATE TABLE auto_sent (
        kind     TEXT NOT NULL,
        ref      TEXT NOT NULL,
        lead_id  INTEGER REFERENCES leads (id) ON DELETE CASCADE,
        sent_at  TEXT NOT NULL,
        PRIMARY KEY (kind, ref)
      );
      CREATE INDEX auto_sent_lead_idx ON auto_sent (lead_id);
    `,
    seed: seedCrewRoles,
  },
  {
    id: 13,
    name: 'planul serii pe momente, notițele DJ-ului, lista de pregătire',
    sql: `
      ALTER TABLE events ADD COLUMN plan TEXT NOT NULL DEFAULT '{}';
      ALTER TABLE events ADD COLUMN dj_notes TEXT NOT NULL DEFAULT '';
      ALTER TABLE events ADD COLUMN prep TEXT NOT NULL DEFAULT '{}';
    `,
    seed: seedPlanFromAnswers,
  },
  {
    id: 14,
    name: 'statusul evenimentului: neconfirmat, confirmat, anulat; fiecare fișă e un eveniment',
    // Coloana veche `status` nu mai e folosită: regula ei nu primește valorile noi, iar SQLite nu o poate schimba pe loc.
    sql: `
      ALTER TABLE events ADD COLUMN state TEXT NOT NULL DEFAULT 'neconfirmat';
      CREATE INDEX events_lead_idx ON events (lead_id);
    `,
    seed: seedEventStates,
  },
  {
    id: 15,
    name: 'textul contractului rămâne cel de la confirmare; când a deschis clientul pagina',
    sql: `
      ALTER TABLE contracts ADD COLUMN terms TEXT;
      ALTER TABLE leads ADD COLUMN portal_seen_at TEXT;
    `,
  },
  {
    id: 16,
    name: 'oferta acceptată de client, condițiile ei; factura și textul semnat al contractului',
    sql: `
      ALTER TABLE offers ADD COLUMN agreed_at TEXT;
      ALTER TABLE offers ADD COLUMN conditions TEXT NOT NULL DEFAULT '';
      ALTER TABLE contracts ADD COLUMN invoiced_at TEXT;
      ALTER TABLE contracts ADD COLUMN invoice_no TEXT NOT NULL DEFAULT '';
      ALTER TABLE contracts ADD COLUMN signed_terms TEXT;
    `,
  },
];
