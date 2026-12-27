import { esc, daISO, formattaData, formattaDataLunga, meseLungo } from '../util.js';
import { DA_DEFINIRE, giorniFila, giornoApertura, sosta, partiteDelGiorno, raggruppaPerGirone, partitePreferite, senzaRiposi, giornoDopoFiltro, ultimiPerGirone, perGiornata, mesiConPartite } from '../giorni.js';
import { leggiPreferiti } from '../preferiti.js';
import { stemmaHTML } from '../stemma.js';
import { TUTTI, leggiGirone, gironi, gironiVisibili, soloGirone } from '../contesto.js';
import { capolista, capocannoniere, ultimaGiornata, gironiDaIniziare } from '../evidenza.js';
import { rigaPartita, nomeSquadra, squadraDa, card, vuoto, contaHTML } from './comuni.js';
import { entrata } from '../moto.js';
import { inArchivio } from '../archivio.js';
import { FRECCIA, filtroGironi, collegaFiltro, foglio } from './contesto-ui.js';

const CALENDARIO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16v14H4zM4 10.5h16M8 3.5v4M16 3.5v4"/></svg>';
const GG = ['Dom', 'Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab'];
const MM = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];

// Fila di giorni da scorrere col dito: il giorno scelto è centrato, "Oggi" ha il suo nome.
// Da tastiera è una sosta sola (il giorno scelto): dentro ci si muove con le frecce, vedi collegaFila.
function selettoreGiorno(giorni, giorno, oggi, haDaDefinire) {
  const voce = (g) => {
    const attivo = g === giorno, tab = attivo ? '' : ' tabindex="-1"';
    if (g === DA_DEFINIRE) return `<a class="giorno-voce${attivo ? ' attivo' : ''}" href="#/partite/${DA_DEFINIRE}"${tab}${attivo ? ' aria-current="date"' : ''}><span>Senza</span><b>?</b><small>data</small></a>`;
    const d = daISO(g);
    const sopra = g === oggi ? 'Oggi' : GG[d.getDay()];
    return `<a class="giorno-voce${attivo ? ' attivo' : ''}${g === oggi ? ' oggi' : ''}" href="#/partite/${g}"${tab}${attivo ? ' aria-current="date"' : ''} aria-label="${g === oggi ? 'Oggi, ' : ''}${esc(formattaDataLunga(g))}"><span>${sopra}</span><b>${d.getDate()}</b><small>${MM[d.getMonth()]}</small></a>`;
  };
  return `<div class="fila-giorni"><button class="apri-mesi" data-mesi aria-haspopup="dialog" aria-label="Scegli mese e giorno dal calendario">${CALENDARIO}<small>Mesi</small></button><nav class="giorni" aria-label="Scegli il giorno" data-indicatore="giorni">${giorni.map(voce).join('')}${haDaDefinire ? voce(DA_DEFINIRE) : ''}</nav></div>`;
}

// Il calendario intero nel foglio: i giorni con partite si toccano, sotto il numero c'è quante se ne giocano.
function calendarioMesi(partite, giorno, oggi, prefissa) {
  const cella = ({ giorno: g, partite: n }) => {
    const cl = `${g === giorno ? ' attivo' : ''}${g === oggi ? ' oggi' : ''}`;
    if (!n && !(g === oggi && fila.includes(oggi))) return `<span class="cal-g${cl}">${Number(g.slice(8))}</span>`;
    return `<a class="cal-g gioca${cl}" href="${prefissa(`#/partite/${g}`)}"${g === giorno ? ' aria-current="date"' : ''} aria-label="${g === oggi ? 'Oggi, ' : ''}${esc(formattaDataLunga(g))}, ${n === 1 ? '1 partita' : `${n} partite`}"><b>${Number(g.slice(8))}</b><small>${g === oggi && !n ? 'oggi' : n}</small></a>`;
  };
  const fila = giorniFila(partite, oggi);
  return `${mesiConPartite(partite).map(m => `<section data-mese="${m.mese}"><h3>${esc(meseLungo(m.mese))}</h3><div class="cal-griglia">${'LMMGVSD'.split('').map(x => `<span class="cal-s" aria-hidden="true">${x}</span>`).join('')}${'<span></span>'.repeat(m.vuoti)}${m.giorni.map(cella).join('')}</div></section>`).join('')}`;
}

