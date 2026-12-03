// Keep one anonymous installation record across game saves and concurrent tabs.
(() => {
  const endpoint = document.currentScript.dataset.endpoint;
  const exclusionPanel = document.getElementById('playtest-exclusion');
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
    // Older tabs can acknowledge names without sending newer progress fields.
    const { id, named, revision, bosses, bossRevision = 0, bossSent = 0 } = record;
    const { milestones, milestoneRevision = 0, milestoneSent = 0 } = record;
    const { excluded, exclusionSent } = record;
    const bossPending = bossSent < bossRevision;
    const milestonePending = milestoneSent < milestoneRevision;
    if (excluded ? exclusionSent : record.sent >= revision && !bossPending && !milestonePending) return;
    const payload = excluded ? { id, exclude:true } : { id, named, revision };
    if (!excluded && bossPending) payload.bosses = bosses;
    if (!excluded && milestonePending) payload.milestones = milestones;
    try {
      const result = await fetch(endpoint, {method:'POST', credentials:'omit', referrerPolicy:'no-referrer',
        keepalive:true, headers:{'Content-Type':'application/json'}, body:JSON.stringify(payload)});
      if (!result.ok) throw Error('Pending');
      await update(current => {
        if (current?.id !== id) return null;
        if (excluded) return { ...current, exclusionSent:true };
        return {
          ...current,
          sent:Math.max(current.sent, revision),
          bossSent:Math.max(current.bossSent ?? 0, bossRevision),
          milestoneSent:Math.max(current.milestoneSent ?? 0, milestoneRevision)
        };
      });
    } catch {
      clearTimeout(timer);
      timer = setTimeout(retry, 60000);
    }
  }
  function newRecord() { return {id:crypto.randomUUID(), named:false, revision:1, sent:0}; }
  function retry() {
    update(record => record).then(record => {
      if (!exclusionPanel) return sync(record);
      if (record?.excluded) return sync(record).then(refreshExclusionPanel);
      showExclusionStatus(record);
    }).catch(showStorageError);
  }
  function record({ named = false, boss, stage, milestone } = {}) {
    update(previous => {
      const current = previous || newRecord();
      if (current.excluded) return current;
      if (named && !current.named) {
        current.named = true;
        current.revision++;
      }
      if (boss && (current.bosses?.[boss] ?? 0) < stage) {
        current.bosses = { ...current.bosses, [boss]:stage };
        current.bossRevision = (current.bossRevision ?? 0) + 1;
      }
      if (milestone && !current.milestones?.includes(milestone)) {
        current.milestones = [...(current.milestones ?? []), milestone];
        current.milestoneRevision = current.milestones.length;
      }
      return current;
    }).then(sync).catch(() => {});
  }
  function showExclusionStatus(record) {
    const status = exclusionPanel.querySelector('[role="status"]');
    const button = exclusionPanel.querySelector('button');
    button.disabled = Boolean(record?.exclusionSent);
    if (record?.excluded) {
      status.textContent = record.exclusionSent ? 'このブラウザは除外済みです。' :
        '反映待ちです。再試行します。';
      return;
    }
    const defeated = Object.values(record?.bosses ?? {}).filter(stage => stage === 2).length;
    status.textContent = record ? `ボス撃破の記録は${defeated}体です。` :
      'プレイ記録はまだありません。';
  }
  function refreshExclusionPanel() { return update(record => record).then(showExclusionStatus); }
  function showStorageError() {
    if (!exclusionPanel) return;
    exclusionPanel.querySelector('button').disabled = false;
    exclusionPanel.querySelector('[role="status"]').textContent = '設定にアクセスできませんでした。';
  }
  if (exclusionPanel) {
    const button = exclusionPanel.querySelector('button');
    button.addEventListener('click', async () => {
      button.disabled = true;
      try {
        const record = await update(previous => ({ ...(previous || newRecord()), excluded:true }));
        await sync(record);
        await refreshExclusionPanel();
      } catch {
        showStorageError();
      }
    });
  }
  window.playtestStats = {
    start:() => record(),
    nameSet:() => record({ named:true }),
    bossStarted:boss => record({ boss, stage:1 }),
    bossDefeated:boss => record({ boss, stage:2 }),
    dungeonEntered:() => record({ milestone:'dungeon_entered' }),
    enemyDefeated:() => record({ milestone:'enemy_defeated' }),
    firstFloorCleared:() => record({ milestone:'first_floor_cleared' }),
    // Compatibility with already cached game pages.
    name:value => { if (value) record({ named:true }); }
  };
  addEventListener('online',retry);
  retry();
})();
