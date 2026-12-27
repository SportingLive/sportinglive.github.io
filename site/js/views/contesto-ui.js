import { esc } from '../util.js';
import { TUTTI, gironeEffettivo, leggiGirone, impostaGirone, etichettaGirone, categorie, leggiCategoria, gironi, vociGironi } from '../contesto.js';
import { apriFoglio as entraFoglio, chiudiFoglio } from '../moto.js';

export const FRECCIA = '<svg class="freccina" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';

// Titolo di pagina che è anche il selettore del girone (Classifiche, Giocatori): "Serie A ⌄" e sotto la categoria.
export function titoloContesto(indice, slug, sotto = '') {
  const g = gironi(indice).find(x => x.slug === slug);
  const nome = g ? g.nome : etichettaGirone(indice, slug);
  return `<h1 class="titolo-contesto"><button data-contesto aria-haspopup="dialog" aria-label="Cambia girone: ${esc(etichettaGirone(indice, slug))}">${esc(nome)}${FRECCIA}</button></h1>
    <p class="sotto">${esc([g?.campionato.nome, sotto].filter(Boolean).join(' · '))}</p>`;
}

// Filtro della home: tutti i gironi in una riga, a un tocco.
export function filtroGironi(indice) {
  const voci = vociGironi(indice);
  if (voci.length < 2) return '';
  const scelto = leggiGirone(indice);
  return `<div class="categorie" role="group" aria-label="Girone" data-indicatore="gironi">${[{ slug: TUTTI, nome: 'Tutti' }, ...voci].map(v => `<button data-filtro="${esc(v.slug)}" class="${scelto === v.slug ? 'attivo' : ''}" aria-pressed="${scelto === v.slug}">${esc(v.nome)}</button>`).join('')}</div>`;
}
export function collegaFiltro(root, indice, onCambio) {
  const riga = root.querySelector('.categorie'), att = riga?.querySelector('.attivo');
  if (att) riga.scrollLeft = att.offsetLeft - (riga.clientWidth - att.offsetWidth) / 2;
  root.querySelectorAll('[data-filtro]').forEach(b => { b.onclick = () => { if (b.classList.contains('attivo')) return; impostaGirone(b.dataset.filtro, indice); onCambio(); }; });
}

export function barraContesto(indice, { tutti = false, mostrato } = {}) {
  const scelto = mostrato ?? leggiGirone(indice);
  const slug = scelto === TUTTI && !tutti ? (gironeEffettivo(indice) ?? TUTTI) : scelto;
  const cat = scelto === TUTTI && slug === TUTTI ? categorie(indice).find(c => c.id === leggiCategoria(indice)) : null;
  const etichetta = cat ? `${cat.nome} · tutti i gironi` : etichettaGirone(indice, slug);
  return `<button class="chip-contesto" data-contesto aria-haspopup="dialog">${esc(etichetta)}<span class="freccina" aria-hidden="true">▾</span></button>`;
}

export function collegaContesto(root, indice, { tutti = false, mostrato, onCambio }) {
  const btn = root.querySelector('[data-contesto]');
  if (!btn) return;
  btn.onclick = () => apriFoglio(indice, { tutti, mostrato, onCambio, ritorno: btn });
}

function apriFoglio(indice, { tutti, mostrato, onCambio, ritorno }) {
  const scelto = mostrato ?? leggiGirone(indice);
  const { velo, chiudi } = foglio('Scegli il girone', `
    ${tutti ? `<div class="chips"><button class="chip ${scelto === TUTTI ? 'attivo' : ''}" aria-pressed="${scelto === TUTTI}" data-girone="${TUTTI}">Tutti i gironi</button></div>` : ''}
    ${indice.campionati.map(c => `<h3>${esc(c.nome)}</h3><div class="chips">${c.gironi.map(g => `<button class="chip ${scelto === g.slug ? 'attivo' : ''}" aria-pressed="${scelto === g.slug}" data-girone="${esc(g.slug)}">${esc(g.nome)}</button>`).join('')}</div>`).join('')}`, ritorno);
  velo.querySelectorAll('[data-girone]').forEach(b => { b.onclick = () => { impostaGirone(b.dataset.girone, indice); chiudi(); onCambio?.(b.dataset.girone); }; });
}

// Foglio dal basso: titolo, "Chiudi", fuoco trattenuto dentro; si chiude anche con Esc, toccando fuori o cambiando pagina.
export function foglio(titolo, corpo, ritorno) {
  const velo = document.createElement('div');
  velo.className = 'foglio-velo';
  velo.innerHTML = `<div class="foglio" role="dialog" aria-modal="true" aria-label="${esc(titolo)}">
    <div class="foglio-testa"><h2>${esc(titolo)}</h2><button class="foglio-chiudi" data-chiudi>Chiudi</button></div>${corpo}</div>`;
  let chiuso = false;
  const chiudi = () => { if (chiuso) return; chiuso = true; chiudiFoglio(velo, () => velo.remove()); document.body.classList.remove('foglio-aperto'); document.removeEventListener('keydown', suTasto); window.removeEventListener('hashchange', chiudi); if (ritorno && ritorno.isConnected) ritorno.focus({ preventScroll: true }); };
  const suTasto = (e) => {
    if (e.key === 'Escape') { chiudi(); return; }
    if (e.key !== 'Tab') return;
    const el = [...velo.querySelectorAll('button:not([disabled]), a[href]')];
    if (!el.length) return;
    const primo = el[0], ultimo = el[el.length - 1], at = document.activeElement;
    if (!velo.contains(at)) { e.preventDefault(); primo.focus(); }
    else if (e.shiftKey && at === primo) { e.preventDefault(); ultimo.focus(); }
    else if (!e.shiftKey && at === ultimo) { e.preventDefault(); primo.focus(); }
  };
  velo.onclick = (e) => { if (e.target === velo || e.target.closest('[data-chiudi]')) chiudi(); };
  document.addEventListener('keydown', suTasto);
  window.addEventListener('hashchange', chiudi);
  document.body.appendChild(velo);
  document.body.classList.add('foglio-aperto');
  entraFoglio(velo);
  velo.querySelector('.attivo, .chip, [data-chiudi]')?.focus({ preventScroll: true });
  return { velo, chiudi };
}
