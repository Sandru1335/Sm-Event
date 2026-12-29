import { Q_FIELDS } from '@/lib/questionnaire';

// Ce a completat clientul despre locație și ziua evenimentului, pentru echipă. Câmpurile goale nu apar.
export default function QuestionnaireAnswers({ answers, compact = false }) {
  const fields = Q_FIELDS.filter((f) => answers?.[f.key]);
  if (!fields.length) return null;
  return (
    <dl className={`adm-answers${compact ? ' adm-answers--compact' : ''}`}>
      {fields.map((f) => (
        <div key={f.key} className={f.type === 'textarea' ? 'is-long' : ''}>
          <dt>{f.short || f.label}</dt>
          <dd>{answers[f.key]}</dd>
        </div>
      ))}
    </dl>
  );
}