const ESITO = { 1: 'Vinta', 0: 'Pari', '-1': 'Persa' };
// Una riga per squadra: com'è andata l'ultima e quando gioca la prossima. Oltre due squadre le altre stanno chiuse.
function rigaPreferita(x, indice) {
  const contro = (p) => esc(nomeSquadra(indice, p.casaId === x.squadraId ? p.ospiteId : p.casaId));
  const { ultima: u, prossima: n } = x;
  const inCasa = u && u.casaId === x.squadraId;
  const esito = u ? `${ESITO[Math.sign(inCasa ? u.golCasa - u.golOspite : u.golOspite - u.golCasa)]} ${inCasa ? `${esc(u.golCasa)}-${esc(u.golOspite)}` : `${esc(u.golOspite)}-${esc(u.golCasa)}`}` : '';
  const poi = n ? `${n.data ? `Prossima ${esc(formattaData(n.data))}${n.ora ? `, ${esc(n.ora)}` : ''}` : 'Prossima da definire,'} con ${contro(n)}` : u ? `Ultima con ${contro(u)}` : '';
  return `<a class="mia" href="#/squadra/${Number(x.squadraId)}">${stemmaHTML(squadraDa(indice, x.squadraId), 24)}<b>${esc(nomeSquadra(indice, x.squadraId))}</b>${esito ? `<span class="mia-esito">${esito}</span>` : ''}<small>${poi}</small></a>`;
}
const K_INVITO = 'sl.invito';
let invitoChiuso = false;
const invitoVisto = () => { try { return invitoChiuso || globalThis.localStorage?.getItem(K_INVITO) === 'no'; } catch { return invitoChiuso; } };
const chiudiInvito = () => { invitoChiuso = true; try { globalThis.localStorage?.setItem(K_INVITO, 'no'); } catch { /* solo in memoria */ } };
const invitoPreferite = () => (inArchivio() || leggiPreferiti().length || invitoVisto() ? '' : '<div class="suggerimento"><span>Segui le tue squadre: le loro partite compaiono in cima a questa pagina.</span><div><a class="link-tap" href="#/preferite">Scegli le squadre</a><button class="link-tap" data-chiudi-invito>Non ora</button></div></div>');
function bloccoPreferite(indice, partite, oggi) {
  const righe = partitePreferite(partite, leggiPreferiti(), oggi).map(x => rigaPreferita(x, indice));
  if (!righe.length) return '';
  const altre = righe.slice(2);
  return `<section class="card piena mie"><div class="mie-testa"><h2>Le mie squadre</h2><a href="#/preferite" class="link-tap">Modifica</a></div>${righe.slice(0, 2).join('')}
    ${altre.length ? `<details class="piega"><summary>${altre.length === 1 ? "Un'altra squadra" : `Altre ${altre.length} squadre`}${FRECCIA}</summary>${altre.join('')}</details>` : ''}</section>`;
}

const cardGirone = (g, corpo, quando = '', h = 'h2') => `<section class="card piena girone-giorno">
      <${h} class="titolo-girone"><a class="intest-girone" href="#/classifiche/${esc(g.girone.slug)}"><span>${esc(g.campionato)} <b>${esc(g.girone.nome)}</b>${quando ? `<small>${esc(quando)}</small>` : ''}</span><span class="freccia-piccola">Classifica</span></a></${h}>
      ${corpo}
    </section>`;

