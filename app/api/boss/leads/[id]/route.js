// Fișa clientului: etapa aleasă de boss (nou, sunat, întâlnire, pierdut), datele clientului, notițele, DJ-ul propus.
import { updateLead, getLead, deleteLead, getMember, logActivity } from '@/lib/store';
import { STAGE_LABEL } from '@/lib/clients';
import { json, fail, readJson, requireZone } from '@/lib/http';
import { isEmail } from '@/lib/mail';

export const runtime = 'nodejs';

const text = (v, max) => String(v ?? '').trim().slice(0, max);
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const MEETING = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

// Etapa aleasă cu mâna → starea cererii și întâlnirea.
const STAGE_FIELDS = {
  nou: () => ({ status: 'nou', meetingAt: null }),
  sunat: () => ({ status: 'contactat', meetingAt: null }),
  intalnire: (b) => (MEETING.test(b.meetingAt || '') ? { status: 'contactat', meetingAt: b.meetingAt } : null),
  pierdut: () => ({ status: 'pierdut' }),
  redeschide: () => ({ status: 'contactat' }),
};

export async function PATCH(request, { params }) {
  const { id } = await params;
  const { session, response } = await requireZone(request, 'boss');
  if (response) return response;
  if (!/^\d+$/.test(id)) return fail('Clientul nu există.', 404);

  const body = await readJson(request);
  if (!body) return fail('Date invalide.');

  const fields = {};
  let action = '';
  if ('stage' in body) {
    const make = STAGE_FIELDS[body.stage];
    if (!make) return fail('Etapă necunoscută.');
    const f = make(body);
    if (!f) return fail('Alege ziua și ora întâlnirii.');
    Object.assign(fields, f);
    action =
      body.stage === 'redeschide'
        ? 'a redeschis clientul'
        : body.stage === 'intalnire'
          ? `a stabilit întâlnirea (${body.meetingAt.replace('T', ' ')})`
          : `a mutat clientul la „${STAGE_LABEL[body.stage]}”`;
  }

  if ('name' in body) {
    fields.name = text(body.name, 80);
    if (!fields.name) return fail('Numele nu poate fi gol.');
  }
  if ('phone' in body) fields.phone = text(body.phone, 30);
  if ('email' in body) {
    fields.email = text(body.email, 120);
    if (fields.email && !isEmail(fields.email)) return fail('Emailul nu arată bine.');
  }
  if ('date' in body) {
    if (body.date && !DATE.test(body.date)) return fail('Data nu e bună.');
    fields.date = body.date || null;
  }
  if ('type' in body) fields.type = text(body.type, 60);
  if ('location' in body) fields.location = text(body.location, 120);
  if ('guests' in body) {
    const g = Number.parseInt(body.guests, 10);
    fields.guests = Number.isFinite(g) && g > 0 && g < 100000 ? g : null;
  }
  if ('message' in body) fields.message = text(body.message, 2000);
  if ('contactWhen' in body) fields.contactWhen = text(body.contactWhen, 120);
  if ('notes' in body) fields.notes = text(body.notes, 2000);
  if ('dj' in body) {
    const m = body.dj ? await getMember(body.dj) : null;
    if (body.dj && m?.role !== 'dj') return fail('DJ necunoscut.');
    fields.dj = body.dj || null;
  }

  if (!(await getLead(id))) return fail('Clientul nu există.', 404);
  const lead = await updateLead(id, fields);
  if (!lead) return fail('Nimic de schimbat.');
  if (action) await logActivity({ zone: 'boss', actor: session.actorName, action, target: lead.name });
  return json({ ok: true, lead });
}

// Șterge datele clientului (la cererea lui). Nu merge dacă există contract.
export async function DELETE(request, { params }) {
  const { id } = await params;
  const { session, response } = await requireZone(request, 'boss');
  if (response) return response;
  if (!/^\d+$/.test(id)) return fail('Clientul nu există.', 404);
  const r = await deleteLead(id);
  if (r.error) return fail(r.error, r.status);
  await logActivity({ zone: 'boss', actor: session.actorName, action: 'a șters datele unui client', target: `#${id}` });
  return json({ ok: true });
}
