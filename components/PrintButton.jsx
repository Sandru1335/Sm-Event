'use client';

export default function PrintButton({ children = 'Printează / salvează PDF', className = 'btn btn--small btn--ghost' }) {
  return (
    <button type="button" className={className} onClick={() => window.print()}>
      {children}
    </button>
  );
}