// "Senza data": per ogni girone le giornate, chiuse; la data mancante si dice una volta sola.
function senzaData(gruppi, indice) {
  return `<p class="avviso">Il calendario ufficiale non ha ancora la data di queste partite.</p>` + gruppi.map(g => cardGirone(g, perGiornata(g.partite).map(x => `<details class="piega">
      <summary><span>${x.giornata === null ? 'Senza giornata' : `${Number(x.giornata)}ª giornata`} <small>${x.partite.length === 1 ? '1 partita' : `${x.partite.length} partite`}</small></span>${FRECCIA}</summary>
      ${x.partite.map(p => rigaPartita(p, indice, { senzaQuando: true })).join('')}</details>`).join(''))).join('');
}

// Il filtro ha cambiato giorno: si dice quale era stato chiesto (e si ricorda, per tornarci al filtro successivo).
let spostato = null;
const avvisoSpostato = () => (spostato ? `<p class="avviso">Nessuna partita ${esc(formattaDataLunga(spostato.voluto))}. Ecco il giorno più vicino, ${esc(formattaDataLunga(spostato.mostrato))}.</p>` : '');

// Nella sosta: quando si riprende e, da lì, il ritorno agli ultimi risultati.
function avvisoSosta(s, giorno, oggi) {
  if (!s || ![s.ultimo, s.prossimo, oggi].includes(giorno)) return '';
  const voce = (testo, g) => `<span>${testo} <a class="link-tap" href="#/partite/${g}">${esc(formattaDataLunga(g))}</a></span>`;
  return `<div class="sosta">${giorno !== s.ultimo ? voce('Ultimi risultati:', s.ultimo) : ''}${giorno !== s.prossimo ? voce('Si riprende', s.prossimo) : ''}</div>`;
}

const tessera = (titolo, chi, numero, href) => `<a class="tessera" href="${href}"><small>${esc(titolo)}</small><div class="chi">${chi}</div><div class="numero">${numero}</div></a>`;
let ultimoGiorno = null;

// Card "inizia ..." per i gironi visibili che non hanno ancora partite giocate (sparisce da sola alla prima partita giocata).
function bloccoInizio(indice, visibili) {
  if (inArchivio()) return '';
  return gironiDaIniziare(indice, visibili).map(x => card(`${x.girone.nome} · ${x.campionato}`, `
    <p class="inizio-testo"><b>${x.data ? `Si parte ${esc(formattaDataLunga(x.data))}` : 'Calendario in arrivo'}</b></p>
    ${x.partite.map(p => rigaPartita(p, indice)).join('')}
    <a class="inizio-link" href="#/classifiche/${esc(x.girone.slug)}">Vai alla classifica ›</a>`, 'inizio')).join('');
}

async function inEvidenza(indice, scelto, carica, visibili) {
  try {
    if (scelto !== TUTTI) {
      const g = await carica(`girone/${scelto}.json`);
      const cl = capolista(g), cc = capocannoniere(g), ug = ultimaGiornata(g);
      const t = [];
      if (cl) t.push(tessera('Capolista', `${stemmaHTML(squadraDa(indice, cl.squadraId), 28)}<span>${esc(cl.nome)}</span>`, `${contaHTML(cl.pt)}<small>punti</small>`, `#/classifiche/${esc(scelto)}`));
      if (cc && cc.slug) t.push(tessera('Capocannoniere', `${stemmaHTML(squadraDa(indice, cc.squadraId), 28)}<span>${esc(cc.nome)}</span>`, `${contaHTML(cc.gol)}<small>gol</small>`, `#/giocatore/${esc(cc.slug)}`));
      if (ug) t.push(tessera('Ultima giornata', `<span>${ug.partite.length} partite giocate</span>`, `${contaHTML(ug.giornata)}ª<small>giornata</small>`, `#/classifiche/${esc(scelto)}`));
      return t.length ? `<div class="evidenza">${t.join('')}</div>` : '';
    }
    const esiti = await Promise.allSettled(gironi(indice).filter(x => visibili.includes(x.slug)).map(async x => ({ x, g: await carica(`girone/${x.slug}.json`) })));
    const tutti = esiti.filter(e => e.status === 'fulfilled').map(e => e.value);
    const righe = tutti.map(({ x, g }) => ({ x, cl: capolista(g) })).filter(o => o.cl)
      .map(({ x, cl }) => `<a class="in-testa" href="#/classifiche/${esc(x.slug)}"><small>${esc(x.nome)}</small>${stemmaHTML(squadraDa(indice, cl.squadraId), 24)}<b>${esc(cl.nome)}</b><span>${Number(cl.pt)} punti</span></a>`);
    return righe.length ? `<section class="card piena"><h2 class="testa-elenco">In testa alla classifica</h2>${righe.join('')}</section>` : '';
  } catch { return ''; }
}

