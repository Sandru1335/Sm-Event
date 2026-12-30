'use client';

import { useEffect, useState } from 'react';
import CrewPicker from './CrewPicker';
import LocationInput from './LocationInput';
import TimeSelect, { roundSlot } from './TimeSelect';
import FormFoot from './FormFoot';
import useBase from './useBase';
import { api } from '@/lib/api';
import { useUnsaved } from './UnsavedGuard';
import { checkPhone } from '@/lib/phone';
import { baseOf } from '@/lib/base';
import { fmtDayLong } from '@/lib/dates';

// Eveniment nou: într-o fereastră mică lângă ziua pe care ai apăsat în calendar.
// Titlul spune și ce eveniment e („Nuntă Ana și Mihai”). Pornește neconfirmat; boss-ul îl poate pune direct pe „Confirmat”.
// „Salvează ca draft”: ajunge titlul, restul îl completezi mai târziu.
// Cât timp e deschisă, calendarul desenează blocul nou (onDraft). Salvat, rămâi în calendar (onCreated).
export default function NewEventForm({ members, schedule, defaultDate, defaultStartTime = '17:00', defaultCrew = [], onCancel, onDraft, onCreated }) {
  const boss = useBase() === baseOf('boss');
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(defaultDate || '');
  const [startTime, setStartTime] = useState(roundSlot(defaultStartTime) || '17:00');
  const [status, setStatus] = useState('neconfirmat');
  const [crew, setCrew] = useState(defaultCrew);
  const [phone, setPhone] = useState('');
  const [errors, setErrors] = useState({});
  const [state, setState] = useState({ busy: false, error: '' });
  useUnsaved(Boolean(title || phone));

  useEffect(() => {
    onDraft?.({ date, startTime, crew, title });
  }, [date, startTime, crew, title, onDraft]);

  function checkPhoneNow() {
    const p = checkPhone(phone, { required: true });
    setErrors((e) => ({ ...e, clientPhone: p.error || '' }));
    if (!p.error) setPhone(p.phone);
    return !p.error;
  }

  async function submit(form, draft) {
    if (draft ? phone && !checkPhoneNow() : !checkPhoneNow()) return;
    setState({ busy: true, error: '' });
    const data = Object.fromEntries(new FormData(form));
    const j = await api('/api/boss/events', 'POST', { ...data, startTime, status: draft ? 'draft' : status, crew, clientPhone: phone });
    if (j.error) {
      if (j.field) setErrors((x) => ({ ...x, [j.field]: j.error }));
      return setState({ busy: false, error: j.field ? '' : j.error });
    }
    onCreated(j, draft);
  }

  return (
    <form className="adm-newev" onSubmit={(e) => (e.preventDefault(), submit(e.currentTarget, false))} noValidate>
      <div className="adm-fields">
        <label className="field field--all">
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
          <input name="date" type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-invalid={Boolean(errors.date)} />
          {errors.date ? <em className="adm-error adm-small">{errors.date}</em> : date > '2000' && <em className="adm-muted adm-small">{fmtDayLong(date)}</em>}
        </label>

        <label className="field">
          <span>Începe la</span>
          <TimeSelect value={startTime} onChange={(e) => setStartTime(e.target.value)} />
        </label>

        <LocationInput fillAddress="address" />
        <input type="hidden" name="address" />

        {boss && <div className="field">
          <span id="ev-status">Status</span>
          <div className="adm-seg" role="radiogroup" aria-labelledby="ev-status">
            {[
              ['neconfirmat', 'Neconfirmat'],
              ['confirmat', 'Confirmat'],
            ].map(([k, l]) => (
              <button key={k} type="button" role="radio" aria-checked={status === k} className={`adm-seg__opt adm-st--${k}`} onClick={() => setStatus(k)}>
                {l}
              </button>
            ))}
          </div>
        </div>}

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
            onBlur={() => phone && checkPhoneNow()}
            aria-invalid={Boolean(errors.clientPhone)}
            autoComplete="off"
          />
          {errors.clientPhone && <em className="adm-error adm-small">{errors.clientPhone}</em>}
        </label>
      </div>
      <CrewPicker members={members} crew={crew} onChange={setCrew} disabled={state.busy} schedule={schedule} date={date} />
      <FormFoot
        state={state}
        left={
          <button type="button" className="adm-link" onClick={onCancel}>
            Renunță
          </button>
        }
      >
        <button type="button" className="btn btn--small btn--ghost" disabled={state.busy} onClick={(e) => submit(e.currentTarget.form, true)}>
          Salvează ca draft
        </button>
        <button type="submit" className="btn btn--small" disabled={state.busy}>
          {state.busy ? 'Se salvează…' : 'Salvează'}
        </button>
      </FormFoot>
    </form>
  );
}
