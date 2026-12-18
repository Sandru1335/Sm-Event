'use client';

import { useState } from 'react';

// Un text de copiat dintr-o apăsare (IBAN-ul, detaliile plății).
export default function CopyText({ text }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt('Copiază:', text);
    }
  }
  return (
    <span className="copytext">
      <span className="copytext__value">{text}</span>
      <button type="button" className="copytext__btn no-print" onClick={copy}>
        {copied ? 'Copiat' : 'Copiază'}
      </button>
    </span>
  );
}
