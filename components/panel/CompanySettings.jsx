'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ADVANCE_PERCENT } from '@/lib/money';
import FormFoot from './FormFoot';
import useSave from './useSave';
import { useUnsaved } from './UnsavedGuard';

// Datele firmei și tot ce ajunge pe contract și la Plăți: unde se plătește, până când, textul și numerotarea.
export default function CompanySettings({ portal, series, year, next }) {
  const router = useRouter();
  const [f, setF] = useState(portal);
  const [num, setNum] = useState({ series, next });
  const [dirty, setDirty] = useState(false);
  const { state, save, clear } = useSave();
  useUnsaved(dirty);
  const touch = () => (setDirty(true), clear());
  const set = (k) => (e) => (setF({ ...f, [k]: e.target.value }), touch());
  const setN = (k) => (e) => (setNum({ ...num, [k]: e.target.value }), touch());

  async function onSubmit(e) {
    e.preventDefault();
    if ((num.series !== series || Number(num.next) !== next) && !(await save('/api/boss/numbering', 'POST', num, ''))) return;
    if (!(await save('/api/boss/portal', 'PUT', f))) return;
    setDirty(false);
    router.refresh();
  }

  const field = (k, label, props, className = '') => (
    <label className={`field ${className}`} key={k}>
      <span>{label}</span>
      <input value={f[k]} onChange={set(k)} {...props} />
    </label>
  );
  const code = `${String(num.series || '').toUpperCase()}-${year}/${String(num.next || '').padStart(3, '0')}`;

  return (
    <form className="adm-card" onSubmit={onSubmit}>
      <div className="adm-details">
        <section>
          <h2 className="adm-h2">Firma</h2>
          <p className="adm-muted adm-small adm-lead">Apar pe site, pe contract și pe pagina clientului. Ce lași gol nu apare nicăieri.</p>
          <div className="adm-fields">
            {field('beneficiary', 'Denumirea din acte', { maxLength: 120, placeholder: 'ex. SOUND MASTERS EVENTS SRL' }, 'field--2')}
            {field('cui', 'CUI', { maxLength: 20 })}
            {field('phone', 'Telefon', { type: 'tel', inputMode: 'tel', maxLength: 30, placeholder: '0722 123 456' })}
            {field('address', 'Adresa', { maxLength: 200 }, 'field--2')}
            {field('email', 'Email', { type: 'email', maxLength: 120 })}
            {field('instagram', 'Instagram', { inputMode: 'url', maxLength: 300, placeholder: 'https://instagram.com/…' })}
            {field('facebook', 'Facebook', { inputMode: 'url', maxLength: 300, placeholder: 'https://facebook.com/…' })}
            {field('tiktok', 'TikTok', { inputMode: 'url', maxLength: 300, placeholder: 'https://tiktok.com/@…' })}
          </div>
        </section>
        <section>
          <h2 className="adm-h2">Plățile clientului</h2>
          {!f.iban && <p className="adm-alert adm-small">Fără IBAN, clientul citește că îi trimiteți datele de plată pe WhatsApp.</p>}
          <div className="adm-fields">
            {field('iban', 'IBAN', { maxLength: 42, autoComplete: 'off', spellCheck: false }, 'field--all')}
            {field('bank', 'Banca', { maxLength: 80 }, 'field--all')}
            {field('advanceDays', `Avansul (${ADVANCE_PERCENT}%): la câte zile de la confirmare`, { type: 'number', min: 0, max: 120, required: true }, 'field--all')}
            {field('balanceDays', 'Restul: cu câte zile înainte de eveniment', { type: 'number', min: 0, max: 120, required: true }, 'field--all')}
          </div>
        </section>
        <section>
          <h2 className="adm-h2">Contractul</h2>
          <label className="field">
            <span>Textul contractului (apare pe pagina clientului și pe contractul de printat)</span>
            <textarea rows={12} maxLength={20000} value={f.terms} onChange={set('terms')} placeholder="Lasă-l citit de un avocat. Contractele deja făcute păstrează textul pe care l-au avut." />
          </label>
        </section>
        <section>
          <h2 className="adm-h2">Numerotare</h2>
          <div className="adm-fields">
            <label className="field">
              <span>Serie</span>
              <input value={num.series} maxLength={15} onChange={setN('series')} required />
            </label>
            <label className="field">
              <span>Următorul număr</span>
              <input type="number" min={1} max={99999} value={num.next} onChange={setN('next')} required />
            </label>
          </div>
          <p className="adm-muted adm-small adm-section">
            Următorul contract va fi <strong>{code}</strong>. Dacă ai deja contracte pe hârtie anul ăsta, pune numărul de la care continui.
          </p>
        </section>
      </div>
      <FormFoot state={state} stick />
    </form>
  );
}
