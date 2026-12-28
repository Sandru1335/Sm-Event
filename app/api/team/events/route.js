// Eveniment nou din calendarul echipei. Oricine din echipă poate adăuga.
import { createEventRequest } from '@/lib/eventActions';

export const runtime = 'nodejs';

export const POST = (request) => createEventRequest(request, 'team');
