// Notițele de la eveniment. Oricine din echipă scrie. Șterge doar cine a scris-o.
import { getEvent, addNote, getNote, deleteNote } from '@/lib/events';
import { logActivity } from '@/lib/store';
import { json, fail, readJson, requireZone } from '@/lib/http';

export const runtime = 'nodejs';

export async function POST(request, { params }) {
  const { id } = await params;
  const { session, response } = await requireZone(request, 'team');
  if (response) return response;
  if (!/^\d+$/.test(id)) return fail('Evenimentul nu există.', 404);
  const text = String((await readJson(request))?.text ?? '').trim().slice(0, 2000);
  if (!text) return fail('Notița e goală.');
  const event = await getEvent(id);
  if (!event) return fail('Evenimentul nu există.', 404);
  const note = await addNote(id, { actor: session.actorName, actorSlug: session.actor, text });
  await logActivity({ zone: session.zone, actor: session.actorName, action: 'a scris o notiță la eveniment', target: event.title });
  return json({ ok: true, note });
}

export async function DELETE(request, { params }) {
  const { id } = await params;
  const { session, response } = await requireZone(request, 'team');
  if (response) return response;
  const noteId = new URL(request.url).searchParams.get('note');
  if (!/^\d+$/.test(id) || !/^\d+$/.test(noteId || '')) return fail('Notița nu există.', 404);
  const note = await getNote(noteId);
  if (!note || note.eventId !== Number(id)) return fail('Notița nu există.', 404);
  if (note.actorSlug !== session.actor) return fail('Poți șterge doar notițele tale.', 403);
  await deleteNote(noteId);
  return json({ ok: true });
}
