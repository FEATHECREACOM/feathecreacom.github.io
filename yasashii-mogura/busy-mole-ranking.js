// せわしいもぐら：みんなのランキング（記録は Cloudflare Workers + D1 に保存）
// 「見る」画面（#runRank）と「のせる」画面（#runPost）は別々。のせたら、そのまま見る画面へ
// 名前は「形容詞＋生き物」を選ぶ方式。送るのは番号（例 3-7）だけで、見る人の言葉で表示する
window.createBusyMoleRanking = ({ T, STR, TR, fmtT, lang }) => {
  const labels = {
    rank: ['ランキング', 'Leaderboard', '排行榜', '순위표', 'Clasificación', 'Ranking'],
    rankName: ['なまえ', 'Name', '名字', '이름', 'Nombre', 'Nome'],
    rankEmpty: ['まだ記録がありません。', 'No times yet.', '暂无成绩。', '아직 기록이 없어요.', 'Aún sin tiempos.', 'Sem tempos ainda.'],
    rankLoad: ['読み込み中……', 'Loading…', '正在加载…', '불러오는 중…', 'Cargando…', 'Carregando…'],
    rankError: ['通信できませんでした。', 'Could not connect.', '连接失败。', '연결하지 못했어요.', 'Sin conexión.', 'Sem conexão.'],
    rankRetry: ['もういちど', 'Retry', '重试', '다시 시도', 'Reintentar', 'Tentar de novo'],
    rankSlow: ['少し待ってから、もう一度のせてね。', 'Please wait a moment before posting again.', '请稍等片刻再上传。', '잠시 후에 다시 올려 주세요.', 'Espera un momento antes de volver a publicar.', 'Aguarde um pouco antes de publicar de novo.'],
    rankBad: ['この記録はのせられませんでした。', 'This time could not be posted.', '无法上传此成绩。', '이 기록은 올릴 수 없어요.', 'No se pudo publicar este tiempo.', 'Não foi possível publicar este tempo.'],
    rankYou: ['あなた', 'You', '你', '나', 'Tú', 'Você'],
    rankMe: [n => n + '位', n => '#' + n, n => '第 ' + n + ' 名', n => n + '위', n => 'Puesto ' + n, n => n + 'º'],
    rankPost: ['ランキングにのせる', 'Post to leaderboard', '上传到排行榜', '순위표에 올리기', 'Publicar en la clasificación', 'Publicar no ranking'],
    rankPostQ: ['この記録をランキングにのせる？', 'Post this time to the leaderboard?', '要把这个成绩上传到排行榜吗？', '이 기록을 순위표에 올릴까요?', '¿Publicar este tiempo en la clasificación?', 'Publicar este tempo no ranking?'],
    rankGo: ['のせる！', 'Post!', '上传！', '올리기!', '¡Publicar!', 'Publicar!'],
    rankCancel: ['やめる', 'Cancel', '取消', '그만두기', 'Cancelar', 'Cancelar'],
    rankDice: ['おまかせ', 'Random', '随机', '랜덤', 'Al azar', 'Aleatório'],
    rankPosted: [n => 'のせたよ！ ' + n + '位', n => 'Posted! You are #' + n, n => '已上传！第 ' + n + ' 名', n => '올렸어요! ' + n + '위', n => '¡Publicado! Puesto ' + n, n => 'Publicado! ' + n + 'º lugar'],
    rankPostedBtn: [n => 'のせたよ（' + n + '位）', n => 'Posted (#' + n + ')', n => '已上传（第 ' + n + ' 名）', n => '올렸어요 (' + n + '위)', n => 'Publicado (puesto ' + n + ')', n => 'Publicado (' + n + 'º)'],
    rankTop: [t => 'みんなの1位 ' + t, t => 'Top ' + t, t => '第1名 ' + t, t => '1위 ' + t, t => 'Récord ' + t, t => 'Recorde ' + t],
    tab1: ['1 みじかい', '1 Short', '1 短', '1 짧음', '1 Corta', '1 Curto'],
    tab2: ['2 ふつう', '2 Medium', '2 中', '2 보통', '2 Media', '2 Médio'],
    tab3: ['3 ながい', '3 Long', '3 长', '3 김', '3 Larga', '3 Longo'],
  };
  for (const [key, strings] of Object.entries(labels)) {
    STR[key] = strings.slice(0, 2);
    ['zh', 'ko', 'es', 'pt'].forEach((language, index) => { TR[language][key] = strings[index + 2]; });
  }
  // 名前の候補（スペイン語・ポルトガル語は、男女で形の変わらない形容詞だけ）。数はサーバーの NAME_ADJ・NAME_ANIMAL と同じ
  const ADJ = {
    ja: ['はやい', 'やさしい', 'げんきな', 'しあわせな', 'あおい', 'みどりの', 'あまい', 'ゆうかんな', 'おおきな', 'はいいろの', 'かしこい', 'きらきらの'],
    en: ['Speedy', 'Kind', 'Cheerful', 'Happy', 'Blue', 'Green', 'Sweet', 'Brave', 'Big', 'Gray', 'Clever', 'Shiny'],
    zh: ['飞快的', '温柔的', '元气的', '幸福的', '蓝色的', '绿色的', '甜甜的', '勇敢的', '大大的', '灰色的', '聪明的', '闪亮的'],
    ko: ['빠른', '상냥한', '씩씩한', '행복한', '파란', '초록', '달콤한', '용감한', '커다란', '회색', '똑똑한', '반짝이는'],
    es: ['veloz', 'amable', 'alegre', 'feliz', 'azul', 'verde', 'dulce', 'valiente', 'grande', 'gris', 'inteligente', 'brillante'],
    pt: ['veloz', 'gentil', 'alegre', 'feliz', 'azul', 'verde', 'doce', 'valente', 'grande', 'cinza', 'inteligente', 'brilhante'],
  };
  const ANIMAL = {
    ja: ['もぐら', 'てんとうむし', 'だんごむし', 'みみず', 'しか', 'ちょうちょ', 'あり', 'かたつむり', 'ことり', 'うさぎ', 'はりねずみ', 'かえる'],
    en: ['Mole', 'Ladybug', 'Pill Bug', 'Worm', 'Deer', 'Butterfly', 'Ant', 'Snail', 'Bird', 'Rabbit', 'Hedgehog', 'Frog'],
    zh: ['鼹鼠', '瓢虫', '鼠妇', '蚯蚓', '小鹿', '蝴蝶', '蚂蚁', '蜗牛', '小鸟', '兔子', '刺猬', '青蛙'],
    ko: ['두더지', '무당벌레', '공벌레', '지렁이', '사슴', '나비', '개미', '달팽이', '작은 새', '토끼', '고슴도치', '개구리'],
    es: ['Topo', 'Mariquita', 'Cochinilla', 'Lombriz', 'Ciervo', 'Mariposa', 'Hormiga', 'Caracol', 'Pajarito', 'Conejo', 'Erizo', 'Rana'],
    pt: ['Toupeira', 'Joaninha', 'Tatuzinho', 'Minhoca', 'Cervo', 'Borboleta', 'Formiga', 'Caracol', 'Passarinho', 'Coelho', 'Ouriço', 'Sapo'],
  };
  const L = () => (ADJ[lang()] ? lang() : 'en');
  const nounFirst = () => L() === 'es' || L() === 'pt';   // スペイン語・ポルトガル語は「生き物＋形容詞」の順
  const nameText = code => {
    const [a, b] = String(code).split('-').map(Number), l = L();
    if (!(a in ADJ[l]) || !(b in ANIMAL[l])) return '？';
    if (nounFirst()) return ANIMAL[l][b] + ' ' + ADJ[l][a];
    return ADJ[l][a] + (l === 'zh' ? '' : ' ') + ANIMAL[l][b];
  };

  const get = id => document.getElementById(id);
  const endpoint = location.hostname === 'localhost' || location.hostname === '127.0.0.1'
    ? 'http://localhost:8787/ranking'
    : 'https://yasashii-mogura-stats.feathecrea.workers.dev/ranking';
  const keyName = 'busy-mole-ranking-id', displayNameKey = 'busy-mole-ranking-name';
  function read(key) { try { return localStorage.getItem(key) || ''; } catch { return ''; } }
  function write(key, value) { try { localStorage.setItem(key, value); } catch {} }
  const myId = () => { let id = read(keyName); if (!id){ id = crypto.randomUUID(); write(keyName, id); } return id; };
  const MEDAL = ['🥇', '🥈', '🥉'];

  // ---------- 見る ----------
  const view = get('runRank'), list = get('rankList'), status = get('rankStatus'), meRow = get('rankMe'), retry = get('rankRetry');
  let back, course = 1, lookup = 0;
  function row(rank, name, time, mine){
    const li = document.createElement('li'); if (mine) li.className = 'mine';
    const rk = document.createElement('span'); rk.className = 'rk'; rk.textContent = rank <= 3 ? MEDAL[rank - 1] : rank;
    const nm = document.createElement('span'); nm.className = 'nm'; nm.textContent = name;
    const tm = document.createElement('time'); tm.textContent = time;
    li.append(rk, nm, tm); return li;
  }
  function skeleton(){ list.replaceChildren(...Array.from({ length: 10 }, (_, i) => { const li = row(i + 1, '', ''); li.classList.add('ghost'); return li; })); }
  async function load(){
    const request = ++lookup;
    skeleton(); meRow.hidden = true; retry.hidden = true; status.textContent = '';
    try {
      const response = await fetch(endpoint + '?course=' + course + '&id=' + myId(), { signal: AbortSignal.timeout(8000) });
      if (!response.ok) throw new Error();
      const { records, me } = await response.json();
      if (request !== lookup) return;
      list.replaceChildren(...records.map((r, i) => row(i + 1, nameText(r.name), fmtT(r.time / 100), r.mine)));
      if (!records.length) status.textContent = T('rankEmpty');
      if (me){   // 自分の順位は、いつも一覧の下に
        meRow.replaceChildren(row(me.rank, T('rankYou') + '　' + nameText(read(displayNameKey)), fmtT(me.time / 100), true));
        meRow.firstChild.firstChild.textContent = '⭐ ' + T('rankMe', me.rank);
        meRow.hidden = false;
      }
    } catch {
      if (request !== lookup) return;
      list.replaceChildren(); status.textContent = T('rankError'); retry.hidden = false;
    }
  }
  function tabs(){
    const box = get('rankTabs'); box.replaceChildren();
    for (const n of [1, 2, 3]){
      const b = document.createElement('button'); b.type = 'button'; b.className = 'card'; b.textContent = T('tab' + n);
      b.setAttribute('aria-pressed', String(n === course));
      b.addEventListener('click', () => { course = n; tabs(); load(); });
      box.append(b);
    }
  }
  function openView(from, c){ back = from; course = c; from.classList.remove('on'); view.classList.add('on'); tabs(); load(); }
  retry.addEventListener('click', load);
  get('rankBack').addEventListener('click', () => { lookup++; view.classList.remove('on'); back.classList.add('on'); });

  // ---------- のせる ----------
  const post = get('runPost'), selA = get('rankAdj'), selB = get('rankAnimal'), go = get('postGo'), pStatus = get('postStatus');
  let run = null, posting = false;
  const code = () => selA.value + '-' + selB.value;
  function showName(){ get('postNameText').textContent = nameText(code()); }
  function fillNames(){
    const l = L();
    selA.replaceChildren(...ADJ[l].map((t, i) => new Option(t, i)));
    selB.replaceChildren(...ANIMAL[l].map((t, i) => new Option(t, i)));
    let c = read(displayNameKey);
    if (!/^\d{1,2}-\d{1,2}$/.test(c)) c = Math.floor(Math.random() * 12) + '-' + Math.floor(Math.random() * 12);   // はじめはおまかせ
    [selA.value, selB.value] = c.split('-');
    get('rankPick').append(...(nounFirst() ? [selB, selA] : [selA, selB]));
    showName();
  }
  selA.addEventListener('change', showName); selB.addEventListener('change', showName);
  get('postDice').addEventListener('click', () => { selA.value = Math.floor(Math.random() * 12); selB.value = Math.floor(Math.random() * 12); showName(); });
  function closePost(){ post.classList.remove('on'); run.sheet.classList.add('on'); }
  get('postCancel').addEventListener('click', closePost);
  go.addEventListener('click', async () => {
    if (posting) return; posting = true; go.disabled = true; pStatus.textContent = T('rankLoad');
    try {
      const response = await fetch(endpoint, {
        method: 'POST', headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify({ id: myId(), name: code(), course: run.course, time: run.time, ghost: run.ghost }),
        signal: AbortSignal.timeout(8000),
      });
      write(displayNameKey, code());
      if (response.status === 429){ pStatus.textContent = T('rankSlow'); return; }
      if (response.status === 400 || response.status === 422){ pStatus.textContent = T('rankBad'); return; }
      if (!response.ok) throw new Error();
      const me = await response.json();
      run.posted = me ? me.rank : '?';
      run.onPosted(run.posted);
      post.classList.remove('on');
      openView(run.sheet, run.course);   // のせたら、そのまま見る画面へ（自分の行が光る）
      status.textContent = T('rankPosted', run.posted);
    } catch {
      pStatus.textContent = T('rankError');
    } finally {
      posting = false; go.disabled = false;
    }
  });
  function openPost(sheet, c, time, ghost, onPosted){
    run = { sheet, course: c, time, ghost, onPosted };
    fillNames(); pStatus.textContent = '';
    get('postTime').textContent = fmtT(time / 100);
    get('postCourse').textContent = T('c' + c);
    sheet.classList.remove('on'); post.classList.add('on');
  }

  // ---------- コース選びの「みんなの1位」 ----------
  async function tops(cb){
    try {
      const response = await fetch(endpoint + '?top=1', { signal: AbortSignal.timeout(8000) });
      if (!response.ok) return;
      const { tops } = await response.json();
      for (const c of [1, 2, 3]) if (tops[c]) cb(c, T('rankTop', fmtT(tops[c].time / 100)));
    } catch {}
  }
  // ---------- 1位のゴースト（勝負用） ----------
  async function topGhost(c){
    try {
      const response = await fetch(endpoint + '?ghost=1&course=' + c + '&id=' + myId(), { signal: AbortSignal.timeout(8000) });
      if (!response.ok) return null;
      const { top } = await response.json();
      return top ? { name: nameText(top.name), time: top.time / 100, mine: !!top.mine, ghost: Array.isArray(top.ghost) ? top.ghost : null } : null;
    } catch { return null; }
  }
  return { openView, openPost, tops, topGhost };
};
