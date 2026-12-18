import { redirect } from 'next/navigation';

// Cererile sunt acum în Clienți. Pagina rămâne doar pentru linkurile vechi din emailuri.
export default function Leads() {
  redirect('/boss/clienti');
}
