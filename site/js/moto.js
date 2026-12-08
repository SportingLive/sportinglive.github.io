// Movimento dell'app: una sola curva, poche durate, niente rimbalzi.
// Ogni animazione spiega qualcosa (da dove arriva un contenuto, cosa è cambiato) e si spegne con "riduci movimento".
export const CURVA = 'cubic-bezier(.2, .8, .2, 1)';
export const DURATA = { breve: 160, media: 280, lunga: 420 };

export const ridotto = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const anima = (el, fotogrammi, opz) => (ridotto() || !el.animate ? null : el.animate(fotogrammi, { easing: CURVA, fill: 'backwards', ...opz }));

// Entrata di una pagina: i blocchi salgono di 8px in cascata. `da` = -1/1 arrivano da sinistra/destra (cambio di giorno).
export function entrata(box, { da = 0, max = 8 } = {}) {
  if (!box) return;
  const blocchi = [...box.children].filter(el => !el.hasAttribute('data-fermo') && el.getClientRects().length).slice(0, max);
  const via = da ? `translateX(${da * 24}px)` : 'translateY(8px)';
  blocchi.forEach((el, i) => anima(el, [{ opacity: 0, transform: via }, { opacity: 1, transform: 'none' }], { duration: DURATA.lunga, delay: i * 40 }));
}

// Indicatori che scorrono (scheda attiva, categoria, giorno): un elemento solo che si sposta da dove era a dove va.
// Senza JS, o prima che parta, la voce attiva ha già il suo stile pieno: l'indicatore è solo un di più.
const posizioni = new Map();
export function indicatori(root) {
  root.querySelectorAll('[data-indicatore]').forEach(box => {
    const attiva = box.querySelector(':scope > .attivo');
    let ind = box.querySelector(':scope > .indicatore');
    if (!attiva) { ind?.remove(); return; }
    if (!ind) { ind = document.createElement('span'); ind.className = 'indicatore'; ind.setAttribute('aria-hidden', 'true'); box.prepend(ind); }
    box.classList.add('con-indicatore');
    const x = attiva.offsetLeft, w = attiva.offsetWidth;
    ind.style.width = `${w}px`;
    ind.style.transform = `translateX(${x}px)`;
    const chiave = box.dataset.indicatore, prima = posizioni.get(chiave);
    posizioni.set(chiave, { x, w });
    if (prima && (prima.x !== x || prima.w !== w)) {
      anima(ind, [{ transform: `translateX(${prima.x}px) scaleX(${prima.w / w})` }, { transform: `translateX(${x}px)` }], { duration: DURATA.media });
    }
  });
}

// Numeri che scorrono fino al valore (punteggio, punti in testa, statistiche): solo interi, solo alla prima vista.
export function contatori(root) {
  if (ridotto()) return;
  root.querySelectorAll('[data-conta]').forEach(el => {
    const fine = Number(el.dataset.conta);
    if (!Number.isInteger(fine) || fine <= 0 || fine > 999) return;
    const inizio = performance.now(), durata = 600 + Math.min(fine, 30) * 10;
    const passo = (t) => {
      const k = Math.min(1, (t - inizio) / durata);
      el.textContent = String(Math.round(fine * (1 - Math.pow(1 - k, 3))));
      if (k < 1) requestAnimationFrame(passo);
    };
    el.textContent = '0';
    requestAnimationFrame(passo);
  });
}

// Cambio di scheda dentro una pagina (ridisegno locale): l'indicatore scorre, il contenuto sotto compare.
export function cambioScheda(root) {
  indicatori(root);
  const schede = root.querySelector('[data-indicatore]');
  let el = schede?.nextElementSibling;
  for (let i = 0; el && i < 6; el = el.nextElementSibling, i++) {
    anima(el, [{ opacity: 0, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }], { duration: DURATA.media, delay: i * 30 });
  }
}

// Foglio dal basso: entra salendo, esce scendendo; il velo sfuma.
export function apriFoglio(velo) {
  anima(velo, [{ opacity: 0 }, { opacity: 1 }], { duration: DURATA.media });
  const f = velo.firstElementChild;
  if (f) anima(f, [{ transform: 'translateY(100%)' }, { transform: 'none' }], { duration: DURATA.lunga });
}
export function chiudiFoglio(velo, fatto) {
  const f = velo.firstElementChild;
  const a = anima(velo, [{ opacity: 1 }, { opacity: 0 }], { duration: DURATA.media, fill: 'forwards' });
  if (f) anima(f, [{ transform: 'none' }, { transform: 'translateY(100%)' }], { duration: DURATA.media, fill: 'forwards', easing: 'cubic-bezier(.4, 0, 1, 1)' });
  if (a) a.onfinish = fatto; else fatto();
}
