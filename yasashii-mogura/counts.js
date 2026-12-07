(() => {
  if (location.origin !== 'https://feathecrea.com') return;
  const url = new URL(location.href);
  const exclusionKey = 'yasashii-mogura.exclude-stats';
  if (url.searchParams.get('stats') === 'off') {
    try {
      localStorage.setItem(exclusionKey, '1');
      url.searchParams.delete('stats');
      history.replaceState(history.state, '', url);
    } catch {}
    return;
  }
  const tag = url.searchParams.get('utm_source');
  const source = ['bluesky', 'threads', 'webgamejp'].includes(tag) ? tag : 'other';
  function count(event) {
    try {
      if (localStorage.getItem(exclusionKey) === '1') return;
    } catch {}
    fetch('https://yasashii-mogura-stats.feathecrea.workers.dev/event', {
      method: 'POST', body: event + '/' + source, keepalive: true,
      credentials: 'omit', referrerPolicy: 'no-referrer'
    }).catch(() => {});
  }
  count('view');
  document.getElementById('tStart').addEventListener('click', () => count('start'));
})();
