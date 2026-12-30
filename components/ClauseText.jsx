// Clauzele contractului, numerotate. La fel pe pagina clientului, pe hârtie și în editor.
export default function ClauseText({ clauses, className = '' }) {
  const numbered = clauses.filter((c) => c.title).length > 1;
  let n = 0;
  return (
    <div className={`clauses ${className}`}>
      {clauses.map((c, i) => (
        <section key={i}>
          {c.title && (
            <h3>
              {numbered && `${++n}. `}
              {c.title}
            </h3>
          )}
          {c.text && <p>{c.text}</p>}
        </section>
      ))}
    </div>
  );
}
