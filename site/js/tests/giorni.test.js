import { test } from 'node:test';
import assert from 'node:assert/strict';
import { giorniConPartite, giornoIniziale, partiteDelGiorno, raggruppaPerGirone, partitePreferite, sosta, giornoApertura, giorniFila, senzaRiposi, giornoDopoFiltro, ultimiPerGirone, perGiornata, statoAttesa, mesiConPartite } from '../giorni.js';

const P = (id, girone, data, casaId, ospiteId, giocata = false) => ({ id, girone, giornata: 1, data, ora: '20:30', casaId, ospiteId, golCasa: giocata ? 1 : null, golOspite: giocata ? 0 : null, giocata, tavolino: false, tabellino: giocata });
const partite = [P(1, 'serie-b', '2026-09-16', 10, 20, true), P(2, 'serie-a', '2026-09-16', 30, 40, true), P(3, 'serie-b', '2026-09-23', 20, 10), P(4, 'serie-b', null, 10, 30)];
const indice = { campionati: [{ id: 'c8', nome: 'Calcio a 8', gironi: [{ slug: 'serie-a', nome: 'Serie A' }, { slug: 'serie-b', nome: 'Serie B' }] }] };

test('giorni e giorno iniziale', () => {
  assert.deepEqual(giorniConPartite(partite), ['2026-09-16', '2026-09-23']);
  assert.equal(giornoIniziale(['2026-09-16', '2026-09-23'], '2026-09-16'), '2026-09-16');
  assert.equal(giornoIniziale(['2026-09-16', '2026-09-23'], '2026-09-20'), '2026-09-23');
  assert.equal(giornoIniziale(['2026-09-16', '2026-09-23'], '2026-10-01'), '2026-09-23');
  assert.equal(giornoIniziale([], '2026-10-01'), null);
});
test('partite del giorno, anche da definire', () => {
  assert.deepEqual(partiteDelGiorno(partite, '2026-09-16').map(p => p.id), [1, 2]);
  assert.deepEqual(partiteDelGiorno(partite, 'da-definire').map(p => p.id), [4]);
  assert.deepEqual(partiteDelGiorno(partite, '2030-01-01'), []);
});
test('raggruppa per girone nell ordine dell indice', () => {
  const g = raggruppaPerGirone(partiteDelGiorno(partite, '2026-09-16'), indice);
  assert.deepEqual(g.map(x => [x.campionato, x.girone.slug, x.partite.map(p => p.id)]), [['Calcio a 8', 'serie-a', [2]], ['Calcio a 8', 'serie-b', [1]]]);
});
test('partite preferite: ultima e prossima', () => {
  const r = partitePreferite(partite, [10, 99], '2026-09-20');
  assert.equal(r.length, 1);
  assert.equal(r[0].squadraId, 10);
  assert.equal(r[0].ultima.id, 1);
  assert.equal(r[0].prossima.id, 3);
  assert.equal(partitePreferite(partite, [10], '2026-09-30')[0].prossima.id, 4);   // resta solo quella da definire
});
test('sosta: si apre sugli ultimi risultati, poi sulla ripresa', () => {
  const l = [P(1, 'serie-b', '2026-12-16', 10, 20, true), P(2, 'serie-b', '2026-12-17', 10, 30, true), P(3, 'serie-b', '2027-01-11', 20, 10)];
  assert.deepEqual(sosta(l, '2026-12-27'), { ultimo: '2026-12-17', prossimo: '2027-01-11' });
  assert.equal(giornoApertura(l, '2026-12-27'), '2026-12-17');
  assert.equal(giornoApertura(l, '2027-01-08'), '2027-01-11');
  assert.equal(giornoApertura(l, '2027-01-11'), '2027-01-11');
  assert.equal(sosta(l, '2027-01-11'), null);
  assert.equal(sosta(l, '2027-02-01'), null);   // stagione finita: nessuna ripresa
  assert.equal(sosta([l[1], P(4, 'serie-b', '2026-12-21', 20, 10)], '2026-12-19'), null);   // fine settimana normale
});
test('fila dei giorni: oggi c\'è sempre dentro la stagione, mai fuori', () => {
  assert.deepEqual(giorniFila(partite, '2026-09-20'), ['2026-09-16', '2026-09-20', '2026-09-23']);
  assert.deepEqual(giorniFila(partite, '2026-09-16'), ['2026-09-16', '2026-09-23']);
  assert.deepEqual(giorniFila(partite, '2027-09-16'), ['2026-09-16', '2026-09-23']);
  assert.deepEqual(giorniFila([], '2026-09-16'), []);
});
test('i riposi non sono partite', () => {
  const squadre = [{ id: 10, nome: 'A' }, { id: 20, nome: 'B' }, { id: 99, nome: 'Riposo ' }];
  const l = [P(1, 'serie-a', '2026-09-16', 10, 20), P(2, 'serie-a', '2026-09-21', 10, 99), P(3, 'serie-a', null, 99, 20)];
  assert.deepEqual(senzaRiposi({ partite: l, squadre }).map(p => p.id), [1]);
});
test('cambio filtro: il giorno resta, altrimenti il più vicino', () => {
  const l = [P(1, 'c', '2026-11-04', 1, 2, true), P(2, 'c', '2026-11-11', 1, 2, true), P(3, 'c', '2027-01-14', 1, 2)];
  assert.equal(giornoDopoFiltro(l, '2026-11-04', '2026-12-27'), '2026-11-04');
  assert.equal(giornoDopoFiltro(l, '2026-11-05', '2026-12-27'), '2026-11-04');
  assert.equal(giornoDopoFiltro(l, '2026-11-10', '2026-12-27'), '2026-11-11');
  assert.equal(giornoDopoFiltro([l[0], P(4, 'c', '2026-11-06', 1, 2)], '2026-11-05', '2026-12-27'), '2026-11-04');
  assert.equal(giornoDopoFiltro(l, '2026-12-27', '2026-12-27'), '2026-12-27');   // oggi resta anche senza partite
  assert.equal(giornoDopoFiltro(l, null, '2026-12-27'), null);
  assert.equal(giornoDopoFiltro(l, 'da-definire', '2026-12-27'), null);
  assert.equal(giornoDopoFiltro([P(5, 'c', null, 1, 2)], 'da-definire', '2026-12-27'), 'da-definire');
  assert.equal(giornoDopoFiltro([], '2026-11-05', '2026-12-27'), null);
});
test('ultimi risultati dei gironi che non hanno giocato quel giorno', () => {
  const l = [P(1, 'serie-a', '2026-12-14', 1, 2, true), P(2, 'serie-a', '2026-12-15', 3, 4, true), P(3, 'serie-b', '2026-12-17', 5, 6, true), P(4, 'serie-a', '2027-01-11', 1, 2)];
  assert.deepEqual(ultimiPerGirone(l, indice, '2026-12-17', '2026-12-27').map(g => [g.girone.slug, g.data, g.partite.map(p => p.id)]), [['serie-a', '2026-12-15', [2]]]);
});
test('senza data: per giornata, in ordine numerico', () => {
  const l = [{ id: 1, giornata: 10 }, { id: 2, giornata: 9 }, { id: 3, giornata: null }, { id: 4, giornata: 10 }];
  assert.deepEqual(perGiornata(l).map(x => [x.giornata, x.partite.map(p => p.id)]), [[9, [2]], [10, [1, 4]], [null, [3]]]);
});
test('stato di una partita non giocata', () => {
  const p = P(1, 'a', '2026-12-27', 1, 2);
  assert.equal(statoAttesa(p, '2026-12-27', '19:00'), 'futura');
  assert.equal(statoAttesa(p, '2026-12-27', '20:30'), 'in-attesa');
  assert.equal(statoAttesa(p, '2026-12-28', '08:00'), 'senza-risultato');
  assert.equal(statoAttesa({ ...p, data: null }, '2026-12-28', '08:00'), 'da-definire');
  assert.equal(statoAttesa({ ...p, giocata: true }, '2026-12-28', '08:00'), null);
});
test('calendario dei mesi: caselle, conteggi, febbraio', () => {
  const m = mesiConPartite([P(1, 'a', '2026-12-17', 1, 2), P(2, 'b', '2026-12-17', 3, 4), P(3, 'a', '2027-02-01', 1, 2), P(4, 'a', null, 1, 2)]);
  assert.deepEqual(m.map(x => [x.mese, x.vuoti, x.giorni.length]), [['2026-12', 1, 31], ['2027-02', 0, 28]]);
  assert.deepEqual(m[0].giorni[16], { giorno: '2026-12-17', partite: 2 });
});
