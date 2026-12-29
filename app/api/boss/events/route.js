// Eveniment nou, din Evenimente sau din Calendar (boss și echipă). Pornește neconfirmat, dacă nu alegi „Confirmat”.
import { createEventRequest } from '@/lib/eventActions';

export const runtime = 'nodejs';

export const POST = (request) => createEventRequest(request);
