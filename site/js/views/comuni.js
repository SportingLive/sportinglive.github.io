import { esc, oggiISO, formattaOra } from '../util.js';
import { statoAttesa } from '../giorni.js';
import { stemmaHTML } from '../stemma.js';
import { èPreferita, togglePreferito } from '../preferiti.js';
import { inArchivio } from '../archivio.js';

export const iconaStella = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.7 5.9 21.1l1.4-6.8L2.2 9.6l6.9-.8z"/></svg>';
export const stellaTesto = `<span class="stella-testo" role="img" aria-label="stellina">${iconaStella}</span>`;
export const iconaPallone = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 8l3.4 2.5-1.3 4h-4.2l-1.3-4zM12 8V3.5M15.4 10.5l4.1-1.4M14.1 14.5l2.6 3.6M9.9 14.5l-2.6 3.6M8.6 10.5L4.5 9.1"/></svg>';
// In archivio le stelline non si mostrano: i preferiti valgono solo per la stagione corrente.
export const stellaHTML = (id, nome, attiva = èPreferita(id)) => inArchivio() ? '' : `<button class="stella ${attiva ? 'attiva' : ''}" data-squadra="${id}" aria-label="Preferita: ${esc(nome)}" aria-pressed="${attiva}">${iconaStella}</button>`;
export function collegaStelle(root, onToggle) {
  root.querySelectorAll('.stella[data-squadra]').forEach(b => {
    b.onclick = (e) => {
      e.preventDefault(); e.stopPropagation();
      togglePreferito(b.dataset.squadra);
      const on = èPreferita(b.dataset.squadra);
      // tutte le stelline della stessa squadra nella pagina cambiano subito (piena = preferita)
      root.querySelectorAll(`.stella[data-squadra="${b.dataset.squadra}"]`).forEach(x => { x.classList.toggle('attiva', on); x.setAttribute('aria-pressed', String(on)); });
      onToggle();
    };
  });
}
export function squadraDa(indice, id) {
  const s = indice.squadre.find(x => x.id === id);
  return s ? { id: s.id, nome: s.nome, stemma: !!s.stemma } : { id, nome: '?', stemma: false };
}
// Intestazione di pagina: niente foto dietro (la foto vera sta nell'introduzione e in Info).
export const heroHTML = ({ classe = '', contenuto = '' }) => `<section class="intest ${classe}">${contenuto}</section>`;
// Numero che scorre fino al valore alla prima vista (vedi moto.js); il testo è già quello giusto senza JS.
export const contaHTML = (n) => (Number.isInteger(Number(n)) && String(n).trim() !== '' ? `<span data-conta="${Number(n)}">${Number(n)}</span>` : esc(n));
export const nomeSquadra = (indice, id) => (indice.squadre.find(s => s.id === id) || { nome: '?' }).nome;
export const card = (titolo, corpo, cls = '') => `<section class="card ${cls}">${titolo ? `<h3>${esc(titolo)}</h3>` : ''}${corpo}</section>`;
export const vuoto = (msg) => `<p class="vuoto">${esc(msg)}</p>`;
// Riga di tabella apribile: il link vero sta nel nome (tastiera, lettori di schermo); il resto della riga è solo un bersaglio più largo.
export function collegaRighe(root, selettore, vai) {
  root.querySelectorAll(selettore).forEach(tr => { tr.onclick = (e) => { if (!e.target.closest('a')) vai(tr); }; });
}
export const linkSquadra = (indice, id) => `<a href="#/squadra/${id}" class="sq">${esc(nomeSquadra(indice, id))}</a>`;

// Riga partita "da tabellone": a sinistra stato (orario, Finale, data), poi le due squadre una sotto l'altra con i gol accanto.
// Niente stelline qui: si scelgono in "Le mie squadre" e nella pagina della squadra; la preferita resta evidenziata.
export function rigaPartita(p, indice, { evidenzia = false, mostraData = false, senzaQuando = false } = {}) {
  const casaPref = èPreferita(p.casaId), ospPref = èPreferita(p.ospiteId);
  const g = p.giocata, gc = Number(p.golCasa), go = Number(p.golOspite);
  const oggi = oggiISO(), attesa = statoAttesa(p, oggi, formattaOra(new Date()));
  const data = mostraData && p.data ? `<small>${esc(p.data.slice(8, 10) + '/' + p.data.slice(5, 7))}</small>` : '';
  const ora = p.ora ? `<span class="ora">${esc(p.ora)}</span>` : '';
  const stato = data + (g ? `<span class="fin">${p.tavolino ? 'Tav.' : 'Finale'}</span>`
    : attesa === 'da-definire' ? '<span class="fin">Da definire</span>'
      : attesa === 'senza-risultato' ? '<span class="fin">Senza risultato</span>'
        : attesa === 'in-attesa' ? `${ora}<span class="fin">In attesa</span>` : ora || '<span class="fin">Ora da definire</span>');
  const detto = g ? ` ${gc}-${go}, ${p.tavolino ? 'a tavolino' : 'finale'}` : attesa === 'da-definire' ? ', data da definire'
    : attesa === 'senza-risultato' ? ', senza risultato' : `${p.ora ? `, ore ${p.ora}` : ''}${attesa === 'in-attesa' ? ', in attesa del risultato' : ''}`;
  const lato = (id, pref, gol, vince) => `<div class="riga ${pref ? 'pref' : ''} ${g && vince ? 'vince' : ''}">${stemmaHTML(squadraDa(indice, id), 24)}<span class="nome-sq">${esc(nomeSquadra(indice, id))}</span>${g ? `<b class="gol">${esc(gol)}</b>` : ''}</div>`;
  return `<div class="partita ${p.tavolino ? 'tavolino' : ''} ${g ? 'giocata' : ''} ${g && gc === go ? 'pari' : ''} ${evidenzia && g ? 'evid' : ''} ${senzaQuando ? 'senza-quando' : ''}">
    <a class="partita-link" href="#/partita/${p.id}" aria-label="Partita: ${esc(nomeSquadra(indice, p.casaId))} - ${esc(nomeSquadra(indice, p.ospiteId))}${esc(detto)}"></a>
    ${senzaQuando ? '' : `<div class="quando">${stato}</div>`}
    <div class="squadre">
      ${lato(p.casaId, casaPref, p.golCasa, gc > go)}
      ${lato(p.ospiteId, ospPref, p.golOspite, go > gc)}
    </div>
  </div>`;
}
