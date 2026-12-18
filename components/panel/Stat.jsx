import Link from 'next/link';

// O cifră mare cu eticheta ei, pe panouri.
export default function Stat({ label, value, hint, href, tone }) {
  const body = (
    <>
      <span className={`adm-stat__value${tone ? ` adm-stat__value--${tone}` : ''}`}>{value}</span>
      <span className="adm-stat__label">{label}</span>
      {hint && <span className="adm-muted adm-small">{hint}</span>}
    </>
  );
  return href ? (
    <Link href={href} className="adm-stat adm-stat--link">
      {body}
    </Link>
  ) : (
    <div className="adm-stat">{body}</div>
  );
}
