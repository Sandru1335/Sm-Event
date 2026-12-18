import '../panel.css';

export const metadata = {
  title: 'Boss | Sound Masters',
  robots: { index: false, follow: false },
};

export default function Layout({ children }) {
  return <div className="adm">{children}</div>;
}
