// O cerere din browser către server. Întoarce ce a răspuns sau { error }, niciodată nu aruncă: dacă pică internetul,
// butonul nu rămâne blocat pe „Se salvează…”, iar ce ai scris rămâne pe ecran.
export async function api(url, method, body) {
  try {
    const res = await fetch(url, { method, ...(body !== undefined && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }) });
    const j = await res.json().catch(() => ({}));
    return res.ok ? j : { error: j.error || 'Nu s-a putut salva. Încearcă din nou.', field: j.field };
  } catch {
    return { error: 'Nu merge internetul. Ce ai scris rămâne aici: încearcă din nou.' };
  }
}
