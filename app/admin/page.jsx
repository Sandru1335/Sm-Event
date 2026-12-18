import { redirect } from 'next/navigation';

// Adresa veche: totul s-a mutat în /echipa și /boss.
export default function OldAdmin() {
  redirect('/echipa');
}
