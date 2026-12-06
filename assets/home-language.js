// Keep the selected slide and scroll position when changing the language.
(() => {
  const extraLanguages = ['zh', 'ko', 'es', 'pt'];
  const buttons = [...document.querySelectorAll('[data-set-lang]')];
  const supported = buttons.map(button => button.dataset.setLang);
  const storageKey = 'feathecrea-lang';
  const entries = [];
  for (const attribute of ['', 'alt', 'aria-label']) {
    const key = attribute ? 'data-en-' + attribute : 'data-en';
    for (const element of document.querySelectorAll('[' + key + ']')) {
      entries.push({ element, attribute, en: element.getAttribute(key).trim().replace(/\s+/g, ' '),
        ja: element.getAttribute(attribute ? 'data-ja-' + attribute : 'data-ja') ?? (attribute ? element.getAttribute(attribute) : element.innerHTML) });
    }
  }
  const links = [...document.querySelectorAll('a[href]')]
    .filter(link => !link.getAttribute('href').startsWith('#'))
    .map(link => [link, new URL(link.href)]);
  const editions = {
    '/meldchain/': '/meldchain/en.html',
    '/games/gloamwell/about.html': '/games/gloamwell/en.html',
  };
  function updateLinks(language) {
    for (const [link, original] of links) {
      const url = new URL(original);
      if (url.hostname === 'play.google.com') url.searchParams.set('hl', language);
      else if (url.hostname === 'apps.apple.com') {
        url.pathname = url.pathname.replace(/^\/(jp|us)\//, language === 'ja' ? '/jp/' : '/us/');
      } else if (url.hostname === 'feathecrea.com' || url.origin === location.origin) {
        const path = Object.keys(editions).find(p => p === url.pathname || editions[p] === url.pathname);
        if (path) {
          url.pathname = language === 'ja' ? path : editions[path];
          url.searchParams.delete('lang');
        } else if (language === 'ja' || language === 'en') url.searchParams.set('lang', language);
        else url.searchParams.delete('lang');
      } else continue;
      link.href = url.href;
    }
  }
  function apply(language) {
    const column = extraLanguages.indexOf(language);
    document.documentElement.lang = language === 'zh' ? 'zh-Hans' : language;
    for (const {element, attribute, en, ja} of entries) {
      const text = language === 'ja' ? ja : language === 'en' ? en : homeTranslations[en][column];
      if (attribute) element.setAttribute(attribute, text);
      else element.innerHTML = text;
    }
    updateLinks(language);
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.setLang === language));
    document.title = 'feathecrea — ' + document.querySelector('h1').innerText.replace(/\n/g, ' ');
    document.querySelector('meta[name="description"]').content = document.querySelector('.hero-intro').innerText.trim();
  }
  const initial = new URL(location.href).searchParams.get('lang');
  let saved;
  try { saved = localStorage.getItem(storageKey); } catch {}
  const fallback = location.pathname.endsWith('/en.html') ? 'en' : navigator.language.split('-')[0];
  apply([initial, location.pathname.endsWith('/en.html') ? 'en' : saved, fallback, 'en'].find(lang => supported.includes(lang)));
  for (const button of buttons) button.addEventListener('click', () => {
    const language = button.dataset.setLang;
    apply(language);
    try { localStorage.setItem(storageKey, language); } catch {}
    const url = new URL(location.href);
    url.pathname = language === 'en' ? '/en.html' : '/';
    url.searchParams.set('lang', language);
    history.replaceState(null, '', url);
  });
})();
