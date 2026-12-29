import { redirect } from 'next/navigation';

// Cererile sunt acum în Evenimente. Pagina rămâne doar pentru linkurile vechi din emailuri.
export default function Page() {
  redirect('/boss/evenimente');
}