export async function render({ indice, rotta, oggi, carica }) {
  soloGirone(indice);
  const scelto = leggiGirone(indice);
  const visibili = gironiVisibili(indice);
  const partite = senzaRiposi(indice).filter(p => visibili.includes(p.girone));
  const giorni = giorniFila(partite, oggi);
  const haDaDefinire = partite.some(p => !p.data);
  const param = rotta.params[0];
  const giorno = (param && (giorni.includes(param) || param === DA_DEFINIRE) ? param : null) || giornoApertura(partite, oggi) || (haDaDefinire ? DA_DEFINIRE : null);
  if (spostato?.mostrato !== giorno) spostato = null;
  const titolo = !giorno ? 'Nessuna partita in calendario' : giorno === DA_DEFINIRE ? 'Partite da definire' : giorno === oggi ? `Oggi, ${formattaDataLunga(giorno)}` : formattaDataLunga(giorno);
  // Una fascia sola, che resta in alto scorrendo: categoria e girone su una riga, poi i giorni.
  const testa = `<section class="banda" data-fermo>
    ${giorno ? '<button class="vai-partite" data-vai-partite>Vai alle partite</button>' : ''}
    ${filtroGironi(indice)}
    ${giorno ? selettoreGiorno(giorni, giorno, oggi, haDaDefinire) : ''}
    <h1 class="sr">${esc(titolo.charAt(0).toUpperCase() + titolo.slice(1))}</h1>
  </section>`;
  if (!giorno) return `${testa}<div class="corpo-giorno"><p class="vuoto">${esc(titolo)}</p>${bloccoInizio(indice, visibili)}</div>`;
  const gruppi = raggruppaPerGirone(partiteDelGiorno(partite, giorno), indice);
  const pausa = sosta(partite, oggi);
  const altri = pausa && giorno === pausa.ultimo ? ultimiPerGirone(partite, indice, giorno, oggi) : [];
  return `${testa}<div class="corpo-giorno" tabindex="-1" data-giorno="${esc(giorno)}">
    ${avvisoSpostato()}
    ${avvisoSosta(pausa, giorno, oggi)}
    ${giorno === giornoApertura(partite, oggi) ? bloccoPreferite(indice, partite, oggi) : ''}
    ${!gruppi.length ? vuoto('Nessuna partita in questo giorno.') : giorno === DA_DEFINIRE ? senzaData(gruppi, indice)
    : gruppi.map(g => cardGirone(g, g.partite.map(p => rigaPartita(p, indice, { evidenzia: giorno === oggi })).join(''))).join('')}
    ${altri.length ? `<h2 class="altri-gironi">Ultimi risultati degli altri gironi</h2>${altri.map(g => cardGirone(g, g.partite.map(p => rigaPartita(p, indice)).join(''), formattaDataLunga(g.data), 'h3')).join('')}` : ''}
    ${invitoPreferite()}
    ${await inEvidenza(indice, scelto, carica, visibili)}
    ${bloccoInizio(indice, visibili)}</div>`;
}

// La home anima da sola il suo contenuto: cambiando giorno le partite arrivano dal lato giusto, la fascia resta ferma.
export const entrataPropria = true;

