// Cât se citește pagina din bază: locul titlului și al conținutului, fără text. Meniul rămâne pe loc.
export default function Skeleton({ fill = false }) {
  if (fill) {
    return (
      <main className="adm-main adm-main--fill" aria-busy="true">
        <span className="sr-only">Se încarcă…</span>
        <i className="adm-skel adm-skel--bar" />
        <i className="adm-skel adm-skel--fill" />
      </main>
    );
  }
  return (
    <main className="adm-main" aria-busy="true">
      <span className="sr-only">Se încarcă…</span>
      <i className="adm-skel adm-skel--title" />
      <i className="adm-skel adm-skel--bar" />
      <i className="adm-skel adm-skel--block" />
    </main>
  );
}
