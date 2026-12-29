import { redirect } from 'next/navigation';

// Clienții sunt acum Evenimente. Pagina rămâne doar pentru linkurile vechi din emailuri.
export default function Page() {
  redirect('/boss/evenimente');
}
