'use client';

import Icon from '@/components/Icon';
import { useState } from 'react';
import { newMomentId } from '@/lib/plan';
import './plan.css';

// Editorul planului serii: momentele în ordinea serii (cu săgeți sus/jos), ora, ce vrei și piesele, cu limită.
// Îl folosesc clientul (pe pagina lui) și echipa (pe pagina evenimentului). `plan` vine cu piesele ca text, câte una pe rând.
export function toDraft(plan) {
  return {
    moments: (plan?.moments || []).map((m) => ({ ...m, songsText: (m.songs || []).join('\n') })),
    noPlayText: (plan?.noPlay || []).join('\n'),
    styles: plan?.styles || '',
  };
}
export function fromDraft(d) {
  return {
    moments: d.moments.map(({ songsText, ...m }) => ({ ...m, songs: songsText.split('\n').map((s) => s.trim()).filter(Boolean) })),
    noPlay: d.noPlayText.split('\n').map((s) => s.trim()).filter(Boolean),
    styles: d.styles,
  };
}

export default function PlanEditor({ draft, onChange, disabled }) {
  const [adding, setAdding] = useState('');
  const set = (patch) => onChange({ ...draft, ...patch });
  const setMoment = (id, patch) => set({ moments: draft.moments.map((m) => (m.id === id ? { ...m, ...patch } : m)) });
  const move = (i, dir) => {
    const list = [...draft.moments];
    const j = i + dir;
    if (j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    set({ moments: list });
  };
  const add = () => {
    const name = adding.trim();
    if (!name) return;
    set({ moments: [...draft.moments, { id: newMomentId(), name: name.slice(0, 60), time: '', wish: '', songsText: '', limit: 3 }] });
    setAdding('');
  };

  return (
    <fieldset className="plan" disabled={disabled}>
      <legend className="plan__title">Programul și muzica</legend>
      <p className="plan__hint">Momentele sunt în ordinea serii. Le muți cu săgețile, pui ora dacă o știi și piesele pe care le vrei, câte una pe rând (nume sau link de Spotify sau YouTube).</p>
      <ol className="plan__moments">
        {draft.moments.map((m, i) => {
          const count = m.songsText.split('\n').filter((s) => s.trim()).length;
          return (
            <li key={m.id} className="plan__moment">
              <div className="plan__head">
                <span className="plan__num">{i + 1}</span>
                <input className="plan__name" aria-label="Momentul" value={m.name} maxLength={60} onChange={(e) => setMoment(m.id, { name: e.target.value })} />
                <input className="plan__time" type="time" aria-label={`Ora pentru ${m.name}`} value={m.time} onChange={(e) => setMoment(m.id, { time: e.target.value })} />
                <span className="plan__tools">
                  <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Mută „${m.name}” mai sus`}>
                    <Icon name="up" />
                  </button>
                  <button type="button" onClick={() => move(i, 1)} disabled={i === draft.moments.length - 1} aria-label={`Mută „${m.name}” mai jos`}>
                    <Icon name="down" />
                  </button>
                  <button type="button" onClick={() => set({ moments: draft.moments.filter((x) => x.id !== m.id) })} aria-label={`Scoate „${m.name}”`}>
                    <Icon name="x" />
                  </button>
                </span>
              </div>
              <div className="plan__fields">
                <label className="field">
                  <span>Ce vrei la momentul ăsta</span>
                  <textarea rows={Math.min(6, Math.max(2, count + 1))} maxLength={500} value={m.wish} onChange={(e) => setMoment(m.id, { wish: e.target.value })} />
                </label>
                <label className="field">
                  <span>
                    Piese ({count} din {m.limit})
                  </span>
                  <textarea rows={Math.min(6, Math.max(2, count + 1))} value={m.songsText} onChange={(e) => setMoment(m.id, { songsText: e.target.value })} />
                  {count > m.limit && <em className="plan__over">Cel mult {m.limit}. Le păstrăm doar pe primele {m.limit}.</em>}
                </label>
              </div>
            </li>
          );
        })}
      </ol>
      <div className="plan__add">
        <label className="field">
          <span>Alt moment</span>
          <input value={adding} maxLength={60} placeholder="ex. Discursul nașilor" onChange={(e) => setAdding(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), add())} />
        </label>
        <button type="button" className="btn btn--small btn--ghost" onClick={add}>
          Adaugă
        </button>
      </div>
      <label className="field">
        <span>Nu cântați</span>
        <textarea rows={3} value={draft.noPlayText} placeholder="Piese sau genuri, câte una pe rând" onChange={(e) => set({ noPlayText: e.target.value })} />
      </label>
      <label className="field">
        <span>Ce se ascultă la voi</span>
        <textarea rows={3} maxLength={1000} value={draft.styles} placeholder="Genuri, artiști, ce le place invitaților" onChange={(e) => set({ styles: e.target.value })} />
      </label>
    </fieldset>
  );
}
