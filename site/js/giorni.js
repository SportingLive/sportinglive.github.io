import { separaRiposo } from './calendario.js';
import { squadraReale } from './evidenza.js';

export const DA_DEFINIRE = 'da-definire';

// Le righe contro la squadra fittizia RIPOSO non sono partite: fuori da giorni, elenchi e preferite.
export const senzaRiposi = (indice) => separaRiposo(indice.partite, (indice.squadre || []).filter(s => !squadraReale(s)).map(s => s.id)).partite;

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

// Cambiando filtro il giorno scelto resta; se lì non si gioca vale il più vicino con partite (a pari distanza, quello prima).
export function giornoDopoFiltro(partite, voluto, oggi) {
  if (voluto === DA_DEFINIRE) return partite.some(p => !p.data) ? DA_DEFINIRE : null;
  if (!voluto || giorniFila(partite, oggi).includes(voluto)) return voluto || null;
  return giorniConPartite(partite).reduce((m, g) => (m === null || Math.abs(distanza(voluto, g)) < Math.abs(distanza(voluto, m)) ? g : m), null);
}

// Ultima sera con risultati di ogni girone, saltando chi ha già giocato in `giorno` (nell'ordine dell'indice).
export function ultimiPerGirone(partite, indice, giorno, oggi) {
  return raggruppaPerGirone(partite.filter(p => p.giocata && p.data && p.data <= oggi), indice).map(g => {
    const data = giorniConPartite(g.partite).pop();
    return { ...g, data, partite: partiteDelGiorno(g.partite, data) };
  }).filter(g => g.data !== giorno);
}

// Partite per giornata, in ordine; quelle senza giornata in fondo.
export function perGiornata(partite) {
  const nn = [...new Set(partite.map(p => p.giornata ?? null))].sort((a, b) => (a ?? Infinity) - (b ?? Infinity));
  return nn.map(n => ({ giornata: n, partite: partite.filter(p => (p.giornata ?? null) === n) }));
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

// Una partita non giocata: ancora da giocare, in attesa del risultato (oggi, orario passato) o passata senza risultato.
export function statoAttesa(p, oggi, adesso) {
  if (p.giocata) return null;
  if (!p.data) return 'da-definire';
  if (p.data < oggi) return 'senza-risultato';
  return p.data === oggi && p.ora && p.ora <= adesso ? 'in-attesa' : 'futura';
}

// Calendario del foglio: per ogni mese con partite i giorni, con quante se ne giocano; `vuoti` = caselle prima dell'1 (lunedì = 0).
export function mesiConPartite(partite) {
  const conta = new Map();
  for (const p of partite) if (p.data) conta.set(p.data, (conta.get(p.data) || 0) + 1);
  const mesi = [...new Set([...conta.keys()].map(g => g.slice(0, 7)))].sort();
  return mesi.map(m => {
    const [a, n] = m.split('-').map(Number);
    const quanti = new Date(Date.UTC(a, n, 0)).getUTCDate();
    return { mese: m, vuoti: (new Date(Date.UTC(a, n - 1, 1)).getUTCDay() + 6) % 7,
      giorni: Array.from({ length: quanti }, (_, i) => { const g = `${m}-${String(i + 1).padStart(2, '0')}`; return { giorno: g, partite: conta.get(g) || 0 }; }) };
  });
}
