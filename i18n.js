// Static labels live with their Japanese defaults in index.html. Bind only
// the label text/attribute so a language change never replaces a control.
(function (root) {
  'use strict';
  const storageKey = 'scatterlab.language';
  const valid = value => value === 'ja' || value === 'en';
  let language = 'ja';
  const t = (ja, en) => language === 'en' ? en : ja;
  const formats = { ja: new Intl.NumberFormat('ja-JP'), en: new Intl.NumberFormat('en-US') };
  const number = n => formats[language].format(n);
  const particles = n => number(n) + t(' 発', n === 1 ? ' particle' : ' particles');

  const bindings = [];
  for (const [source, target] of [
    ['data-en', null], ['data-en-aria', 'aria-label'], ['data-en-title', 'title'],
    ['data-en-content', 'content'], ['data-en-href', 'href']
  ]) {
    for (const element of document.querySelectorAll('[' + source + ']')) {
      const ja = target ? element.getAttribute(target) : element.textContent;
      const en = element.getAttribute(source);
      bindings.push(() => {
        if (target) element.setAttribute(target, t(ja, en));
        else element.textContent = t(ja, en);
      });
    }
  }
  function preferred() {
    const explicit = new URLSearchParams(location.hash.slice(1)).get('lang');
    if (valid(explicit)) return explicit;
    try {
      const saved = localStorage.getItem(storageKey);
      if (valid(saved)) return saved;
    } catch { /* Storage can be unavailable in a private or offline tab. */ }
    return 'ja';
  }
  function apply(value) {
    if (!valid(value)) return;
    language = value;
    document.documentElement.lang = language;
    for (const update of bindings) update();
    for (const button of document.querySelectorAll('[data-lang]')) {
      button.setAttribute('aria-pressed', String(button.dataset.lang === language));
    }
  }
  function choose(value) {
    if (!valid(value)) return;
    apply(value);
    try { localStorage.setItem(storageKey, language); } catch {}
    const params = new URLSearchParams(location.hash.slice(1));
    params.set('lang', language);
    // replaceState avoids a hashchange, which would restart the experiment.
    try { history.replaceState(history.state, '', '#' + params); } catch {}
  }

  apply(preferred());
  root.I18n = { t, number, particles, choose, preferred, apply, get language() { return language; } };
})(globalThis);
