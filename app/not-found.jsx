import Link from 'next/link';

export const metadata = { title: 'Pagina nu există | Sound Masters', robots: { index: false } };

export default function NotFound() {
  return (
    <main className="lost">
      <h1 className="section-heading">Pagina nu există</h1>
      <p>Poate linkul e vechi sau scris greșit.</p>
      <Link className="btn" href="/">
        Du-mă la prima pagină
      </Link>
    </main>
  );
}
