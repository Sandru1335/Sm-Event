'use client';

// Câmpurile care se completează singure: apeși pe unul și intră în text, unde e cursorul.
export default function FieldPicker({ fields, onPick }) {
  return (
    <div className="adm-fieldpick">
      <h2 className="adm-h2">Câmpuri</h2>
      <p className="adm-muted adm-small">Pui cursorul în text și apeși pe câmp. La client apare valoarea lui.</p>
      <ul>
        {fields.map(([k, what]) => (
          <li key={k}>
            {/* mousedown ar muta cursorul din text înainte de clic */}
            <button type="button" className="chip" onMouseDown={(e) => e.preventDefault()} onClick={() => onPick(`{${k}}`)}>
              {what}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

// Scrie `text` în câmpul `el`, unde e cursorul, ca și cum ar fi tastat.
export function insertAt(el, text) {
  if (!el) return;
  el.focus();
  el.setRangeText(text, el.selectionStart, el.selectionEnd, 'end');
  el.dispatchEvent(new Event('input', { bubbles: true }));
}
