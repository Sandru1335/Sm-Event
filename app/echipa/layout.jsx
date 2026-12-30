import '../panel.css';

export const metadata = {
  title: 'Echipa | Sound Masters',
  robots: { index: false, follow: false },
  // „Adaugă pe ecranul principal”: iconița deschide direct panoul, fără bara browserului.
  manifest: '/echipa.webmanifest',
  appleWebApp: { capable: true, title: 'SM Echipa', statusBarStyle: 'default' },
};

export const viewport = { themeColor: '#f8f9fa' };

export default function Layout({ children }) {
  return <div className="adm light">{children}</div>;
}
