import { contact } from '@/lib/content';

export default function Footer() {
  // Rețelele fără link real încă nu apar.
  const socials = contact.socials.filter((s) => s.href && s.href !== '#');
  return (
    <footer className="footer">
      <span>© {new Date().getFullYear()} Sound Masters Events, Timișoara</span>
      <ul>
        {socials.map((s) => (
          <li key={s.label}>
            <a href={s.href} target="_blank" rel="noopener noreferrer">
              {s.label}
            </a>
          </li>
        ))}
        <li>
          <a href={`mailto:${contact.email}`}>{contact.email}</a>
        </li>
        <li>
          <a href="/confidentialitate">Confidențialitate</a>
        </li>
      </ul>
    </footer>
  );
}
