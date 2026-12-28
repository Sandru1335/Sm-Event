'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import CrewPicker from './CrewPicker';
import LocationInput from './LocationInput';
import { checkPhone } from '@/lib/phone';

// Eveniment nou: din calendar (boss sau echipă), într-o fereastră mică lângă ziua pe care ai apăsat,
// sau din Evenimente (boss), unde data poate rămâne necompletată și o pui după, în detalii.
// Titlul spune și ce eveniment e („Nuntă Ana și Mihai”). Orele merg din 30 în 30 de minute, dintr-o listă.
// Pornește neconfirmat; dacă e deja sigur, alegi „Confirmat”. Telefonul se verifică pe loc.
// Cât timp e deschisă, calendarul desenează blocul nou (onDraft). Salvat, rămâi în calendar (onCreated).

const pad = (n) => String(n).padStart(2, '0');
const toMin = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const fromMin = (m) => `${pad(Math.floor(((m + 1440) % 1440) / 60))}:${pad(((m % 60) + 60) % 60)}`;
// Ziua unui eveniment începe dimineața: lista merge de la 08:00 până a doua zi la 07:30.
const SLOTS = Array.from({ length: 48 }, (_, i) => fromMin(8 * 60 + i * 30));
const roundSlot = (t) => (/^\d{2}:\d{2}$/.test(t || '') ? fromMin(Math.floor(toMin(t) / 30) * 30) : '');
const lengthOf = (start, end) => {
  let d = toMin(end) - toMin(start);
  if (d <= 0) d += 1440;
  return d;
};
const fmtLength = (m) => (m % 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m / 60} h`);

export default function NewEventForm({ members, schedule, api = '/api/boss', defaultDate, defaultStartTime = '17:00', defaultEndTime = '', defaultCrew = [], onCancel, onDraft, onCreated }) {
  const router = useRouter();
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(defaultDate || '');
  const [startTime, setStartTime] = useState(roundSlot(defaultStartTime) || '17:00');
  const [endTime, setEndTime] = useState(roundSlot(defaultEndTime));
  const [status, setStatus] = useState('neconfirmat');
  const [crew, setCrew] = useState(defaultCrew);
  const [phone, setPhone] = useState('');
  const [errors, setErrors] = useState({});
  const [state, setState] = useState({ busy: false, error: '' });

  useEffect(() => {
    onDraft?.({ date, startTime, endTime, crew, title });
  }, [date, startTime, endTime, crew, title, onDraft]);

  // Muți începutul: sfârșitul se mută cu el, ca evenimentul să țină la fel de mult.
  function changeStart(next) {
    if (endTime) setEndTime(fromMin(toMin(next) + lengthOf(startTime, endTime)));
    setStartTime(next);
  }

  const endOptions = useMemo(() => Array.from({ length: 24 }, (_, i) => fromMin(toMin(startTime) + (i + 1) * 30)), [startTime]);

  function checkPhoneNow() {
    const p = checkPhone(phone, { required: true });
    setErrors((e) => ({ ...e, clientPhone: p.error || '' }));
    if (!p.error) setPhone(p.phone);
    return !p.error;
  }

  async function onSubmit(e) {
    e.preventDefault();
    if (!checkPhoneNow()) return;
    setState({ busy: true, error: '' });
    const data = Object.fromEntries(new FormData(e.currentTarget));
    const res = await fetch(`${api}/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...data, startTime, endTime, status, crew, clientPhone: phone }),
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) {
      if (j.field) setErrors((x) => ({ ...x, [j.field]: j.error }));
      return setState({ busy: false, error: j.field ? '' : j.error || 'Nu s-a putut salva.' });
    }
    if (onCreated) return onCreated(j);
    router.push(api === '/api/boss' ? `/boss/clienti/${j.leadId}` : `/echipa/evenimente/${j.id}`);
  }

  return (
    <form className="adm-newev" onSubmit={onSubmit} noValidate>
      <div className="adm-grid">
        <label className="field field--wide">
          <span>Ce eveniment e și al cui</span>
          <input
            name="title"
            required
            maxLength={120}
            placeholder="ex. Nuntă Ana și Mihai"
            value={title}
            onChange={(e) => (setTitle(e.target.value), setErrors((x) => ({ ...x, title: '' })))}
            autoFocus
            aria-invalid={Boolean(errors.title)}
          />
          {errors.title && <em className="adm-error adm-small">{errors.title}</em>}
        </label>

        <label className="field">
          <span>Data</span>
          <input name="date" type="date" required={Boolean(defaultDate)} value={date} onChange={(e) => setDate(e.target.value)} aria-invalid={Boolean(errors.date)} />
          {errors.date && <em className="adm-error adm-small">{errors.date}</em>}
        </label>

        <div className="field">
          <span id="ev-status">Status</span>
          <div className="adm-seg" role="radiogroup" aria-labelledby="ev-status">
            {[
              ['neconfirmat', 'Neconfirmat'],
              ['confirmat', 'Confirmat'],
            ].map(([k, l]) => (
              <button key={k} type="button" role="radio" aria-checked={status === k} className={`adm-seg__opt adm-seg__opt--${k}`} onClick={() => setStatus(k)}>
                {l}
              </button>
            ))}
          </div>
        </div>

        <label className="field">
          <span>Începe la</span>
          <select className="adm-time" value={startTime} onChange={(e) => changeStart(e.target.value)}>
            {SLOTS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </label>

        <label className="field">
          <span>Se termină la</span>
          <select className="adm-time" value={endTime} onChange={(e) => setEndTime(e.target.value)}>
            <option value="">nu știu încă</option>
            {endOptions.map((t) => (
              <option key={t} value={t}>
                {t} ({fmtLength(lengthOf(startTime, t))})
              </option>
            ))}
          </select>
        </label>

        <LocationInput fillAddress="address" />
        <input type="hidden" name="address" />

        <label className="field">
          <span>Persoana de contact</span>
          <input name="clientName" maxLength={80} autoComplete="off" />
        </label>

        <label className="field">
          <span>Telefon</span>
          <input
            required
            name="clientPhone"
            type="tel"
            inputMode="tel"
            maxLength={30}
            placeholder="0722 123 456"
            value={phone}
            onChange={(e) => (setPhone(e.target.value), errors.clientPhone && setErrors((x) => ({ ...x, clientPhone: '' })))}
            onBlur={checkPhoneNow}
            aria-invalid={Boolean(errors.clientPhone)}
            autoComplete="off"
          />
          {errors.clientPhone && <em className="adm-error adm-small">{errors.clientPhone}</em>}
        </label>

        <div className="field--wide">
          <CrewPicker members={members} crew={crew} onChange={setCrew} disabled={state.busy} schedule={schedule} date={date} />
        </div>
      </div>
      <div className="adm-row">
        <button className="btn btn--small" type="submit" disabled={state.busy}>
          {state.busy ? 'Se salvează…' : 'Adaugă evenimentul'}
        </button>
        <button type="button" className="adm-link" onClick={onCancel}>
          Renunță
        </button>
        {state.error && <span className="adm-error adm-small">{state.error}</span>}
      </div>
    </form>
  );
}