// Fila dei giorni da tastiera: frecce, Inizio e Fine spostano il fuoco, Invio apre il giorno e il fuoco resta nella fila.
let tornaA = null;   // selettore del comando da cui si è partiti: ridisegnata la pagina il fuoco torna lì
function collegaFila(fila) {
  const voci = [...fila.querySelectorAll('.giorno-voce')];
  fila.onkeydown = (e) => {
    const i = voci.indexOf(document.activeElement);
    const j = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: voci.length - 1 }[e.key];
    if (i < 0 || j === undefined || e.metaKey || e.ctrlKey || e.altKey) return;
    e.preventDefault();
    const v = voci[Math.max(0, Math.min(voci.length - 1, j))];
    voci.forEach(x => { x.tabIndex = x === v ? 0 : -1; });
    v.focus({ preventScroll: true });
    centra(fila, v);
  };
  fila.onclick = (e) => { if (e.target.closest('.giorno-voce:not(.attivo)')) tornaA = '.giorno-voce.attivo'; };
}
const centra = (fila, v) => { fila.scrollLeft = v.offsetLeft - (fila.clientWidth - v.offsetWidth) / 2; };

export function dopo(ctx, root) {
  const fila = root.querySelector('.giorni'), att = fila?.querySelector('.attivo');
  if (fila) collegaFila(fila);
  if (fila && att) centra(fila, att);
  if (tornaA) {
    root.querySelector(tornaA)?.focus({ preventScroll: true });
    const n = root.querySelectorAll('.partita-link').length;
    const chi = document.getElementById('annuncio');
    if (chi) chi.textContent = `${root.querySelector('h1').textContent}: ${n === 1 ? '1 partita' : `${n} partite`}`;
  }
  tornaA = null;
  const corpo = root.querySelector('.corpo-giorno'), giorno = corpo?.dataset.giorno || null;
  const da = ultimoGiorno && giorno && ultimoGiorno !== giorno ? (giorno > ultimoGiorno ? 1 : -1) : 0;
  ultimoGiorno = giorno;
  entrata(corpo, { da });
  const vai = root.querySelector('[data-vai-partite]');
  if (vai) vai.onclick = () => { corpo.focus({ preventScroll: true }); window.scrollTo(0, 0); };
  // Il giorno scelto a mano resta anche cambiando filtro; senza scelta vale il giorno d'apertura del nuovo filtro.
  const cambio = () => {
    const attuale = ctx.rotta.params.length ? giorno : null;
    const voluto = spostato?.voluto || attuale;
    const visibili = gironiVisibili(ctx.indice);
    const g = giornoDopoFiltro(senzaRiposi(ctx.indice).filter(p => visibili.includes(p.girone)), voluto, ctx.oggi);
    tornaA = '.categorie .attivo';
    spostato = g && g !== voluto ? { voluto, mostrato: g } : null;
    if (g === (ctx.rotta.params[0] ?? null)) ctx.nuovoPasso(); else ctx.naviga(g ? `#/partite/${g}` : '#/partite');
  };
  collegaFiltro(root, ctx.indice, cambio);
  const mesi = root.querySelector('[data-mesi]');
  if (mesi) mesi.onclick = () => {
    const visibili = gironiVisibili(ctx.indice);
    const { velo, chiudi } = foglio('Partite per giorno', calendarioMesi(senzaRiposi(ctx.indice).filter(p => visibili.includes(p.girone)), giorno, ctx.oggi, ctx.prefissa), mesi);
    velo.querySelectorAll('a').forEach(a => a.addEventListener('click', () => { tornaA = '.giorno-voce.attivo'; chiudi(); }));
    const m = velo.querySelector(`[data-mese="${(/^\d/.test(giorno) ? giorno : ctx.oggi).slice(0, 7)}"]`);
    if (m) velo.firstElementChild.scrollTop = m.offsetTop - 72;
  };
  const no = root.querySelector('[data-chiudi-invito]');
  if (no) no.onclick = () => { chiudiInvito(); no.closest('.suggerimento').remove(); };
}
