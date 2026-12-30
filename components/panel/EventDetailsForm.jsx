'use client';

import { useState } from 'react';
import useRefresh from './useRefresh';
import CrewPicker from './CrewPicker';
import LocationInput from './LocationInput';
import TimeSelect from './TimeSelect';
import GuestsInput from './GuestsInput';
import FormFoot from './FormFoot';
import DeleteEvent from './DeleteEvent';
import useSave from './useSave';
import { useUnsaved } from './UnsavedGuard';
import { checkPhone } from '@/lib/phone';
import { fmtDayLong } from '@/lib/dates';

// Detaliile evenimentului, singurul loc unde se schimbă: când, unde, cine e contactul, cine merge, întâlnirea și notițele.
// Se copiază singure pe contract și pe pagina clientului. Statusul e sus, lângă titlu.
export default function EventDetailsForm({ event, members, hasContract, schedule, meetingAt = '', notes = '' }) {
  const refresh = useRefresh();
  const [crew, setCrew] = useState(event.crew);
  const [date, setDate] = useState(event.date);
  const [dirty, setDirty] = useState(false);
  const { state, save, fail, clear } = useSave();
  useUnsaved(dirty);
  const touch = () => (setDirty(true), clear());

  async function onSubmit(e) {
    e.preventDefault();
    const { meetDay, meetTime, ...data } = Object.fromEntries(new FormData(e.currentTarget));
    const p = checkPhone(data.clientPhone, { required: event.status !== 'draft' });
    if (p.error) return fail(p.error);
    if (Boolean(meetDay) !== Boolean(meetTime)) return fail('La întâlnire alege și ziua, și ora.');
    if (!(await save(`/api/boss/events/${event.id}`, 'PATCH', { ...data, clientPhone: p.phone, crew, meetingAt: meetDay ? `${meetDay}T${meetTime}` : '' }))) return;
    setDirty(false);
    refresh();
  }

  return (
    <form className="adm-card adm-details" onSubmit={onSubmit} onChange={touch}>
      <section>
        <h2 className="adm-h2">Eveniment</h2>
        <div className="adm-fields">
          <label className="field field--2">
            <span>Ce eveniment e și al cui</span>
            <input name="title" required maxLength={120} defaultValue={event.title} />
          </label>
          <label className="field field--half">
            <span>Data</span>
            <input name="date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            {date > '2000' && (
              <em className="adm-muted adm-small">
                {fmtDayLong(date)}
                {hasContract && date !== event.date && '. Se schimbă și pe contract.'}
              </em>
            )}
          </label>
          <label className="field field--half">
            <span>Începe la</span>
            <TimeSelect name="startTime" value={event.startTime} empty="nestabilit" />
          </label>
          <LocationInput defaultValue={event.location} fillAddress="address" />
          <label className="field">
            <span>Adresă</span>
            <input name="address" maxLength={200} defaultValue={event.address} />
          </label>
          <label className="field field--half">
            <span>Număr de invitați</span>
            <GuestsInput defaultValue={event.guests} />
          </label>
          <label className="field field--half">
            <span>Echipa ajunge la</span>
            <TimeSelect name="arriveTime" value={event.arriveTime} empty="nestabilit" />
          </label>
        </div>
        <CrewPicker members={members} crew={crew} onChange={(next) => (setCrew(next), touch())} disabled={state.busy} schedule={schedule} date={date} eventId={event.id} />
      </section>

      <section>
        <h2 className="adm-h2">Contact</h2>
        <div className="adm-fields">
          <label className="field field--half">
            <span>Persoana de contact</span>
            <input name="clientName" maxLength={80} defaultValue={event.clientName} />
          </label>
          <label className="field field--half">
            <span>Telefon</span>
            <input name="clientPhone" type="tel" inputMode="tel" required={event.status !== 'draft'} maxLength={30} defaultValue={event.clientPhone} placeholder="0722 123 456" />
          </label>
          <label className="field">
            <span>Email</span>
            <input name="clientEmail" type="email" maxLength={120} defaultValue={event.clientEmail} />
          </label>
          <div className="field">
            <span>Întâlnire</span>
            <div className="adm-pair">
              <input name="meetDay" type="date" defaultValue={meetingAt.slice(0, 10)} aria-label="Ziua întâlnirii" />
              <TimeSelect name="meetTime" value={meetingAt.slice(11, 16)} empty="ora" aria-label="Ora întâlnirii" />
            </div>
          </div>
          <label className="field field--all">
            <span>Notițe (clientul nu le vede)</span>
            <textarea name="notes" rows={3} maxLength={2000} defaultValue={notes} />
          </label>
        </div>
      </section>

      <FormFoot state={state} stick left={!hasContract && <DeleteEvent eventId={event.id} title={event.title} />} />
    </form>
  );
}
