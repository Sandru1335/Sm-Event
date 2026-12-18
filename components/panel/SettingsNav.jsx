import Link from 'next/link';

const ITEMS = [
  ['/boss/setari', 'General'],
  ['/boss/pachete', 'Pachete'],
  ['/boss/setari/seara', 'Seara'],
  ['/boss/site', 'Site'],
];

// Sub-meniul Setărilor: lucruri pe care le schimbi rar.
export default function SettingsNav({ current }) {
  return (
    <nav className="adm-tabs" aria-label="Setări">
      {ITEMS.map(([href, label]) => (
        <Link key={href} href={href} className="chip" aria-current={current === href ? 'page' : undefined} aria-pressed={current === href}>
          {label}
        </Link>
      ))}
    </nav>
  );
}
