export const DA_DEFINIRE = 'da-definire';

export function giorniConPartite(partite) {
  return [...new Set(partite.map(p => p.data).filter(Boolean))].sort();
}

export function giornoIniziale(giorni, oggi) {
  if (!giorni.length) return null;
  if (giorni.includes(oggi)) return oggi;
  return giorni.find(g => g > oggi) || giorni[giorni.length - 1];
}

const GIORNO_MS = 86400000;
const distanza = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / GIORNO_MS);

// Sosta: oggi non si gioca e tra l'ultimo giorno con risultati e il prossimo in calendario passa più di una settimana.
export function sosta(partite, oggi) {
  const giorni = giorniConPartite(partite);
  if (giorni.includes(oggi)) return null;
  const prossimo = giorni.find(g => g > oggi);
  const ultimo = giorniConPartite(partite.filter(p => p.giocata && p.data < oggi)).pop();
  return prossimo && ultimo && distanza(ultimo, prossimo) > 7 ? { ultimo, prossimo } : null;
}

// Giorno su cui si apre la home: nella sosta gli ultimi risultati, fino a tre giorni prima della ripresa.
export function giornoApertura(partite, oggi) {
  const s = sosta(partite, oggi);
  return s && distanza(oggi, s.prossimo) > 3 ? s.ultimo : giornoIniziale(giorniConPartite(partite), oggi);
}

// Giorni della fila: quelli con partite, più oggi se cade dentro la stagione.
export function giorniFila(partite, oggi) {
  const giorni = giorniConPartite(partite);
  return giorni.length && oggi > giorni[0] && oggi < giorni[giorni.length - 1] ? [...new Set([...giorni, oggi])].sort() : giorni;
}

export function partiteDelGiorno(partite, giorno) {
  const sel = giorno === DA_DEFINIRE ? partite.filter(p => !p.data) : partite.filter(p => p.data === giorno);
  return sel.sort((a, b) => (a.ora || '').localeCompare(b.ora || '') || a.id - b.id);
}

export function raggruppaPerGirone(partite, indice) {
  const out = [];
  for (const c of indice.campionati) for (const g of c.gironi) {
    const mie = partite.filter(p => p.girone === g.slug);
    if (mie.length) out.push({ campionato: c.nome, girone: { slug: g.slug, nome: g.nome }, partite: mie });
  }
  return out;
}

export function partitePreferite(partite, preferiti, oggi) {
  const out = [];
  for (const id of preferiti) {
    const mie = partite.filter(p => p.casaId === id || p.ospiteId === id);
    if (!mie.length) continue;
    const giocate = mie.filter(p => p.giocata).sort((a, b) => (a.data || '').localeCompare(b.data || '') || a.giornata - b.giornata);
    const future = mie.filter(p => !p.giocata);
    const prossima = future.filter(p => p.data && p.data >= oggi).sort((a, b) => a.data.localeCompare(b.data))[0] || future.find(p => !p.data) || null;
    out.push({ squadraId: id, ultima: giocate[giocate.length - 1] || null, prossima });
  }
  return out;
}
