'use client';

import useRefresh from './useRefresh';
import HeadForm from './HeadForm';
import FormFoot from './FormFoot';
import useSave from './useSave';

// Capul paginii Cheltuieli, cu „+ Cheltuială”.
export function ExpensesHead({ year, categories, today }) {
  return (
    <HeadForm
      back={{ href: `/boss/contabilitate?an=${year}`, label: 'Contabilitate' }}
      title={`Cheltuieli ${year}`}
      button="+ Cheltuială"
      formTitle="Cheltuială nouă"
      form={(close) => <ExpenseForm categories={categories} today={today} onCancel={close} />}
    />
  );
}

// Cheltuială nouă: generală (pagina Cheltuieli) sau a unui eveniment (`eventId`, fila Bani).
export default function ExpenseForm({ categories, today, eventId, onCancel }) {
  const refresh = useRefresh();
  const { state, save } = useSave();

  async function onSubmit(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    if (eventId) data.eventId = eventId;
    if (!(await save('/api/boss/expenses', 'POST', data, 'Cheltuiala e trecută.'))) return;
    form.reset();
    refresh();
  }

  return (
    <form  onSubmit={onSubmit}>
      <div className="adm-fields">
        <label className="field">
          <span>Data</span>
          <input name="date" type="date" required defaultValue={today} />
        </label>
        <label className="field">
          <span>Suma (€)</span>
          <input name="amount" inputMode="decimal" required placeholder="ex. 120" />
        </label>
        <label className="field">
          <span>Categorie</span>
          <select name="category" defaultValue={eventId ? 'combustibil' : 'altele'}>
            {categories.map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Ce</span>
          <input name="description" maxLength={300} placeholder="ex. Motorină Vivaro, drum la Arad" />
        </label>
      </div>
      <FormFoot
        state={state}
        left={
          <button type="button" className="adm-link" onClick={onCancel}>
            {state.ok ? 'Închide' : 'Renunță'}
          </button>
        }
      />
    </form>
  );
}
