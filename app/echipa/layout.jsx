import '../panel.css';

export const metadata = {
  title: 'Echipa | Sound Masters',
  robots: { index: false, follow: false },
  // „Adaugă pe ecranul principal”: iconița deschide direct panoul, fără bara browserului.
  manifest: '/echipa.webmanifest',
  appleWebApp: { capable: true, title: 'SM Echipa', statusBarStyle: 'black' },
};

export default function Layout({ children }) {
  return <div className="adm">{children}</div>;
}
