import '../panel.css';

export const metadata = {
  title: 'Boss | Sound Masters',
  robots: { index: false, follow: false },
  // „Adaugă pe ecranul principal”: iconița deschide direct panoul, fără bara browserului.
  manifest: '/boss.webmanifest',
  appleWebApp: { capable: true, title: 'SM Boss', statusBarStyle: 'black' },
};

export default function Layout({ children }) {
  return <div className="adm">{children}</div>;
}
