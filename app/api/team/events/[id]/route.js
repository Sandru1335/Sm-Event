// Oricine din echipă poate șterge un eveniment fără contract.
import { deleteEventRequest } from '@/lib/eventActions';

export const runtime = 'nodejs';

export const DELETE = (request, ctx) => deleteEventRequest(request, ctx.params, 'team');
