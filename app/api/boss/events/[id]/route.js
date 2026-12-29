// Un eveniment: schimbarea detaliilor și a statusului, ștergerea (boss și echipă).
import { updateEventRequest, deleteEventRequest } from '@/lib/eventActions';

export const runtime = 'nodejs';

export const PATCH = (request, ctx) => updateEventRequest(request, ctx.params);
export const DELETE = (request, ctx) => deleteEventRequest(request, ctx.params);
