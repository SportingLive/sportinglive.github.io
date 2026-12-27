import { esc, formaHTML, segnoDR, formattaDataLunga } from '../util.js';
import { èPreferita } from '../preferiti.js';
import { stemmaHTML } from '../stemma.js';
import { gironi, impostaGirone, risolviGirone } from '../contesto.js';
import { inizioGirone, squadraReale } from '../evidenza.js';
import { inArchivio } from '../archivio.js';
import { condividiHTML, collegaCondividi, datiCondivisione } from './condividi.js';
import { vuoto, heroHTML, squadraDa, card, collegaRighe } from './comuni.js';
import { graficoCorsaSVG, legendaHTML, collegaLegenda, serieTitolo, serieMarcatori } from '../grafici/corsa.js';
import { leggiPreferiti } from '../preferiti.js';
import { calendarioHTML, collegaCalendario } from './calendario.js';
import { titoloContesto, collegaContesto } from './contesto-ui.js';

let dati = null;

function classeZona(zone, pos, totale) {
  if (!zone) return '';
  if (zone.promozione && pos <= zone.promozione) return 'zona-su';
  if (zone.retrocessione && pos > totale - zone.retrocessione) return 'zona-giu';
  return '';
}

const SCHEDE = [['classifica', 'Classifica'], ['calendario', 'Calendario'], ['statistiche', 'Statistiche']];
const schedaDa = (p) => (SCHEDE.some(([k]) => k === p) ? p : 'classifica');
export const schedeHTML = (slug, scheda) => `<nav class="tabs" aria-label="Sezioni del girone" data-indicatore="schede-girone">${SCHEDE.map(([k, l]) =>
  `<a href="#/classifiche/${esc(slug)}${k === 'classifica' ? '' : `/${k}`}" class="${k === scheda ? 'attivo' : ''}"${k === scheda ? ' aria-current="page"' : ''}>${l}</a>`).join('')}</nav>`;

function tabellaHTML(g, indice) {
  const forma = new Map(g.squadre.map(s => [s.id, s.forma]));
  const righe = g.classifica.totale || [];
  const inizio = inizioGirone(g.partite);
  // Chi è in testa: la prima squadra vera, solo se ha giocato. Ha il punto lime del logo, nient'altro.
  const capo = righe.find(r => squadraReale(r) && r.g > 0);
  return `${inizio.iniziato ? '' : `<p class="avviso-inizio">Il campionato inizia ${inizio.data ? esc(formattaDataLunga(inizio.data)) : 'a breve'}: la classifica si aggiorna dopo la prima giornata.</p>`}
    ${righe.length ? `<section class="card piena"><div class="scroll-x" tabindex="0" role="region" aria-label="Classifica"><table class="tab classifica">
      <thead><tr><th>#</th><th class="sx">Squadra</th><th>PT</th><th>G</th><th>DR</th><th>Forma</th><th>V</th><th>N</th><th>P</th><th>GF</th><th>GS</th></tr></thead>
      <tbody>${righe.map(r => `<tr class="cliccabile ${èPreferita(r.squadraId) ? 'evid' : ''} ${r === capo ? 'capo' : ''} ${classeZona(g.zone, r.pos, righe.length)}" data-squadra="${Number(r.squadraId)}"><td class="pos">${r.pos}${classeZona(g.zone, r.pos, righe.length) === 'zona-su' ? '<span class="sr"> zona promozione</span>' : classeZona(g.zone, r.pos, righe.length) === 'zona-giu' ? '<span class="sr"> zona retrocessione</span>' : ''}</td><td class="sx nome"><a href="#/squadra/${Number(r.squadraId)}">${stemmaHTML(squadraDa(indice, r.squadraId), 24)}<span>${esc(r.nome)}</span></a></td><td><b>${r.pt}</b></td><td>${r.g}</td><td>${segnoDR(r.dr)}</td><td>${formaHTML(forma.get(r.squadraId))}</td><td>${r.v}</td><td>${r.n}</td><td>${r.p}</td><td>${r.gf}</td><td>${r.gs}</td></tr>`).join('')}</tbody>
    </table></div></section>
    <p class="muto centro nota-scorri">Scorri la tabella di lato per vittorie, pareggi, sconfitte e gol</p>
    ${g.zone ? '<p class="muto centro">▲ verde: zona promozione · ▼ rosso: zona retrocessione</p>' : ''}` : vuoto('Classifica non disponibile.')}`;
}

async function statisticheHTML(g) {
  const t = serieTitolo(g, inArchivio() ? [] : leggiPreferiti());
  const svgT = graficoCorsaSVG(t.xs, t.serie, { titolo: 'Corsa al titolo: punti giornata per giornata' });
  const m = serieMarcatori(g);
  const svgM = graficoCorsaSVG(m.xs, m.serie, { titolo: 'Corsa marcatori: gol giornata per giornata' });
  if (!svgT && !svgM) return vuoto('I grafici compaiono dopo la seconda giornata giocata.');
  return `${svgT ? card('Corsa al titolo', `<div class="corsa">${svgT}${legendaHTML(t.serie)}</div><p class="muto grafico-nota">Punti dopo ogni giornata · tocca un nome per evidenziarlo</p>`) : ''}
    ${svgM ? card('Corsa marcatori', `<div class="corsa">${svgM}${legendaHTML(m.serie)}</div><p class="muto grafico-nota">Gol segnati, giornata per giornata</p>`) : ''}`;
}

export async function render({ indice, rotta, carica, oggi }) {
  const lista = gironi(indice);
  if (!lista.length) return vuoto('Nessun campionato in corso.');
  const { mostrato: slug, salva } = risolviGirone(indice, rotta.params[0]);
  if (salva) impostaGirone(slug, indice);
  const scheda = schedaDa(rotta.params[1]);
  const g = await carica(`girone/${slug}.json`);
  dati = datiCondivisione('classifica', { nome: g.nome }, indice.sito, location.href, inArchivio());
  const parziali = g.stale && Object.keys(g.stale).length ? ' <span class="badge">dati parziali</span>' : '';
  const corpo = scheda === 'calendario' ? calendarioHTML(g, indice, rotta.params[2], oggi)
    : scheda === 'statistiche' ? await statisticheHTML(g, indice) : tabellaHTML(g, indice);
  return `${heroHTML({ contenuto: `<div class="intest-riga"><div>${titoloContesto(indice, slug, `stagione ${g.stagione}`)}${parziali}</div>${scheda === 'classifica' ? condividiHTML() : ''}</div>` })}
    ${schedeHTML(slug, scheda)}
    ${corpo}`;
}

export function dopo(ctx, root) {
  const slug = risolviGirone(ctx.indice, ctx.rotta.params[0]).mostrato;
  const scheda = schedaDa(ctx.rotta.params[1]);
  collegaRighe(root, 'tr[data-squadra]', (tr) => ctx.naviga(`#/squadra/${tr.dataset.squadra}`));
  collegaCondividi(root, dati);
  collegaCalendario(root, ctx, slug);
  collegaLegenda(root);
  collegaContesto(root, ctx.indice, { mostrato: slug, onCambio: (s) => ctx.naviga(`#/classifiche/${s}${scheda === 'classifica' ? '' : `/${scheda}`}`) });
}
