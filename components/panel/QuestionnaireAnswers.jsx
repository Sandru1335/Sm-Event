import { Q_SECTIONS } from '@/lib/questionnaire';

// Răspunsurile clientului, pe secțiuni. Secțiunile goale nu apar.
export default function QuestionnaireAnswers({ answers, compact = false }) {
  const sections = Q_SECTIONS.map((s) => ({ ...s, fields: s.fields.filter((f) => answers?.[f.key]) })).filter((s) => s.fields.length);
  if (!sections.length) return null;
  return (
    <div className={`adm-answers${compact ? ' adm-answers--compact' : ''}`}>
      {sections.map((s) => (
        <section key={s.title}>
          <h3 className="adm-doc__h">{s.title}</h3>
          <dl>
            {s.fields.map((f) => (
              <div key={f.key} className={f.type === 'textarea' ? 'is-long' : ''}>
                <dt>{f.label}</dt>
                <dd>{answers[f.key]}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
  );
}
