// Sesiunea curentă, pentru paginile din /echipa și /boss (componente de server).
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { COOKIE, sessionFromToken, canAccess } from './auth.js';

export async function currentSession() {
  const store = await cookies();
  return sessionFromToken(store.get(COOKIE)?.value);
}

export async function requireTeam() {
  const session = await currentSession();
  if (!canAccess(session, 'team')) redirect('/echipa/intra');
  if (!session.actor) redirect('/echipa/cine');
  return session;
}

export async function requireBoss() {
  const session = await currentSession();
  if (!canAccess(session, 'boss')) redirect('/boss/intra');
  return session;
}

// Pentru ecranele comune: cere zona din adresă (/boss sau /echipa).
export const requirePanel = (zone) => (zone === 'boss' ? requireBoss() : requireTeam());
