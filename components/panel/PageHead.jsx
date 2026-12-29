import Icon from '@/components/Icon';
import Link from 'next/link';

// Capul paginii, la fel peste tot: în stânga înapoi și titlul, în dreapta acțiunile (cea principală ultima).
export default function PageHead({ back, title, meta, children }) {
  return (
    <header className="adm-phead">
      <div className="adm-phead__l">
        {back && (
          <Link href={back.href} className="adm-back" aria-label={`Înapoi la ${back.label}`} title={back.label}>
            <Icon name="back" size={20} />
          </Link>
        )}
        <div>
          <h1 className="adm-title">{title}</h1>
          {meta && <p className="adm-phead__meta">{meta}</p>}
        </div>
      </div>
      {children && <div className="adm-phead__r">{children}</div>}
    </header>
  );
}
