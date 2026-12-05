(() => {
  if (location.origin !== 'https://feathecrea.com') return;
  const tag = new URLSearchParams(location.search).get('utm_source');
  const source = ['bluesky', 'threads'].includes(tag) ? tag : 'other';
  function count(event) {
    fetch('https://yasashii-mogura-stats.feathecrea.workers.dev/event', {
      method: 'POST', body: event + '/' + source, keepalive: true,
      credentials: 'omit', referrerPolicy: 'no-referrer'
    }).catch(() => {});
  }
  count('view');
  document.getElementById('tStart').addEventListener('click', () => count('start'));
})();
