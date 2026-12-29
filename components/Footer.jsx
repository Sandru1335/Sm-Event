export default function Footer({ company }) {
  return (
    <footer className="footer">
      <span>© {new Date().getFullYear()} Sound Masters Events, Timișoara</span>
      <ul>
        {company.socials.map((s) => (
          <li key={s.label}>
            <a href={s.href} target="_blank" rel="noopener noreferrer">
              {s.label}
            </a>
          </li>
        ))}
        <li>
          <a href={`mailto:${company.email}`}>{company.email}</a>
        </li>
        {company.phone && (
          <li>
            <a href={`tel:${company.phone.replace(/\s/g, '')}`}>{company.phone}</a>
          </li>
        )}
        <li>
          <a href="/confidentialitate">Confidențialitate</a>
        </li>
      </ul>
    </footer>
  );
}
