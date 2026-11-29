// Keep one anonymous installation record across game saves and concurrent tabs.
(() => {
  const endpoint = document.currentScript.dataset.endpoint;
  let database;
  function openDatabase() {
    if (!database) database = new Promise((resolve, reject) => {
      const req = indexedDB.open('nameless-demo-playtest', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('stats');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return database;
  }
  async function update(edit) {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('stats', 'readwrite');
      const store = tx.objectStore('stats');
      const req = store.get('browser');
      let record;
      req.onsuccess = () => {
        const previous = req.result;
        if (previous) delete previous.nickname;
        record = edit(previous);
        if (record) store.put(record, 'browser');
      };
      tx.oncomplete = () => resolve(record);
      tx.onabort = () => reject(tx.error);
    });
  }
  let timer;
  async function sync(record) {
    if (!record) return;
    // Older tabs can acknowledge names without sending boss progress.
    const { id, named, revision, bosses, bossRevision = 0, bossSent = 0 } = record;
    const bossPending = bossSent < bossRevision;
    if (record.sent >= revision && !bossPending) return;
    const payload = { id, named, revision };
    if (bossPending) payload.bosses = bosses;
    try {
      const result = await fetch(endpoint, {method:'POST', credentials:'omit', referrerPolicy:'no-referrer',
        keepalive:true, headers:{'Content-Type':'application/json'}, body:JSON.stringify(payload)});
      if (!result.ok) throw Error('Pending');
      await update(current => current?.id === id ? {
        ...current,
        sent:Math.max(current.sent, revision),
        bossSent:Math.max(current.bossSent ?? 0, bossRevision)
      } : null);
    } catch {
      clearTimeout(timer);
      timer = setTimeout(retry, 60000);
    }
  }
  function retry() { update(record => record).then(sync).catch(() => {}); }
  function record(named = false, boss, stage) {
    update(previous => {
      const current = previous || {id:crypto.randomUUID(), named:false, revision:1, sent:0};
      if (named && !current.named) {
        current.named = true;
        current.revision++;
      }
      if (boss && (current.bosses?.[boss] ?? 0) < stage) {
        current.bosses = { ...current.bosses, [boss]:stage };
        current.bossRevision = (current.bossRevision ?? 0) + 1;
      }
      return current;
    }).then(sync).catch(() => {});
  }
  window.playtestStats = {
    start:() => record(),
    nameSet:() => record(true),
    bossStarted:boss => record(false, boss, 1),
    bossDefeated:boss => record(false, boss, 2),
    // Compatibility with already cached game pages.
    name:value => { if (value) record(true); }
  };
  addEventListener('online',retry);
  retry();
})();
