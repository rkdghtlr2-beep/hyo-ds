import { makeIcon, drawSprite, pixelEllipse, PAL } from './sprites.js';
import { createMole } from './games/mole.js';
import { createFighter } from './games/fighter.js';
import { createSneak } from './games/sneak.js';
import { createPenguin } from './games/penguin.js';
import { createDodge } from './games/dodge.js';
import { createSanta } from './games/santa.js';
import { createRace } from './games/race.js';
import { initPad, resetPad } from './pad.js';
import { createRoom, joinRoom, submitScore, loadRanking, loadBoard, loadAccount, loadMyPin, loadMyBests, savePlays, loadOtherPlays, login, GM, isTestName } from './net.js';
import { sfx, buzz, unlockSound, getSound, setSound, getVibe, setVibe, getSfxVol, setSfxVol } from './sfx.js';
import { bgm } from './bgm.js';
import { HEADLINE, UPDATES } from './updates.js';

// 게임 화면 기본 크기 (세로형 휴대폰 비율)
const W = 180;
const H = 320;

// 게임 목록 (ready: false 는 준비 중)
// size: 게임 화면 크기, pad: 게임기 조작부(방향키·버튼) 사용
const GAMES = [
  { id: 'mole', name: '두더지 콩콩', ready: true, isNew: true, create: createMole,
    help: '30초 동안 8개 구멍에서\n나오는 두더지를 터치하세요.\n황금 두더지는 +30점!\n연속으로 맞히면 보너스!' },
  { id: 'fight', name: '도트 격투', ready: true, isNew: true, create: createFighter, size: [160, 120], pad: true, pvp: true,
    legend: 'A 주먹 · B 발차기 · C 점프 · D 막기',
    help: '1P vs CPU 대전!\n\n← → 이동 · ↓ 앉기\nAAA 주먹 연속기\nBBB 발 연속기\n← → 누른 채 A·B 돌진 공격\n↑ 누른 채 A·B 띄우기' },
  { id: 'penguin', name: '펭귄 얼음 점프', ready: true, isNew: true, create: createPenguin,
    help: '터치하면 펭귄이 위쪽 얼음으로 폴짝!\n얼음 한가운데 착지하면 퍼펙트\n퍼펙트 4번이면 무지개 질주!\n\n오래 서 있으면 얼음이 녹아요\n생선은 보너스, 물개는 조심!' },
  { id: 'dodge', name: '별똥별 피하기', ready: true, isNew: true, create: createDodge,
    help: '하늘로 날아오르는 토끼!\n화면 왼쪽·오른쪽을 눌러\n떨어지는 별똥별을 피하세요\n\n위쪽에 떡이 깜빡이면 그 자리로 떡이 떨어져요\n떡 5개를 모으면 벌크업!\n근육 토끼가 별똥별을 쳐내요\n\n노란 별을 먹으면 보호막!\n별똥별을 한 번 막아 줘요' },
  // 붕어빵 타이쿤은 내림 (backup/bungeo 에 보관)
  { id: 'sneak', name: '나는야 월급루팡', ready: true, isNew: true, create: createSneak, res: 4, // 동료를 촘촘한 도트로 그리려고 화면을 4배 촘촘하게
    help: '등 뒤 팀장님 몰래 게임하기!\n게임하는 시간만큼 점수가 올라가요\n\n모니터 위 거울로 팀장님을 살피세요\n움찔하면 곧 의자를 돌려 내 화면을 봐요\n[Alt+Tab] 을 꾹 누르고 있으면 일하는 화면\n(화면 아무 곳이나 꾹 · Tab 키)\n팀장님이 쳐다보는 동안 손을 떼면 들켜요\n\n아슬아슬하게 바꾸면 피버 게이지 +1\n5칸이 차면 동료가 독침으로 팀장님을 재워요\n(피버 타임: 점수 2배!)\n\n들키면 인사평가 -1점\n5점을 다 잃으면 해고…' },
  { id: 'santa', name: '쿠팡산타', ready: true, isNew: true, create: createSanta,
    help: '루돌프 썰매를 타고 선물 배달!\n\n선물 줄 집 쪽을 꾹 누르면\n그쪽으로 점선 포물선이 생겨서\n길어졌다 짧아졌다 해요\n끝이 굴뚝에 닿을 때 손을 떼세요\n(끝이 노란색이면 퍼펙트!)\n\n너무 약하면 성층권 바람에 날아가고\n너무 세면 집이 펑! 날아가요\n그냥 지나쳐도 실패예요\n10번 실패하면 산타 자격 박탈…\n\n퍼펙트 5번이면 선글라스 끼고\n미니건으로 선물 연발! (누른 곳으로 발사)\n피버 때도 그냥 지나치면 실패!' },
  // landscape: 가로 화면으로 돌려서 하는 게임 (세로로 들고 있으면 화면을 통째로 돌려 보여 줌)
  { id: 'race', name: '도트 카트', ready: true, isNew: true, create: createRace, size: [320, 180], landscape: true,
    help: 'CPU 5명과 3바퀴 레이스!\n휴대폰을 가로로 돌려 주세요\n\n왼손 ◀ ▶ 방향 · 앞으로는 저절로 달려요\n오른손 드리프트 · 부스터 · 아이템\n\n방향키를 누른 채 드리프트를 누르면\n옆으로 미끄러지며 부스터 게이지가 차요\n게이지가 가득 차면 부스터 1개 (최대 2개)\n드리프트가 끝나는 순간 한 번 더 누르면 순간 부스터!\n\n? 상자를 지나면 아이템을 얻어요' },
  { id: 'jump', name: '폴짝 점프', ready: false },
  { id: 'rhythm', name: '박자 맞추기', ready: false },
  { id: 'number', name: '숫자 순서', ready: false },
  { id: 'stack', name: '블록 쌓기', ready: false },
];

const $ = (id) => document.getElementById(id);
// 점수 표시: 게임마다 단위가 다름 (기본 '점', 붕어빵은 '원')
const fmt = (g, n) => (g.unit === '원' ? n.toLocaleString('ko-KR') + '원' : n + '점');

// 기기 안 저장 (나중에 Firebase로 옮길 예정)
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};
// 최고 기록은 계정마다 따로 (한 기기에서 여러 계정으로 로그인해도 섞이지 않게)
const bestKey = () => (store.get('acct') ? `best:${store.get('acct')}` : 'best');
const getBest = (id) => store.get(bestKey(), {})[id] || 0;
const setBest = (id, v) => { const b = store.get(bestKey(), {}); b[id] = v; store.set(bestKey(), b); };
// 인터넷에 저장된 내 최고 기록을 이 기기로 불러옴 (카톡 창·사파리·홈 화면 앱·다른 휴대폰 어디서 하든 이어지게)
function pullBests() {
  const acct = store.get('acct');
  if (!acct || isTestName(acct)) return;
  loadMyBests(acct, GAMES.filter((g) => g.ready).map((g) => g.id)).then((server) => {
    if (store.get('acct') !== acct) return; // 그사이 다른 계정으로 바꿨으면 무시
    const b = store.get(bestKey(), {});
    let changed = false;
    for (const k in server) if (server[k] > (b[k] || 0)) { b[k] = server[k]; changed = true; }
    if (!changed) return;
    store.set(bestKey(), b);
    renderList();
    const tab = document.querySelector('.tab.active')?.dataset.tab;
    if (tab && tab !== 'home') showTab(tab);
  }).catch(() => {});
}

// 순위 기록 (게임별 상위 10개)
function addRecord(id, score) {
  const all = store.get('records', {});
  const rec = { nick: store.get('nick', '플레이어'), score, at: Date.now() };
  all[id] = [...(all[id] || []), rec].sort((a, b) => b.score - a.score || a.at - b.at).slice(0, 10);
  store.set('records', all);
  return rec.at;
}

function toast(msg, ms = 1600) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.remove('hidden');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => t.classList.add('hidden'), ms);
}

// 업데이트 소식: 첫 화면 상자에 최신 한 줄, 누르면 전체 내역. 아직 안 본 소식이면 NEW 표시
// 내역: 날짜 → [게임 이름] → - 바뀐 점 (짧게)
function setupUpdates() {
  const LATEST = UPDATES[0].date;
  $('heroSub').textContent = `${LATEST.slice(5).replace('-', '/')} ${HEADLINE}`;
  $('heroNew').classList.toggle('hidden', store.get('seenUpdate', '') === LATEST);
  const list = $('updList');
  list.innerHTML = '';
  const el = (tag, cls, text) => { const e = document.createElement(tag); e.className = cls; if (text) e.textContent = text; return e; };
  for (const u of UPDATES) {
    const day = el('div', 'upd-day' + (u.date === LATEST ? ' fresh' : ''));
    day.append(el('p', 'upd-date', u.date.slice(5).replace('-', '.')));
    for (const [name, items] of u.groups) {
      day.append(el('p', 'upd-game', `[${name}]`));
      for (const it of items) day.append(el('p', 'upd-line', `- ${it}`));
    }
    list.append(day);
  }
  $('heroBtn').onclick = () => {
    unlockSound(); sfx.level();
    list.scrollTop = 0;
    $('updModal').classList.remove('hidden');
    store.set('seenUpdate', LATEST);
    $('heroNew').classList.add('hidden');
  };
  $('updClose').onclick = () => $('updModal').classList.add('hidden');
}
setupUpdates();

// 홈 화면 그림
// 업데이트 소식 그림: 안경 쓴 개발자가 확성기를 들고 "업데이트 했어요!" 하고 외침 (64x32)
function drawHero() {
  const ctx = $('heroArt').getContext('2d');
  const p = (c, x, y, w = 1, h = 1) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
  // 배경: 어두운 무대 + 사람 뒤 은은한 조명
  p('#1a1c2c', 0, 0, 64, 32);
  pixelEllipse(ctx, 20, 22, 12, 12, '#232a48');
  [[4, 5], [58, 3], [60, 13], [47, 28], [61, 25], [32, 2]].forEach(([x, y]) => p('#566c86', x, y));
  // 사람 (정면, 가슴까지)
  const ox = 12, oy = 3;
  const rows = [
    '....KKKKKKKK....',
    '...KHHHHHHHHK...',
    '..KHHHHHHHHHHK..',
    '..KHHHHHHHHHHK..',
    '..KHHHHHHFHHHK..',
    '..KHFFFFFFFFHK..',
    '..KFKKKKKKKKKK..',
    '..KFKWKKFKWKKK..',
    '..KFKKKKFKKKKK..',
    '..KFFFFFFFFFFK..',
    '..KFFFFFFFKKKK..',
    '...KFFFFFFFFK...',
    '....KKFFFFKK....',
    '.....KFFFFK.....',
    '...KKCCTTCCKK...',
    '..KBBKCTTCKBBK..',
    // 아래부터 몸통 (왼쪽 두 칸은 왼팔 소매)
    '.KBBBBBBBBBBBBK.',
    '.KBBBBBBBBBBBBK.',
    '.KBBBBBBBBBBBBK.',
    '.KBBBBBBBBBBBBK.',
    '.KBBBBBBBBBBBBK.',
    '.KBBBBBBBBBBBBK.',
    '.KBBBBBBBBBBBBK.',
    '.KBBBBBBBBBBBBK.',
    '.KBBBBBBBBBBBBK.',
    '.KBBBBBBBBBBBBK.',
    '.KBBBBBBBBBBBBK.',
    '.KBBBBBBBBBBBBK.',
    '.KBBBBBBBBBBBBK.',
  ];
  // 크림색 바탕에 짙은 회색 체크무늬 셔츠 (굵은 줄이 만나는 곳은 더 진하게)
  const plaid = (x, y) => {
    // 월급루팡 속 개발자와 같은 셔츠: 검정 바탕, 4칸마다 회색 줄, 줄이 겹치는 곳은 하얗게
    const vx = (x + 1) % 4 === 0, hy = (y + 2) % 4 === 0;
    if (vx && hy) return '#d9dce3';
    if (vx || hy) return '#6e7280';
    return '#24252d';
  };
  const col = { K: PAL.K, H: '#2b2d3a', F: '#f1c9a5', W: PAL.W, C: '#24252d', T: '#f4f4f4' };
  rows.forEach((r, y) => [...r].forEach((c, x) => {
    if (c === '.') return;
    if (c !== 'B') return p(col[c], ox + x, oy + y);
    // 셔츠를 풀어 입어 가운데로 흰 티가 보임
    if ((x === 7 || x === 8) && y >= 16) return p('#f4f4f4', ox + x, oy + y);
    p(plaid(x, y), ox + x, oy + y);
  }));
  // 왼팔: 어깨에서 그대로 이어져 내려오는 가는 소매 (몸통과는 검은 선으로 구분) + 손
  for (let y = oy + 16; y < oy + 24; y++) p(plaid(1, y - oy), ox + 1, y); // 바깥 테두리 자리까지 소매로 채움
  p(PAL.K, ox, oy + 16, 1, 12);                                  // 팔 바깥 1픽셀 검은 테두리
  p(PAL.K, ox + 1, oy + 15, 1, 1);                               // 어깨 모서리
  p(PAL.K, ox + 3, oy + 18, 1, 8);                               // 팔과 몸통 사이 선 (어깨 아래부터)
  p(PAL.K, ox + 1, oy + 24, 2, 1);                               // 소맷부리
  p(col.F, ox + 1, oy + 25, 2, 2);                               // 손
  p(PAL.K, ox + 1, oy + 27, 2, 1);
  // 확성기: 입 옆에서 오른쪽으로 점점 넓어지는 빨간 나팔 + 노란 테두리
  const cy = oy + 10, x0 = ox + 14, L = 13;
  for (let i = 0; i <= L; i++) {
    const h = Math.round(1 + i * 0.32);
    p(PAL.K, x0 + i, cy - h - 1, 1, h * 2 + 3);
  }
  for (let i = 0; i <= L; i++) {
    const h = Math.round(1 + i * 0.32);
    p('#e04848', x0 + i, cy - h, 1, h * 2 + 1);
    p('#ff9a8a', x0 + i, cy - h, 1, 1);                          // 윗면 반짝
  }
  const H = Math.round(1 + L * 0.32);
  p(PAL.K, x0 + L + 1, cy - H - 2, 3, H * 2 + 5);
  p('#ffcd75', x0 + L + 1, cy - H - 1, 2, H * 2 + 3);            // 나팔 끝 테두리
  // 손잡이와 손, 확성기를 든 팔
  p(PAL.K, x0 + 3, cy + 1, 3, 4); p('#5d275d', x0 + 4, cy + 2, 1, 2);   // 손잡이
  p(PAL.K, x0 - 2, cy + 4, 5, 6);                                          // 어깨에서 나온 체크 소매
  for (let sx = 0; sx < 3; sx++) for (let sy = 0; sy < 4; sy++) p(plaid(x0 - 1 + sx - ox, cy + 5 + sy - oy), x0 - 1 + sx, cy + 5 + sy);
  p(PAL.K, x0 + 2, cy + 3, 5, 5); p(col.F, x0 + 3, cy + 4, 3, 3);         // 손잡이를 쥔 손
  // 퍼져 나가는 소리 (노란 물결 세 줄)
  [[x0 + L + 6, 4], [x0 + L + 10, 6], [x0 + L + 14, 8]].forEach(([x, h], k) => {
    const c = k === 1 ? PAL.W : '#ffcd75';
    p(c, x, cy - h + 1, 1, h * 2 - 1);
    p(c, x - 1, cy - h, 1, 1); p(c, x - 1, cy + h, 1, 1);
  });
}

function renderList() {
  const ul = $('gameList');
  ul.innerHTML = '';
  for (const g of GAMES) {
    const li = document.createElement('li');
    li.className = 'game-card pixel-box' + (g.ready ? '' : ' locked');
    li.appendChild(makeIcon(g.id));
    li.insertAdjacentHTML('beforeend',
      `<span class="name">${g.name}</span>` +
      `<span class="best${g.ready && champs().includes(g.id) ? ' champ' : ''}" data-game="${g.id}">${g.ready ? bestText(g) : '준비 중'}</span>` +
      (g.isNew ? '<span class="badge new">NEW</span>' : ''));
    li.onclick = () => (g.ready ? openGame(g) : toast('곧 추가될 게임이에요'));
    ul.appendChild(li);
  }
  markChamps();
}
// 내가 1등인 게임은 '최고 N점' 양옆에 황금 트로피 (마지막으로 확인한 결과를 기억해 두었다가 바로 보여 주고, 순위를 다시 확인)
function bestText(g) {
  const t = `최고 ${fmt(g, getBest(g.id))}`;
  return champs().includes(g.id) ? `🏆 ${t} 🏆` : t;
}
// champs = { acct: 계정 이름, ids: [내가 1등인 게임들] } (다른 계정으로 바꾸면 무시)
const champs = () => { const c = store.get('champs', null); return c && c.acct && c.acct === store.get('acct') ? c.ids : []; };
let champToken = 0;
async function markChamps() {
  const acct = store.get('acct');
  const token = ++champToken;
  if (!acct || isTestName(acct)) return;
  try {
    const games = GAMES.filter((g) => g.ready);
    const boards = await Promise.all(games.map((g) => loadBoard(g.id)));
    if (token !== champToken || store.get('acct') !== acct) return;
    store.set('champs', { acct, ids: games.filter((g, i) => boards[i][0]?.key === acct).map((g) => g.id) });
    for (const g of games) {
      const el = document.querySelector(`#gameList .best[data-game="${g.id}"]`);
      if (el) { el.textContent = bestText(g); el.classList.toggle('champ', champs().includes(g.id)); }
    }
  } catch {}
}

// 닉네임
function refreshNick() {
  const nick = store.get('nick', '플레이어');
  $('nickBtn').textContent = (nick === GM ? '🎮 ' : '👤 ') + nick;
}
// 로그인 창: 이름 + 비밀번호 4자리. 처음 쓰는 이름이면 계정이 새로 만들어짐
// acct: 로그인한 계정 이름 (없으면 아직 로그인 전)
function askNick() {
  $('nickInput').value = store.get('nick', '');
  $('nickPw').value = '';
  $('nickMsg').textContent = '';
  $('nickClose').classList.toggle('hidden', !store.get('acct')); // 로그인 전에는 닫을 수 없음
  $('nickModal').classList.remove('hidden');
  setTimeout(() => $(store.get('nick') ? 'nickPw' : 'nickInput').focus(), 50);
}
$('nickBtn').onclick = askNick;
$('nickClose').onclick = () => $('nickModal').classList.add('hidden');
$('nickFind').onclick = () => { $('nickMsg').textContent = '개발자에게 문의하세요'; };

let nickBusy = false;
$('nickSave').onclick = async () => {
  if (nickBusy) return;
  nickBusy = true;
  $('nickMsg').textContent = '확인하는 중…';
  try {
    const { nick, created } = await login($('nickInput').value, $('nickPw').value.trim());
    // 로그인 전에 이 기기에서 세운 최고 기록은 처음 로그인한 계정으로 옮김
    const legacy = store.get('best', null);
    store.set('nick', nick);
    store.set('acct', nick);
    store.set('pin', $('nickPw').value.trim()); // 내 정보 화면에서 보여 주려고 기억
    if (legacy) {
      const b = store.get(bestKey(), {});
      for (const k in legacy) b[k] = Math.max(b[k] || 0, legacy[k]);
      store.set(bestKey(), b);
      try { localStorage.removeItem('best'); } catch {}
    }
    refreshNick();
    $('nickModal').classList.add('hidden');
    toast(created ? '새 계정을 만들었어요' : `${nick}님, 다시 오셨네요`);
    // 이 기기의 최고 기록을 함께 보는 순위에 올림
    GAMES.filter((g) => g.ready).forEach((g) => sendBest(g).catch(() => {}));
    pullBests();
    syncPlays();
    renderList();
    // 순위·내 정보 화면을 보고 있었다면 새 계정으로 다시 그림
    const tab = document.querySelector('.tab.active')?.dataset.tab;
    if (tab && tab !== 'home') showTab(tab);
  } catch (e) {
    const m = e?.message || '';
    $('nickMsg').textContent = /[가-힣]/.test(m) ? m : '인터넷 연결을 확인해 주세요';
  } finally {
    nickBusy = false;
  }
};
$('nickPw').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('nickSave').onclick(); });

// ---------- 아래 메뉴: 홈 · 순위 · 내 정보 ----------
const PANELS = { home: 'tabHome', rank: 'tabRank', me: 'tabMe' };
function showTab(name) {
  document.querySelectorAll('.tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === name));
  for (const [k, id] of Object.entries(PANELS)) $(id).classList.toggle('hidden', k !== name);
  if (name === 'home') renderList();
  if (name === 'rank') renderMyRanks();
  if (name === 'me') renderMe();
}
document.querySelectorAll('.tab').forEach((b) => { b.onclick = () => showTab(b.dataset.tab); });

// 판 수 (계정마다 따로)
// plays:{계정} 은 이 기기에서 한 판 수, otherPlays:{계정} 은 다른 기기(카톡 창·사파리·다른 휴대폰)에서 한 판 수
const playsKey = () => (store.get('acct') ? `plays:${store.get('acct')}` : 'plays');
const otherKey = () => `otherPlays:${store.get('acct')}`;
const myPlays = () => store.get(playsKey(), {});
// 화면에 보여 줄 판 수 = 이 기기 + 다른 기기
function getPlays() {
  const p = { ...myPlays() };
  if (store.get('acct')) for (const [k, n] of Object.entries(store.get(otherKey(), {}))) p[k] = (p[k] || 0) + n;
  return p;
}
function addPlay(id) { const p = myPlays(); p[id] = (p[id] || 0) + 1; store.set(playsKey(), p); syncPlays(); }
// 이 기기를 구분하는 번호 (판 수와 같은 곳에 저장되므로, 기록을 지우면 번호도 함께 새로 생김)
function deviceId() {
  let d = store.get('dev', null);
  if (!d) { d = Date.now().toString(36) + Math.random().toString(36).slice(2, 8); store.set('dev', d); }
  return d;
}
// 내 판 수를 인터넷에 올리고, 다른 기기 판 수를 받아 옴
function syncPlays() {
  const acct = store.get('acct');
  if (!acct) return;
  const dev = deviceId();
  savePlays(acct, dev, myPlays()).catch(() => {});
  loadOtherPlays(acct, dev).then((other) => {
    if (store.get('acct') !== acct) return; // 그사이 다른 계정으로 바꿨으면 무시
    store.set(otherKey(), other);
    if (document.querySelector('.tab.active')?.dataset.tab === 'me') renderMe();
  }).catch(() => {});
}

// 황금 트로피 (12x12 도트): 게임마다 1등 옆에 붙임
const TROPHY = [
  '.KKKKKKKKKK.',
  'KKYYYYYYYYKK',
  'KYKYWWYYYKYK',
  'KYKYWYYYYKYK',
  '.KKYYYYYYKK.',
  '...KYYYYK...',
  '....KYYK....',
  '....KOOK....',
  '...KKYYKK...',
  '..KYYYYYYK..',
  '..KOOOOOOK..',
  '..KKKKKKKK..',
];
function makeTrophy(cls) {
  const cv = document.createElement('canvas');
  cv.width = 12; cv.height = 12; cv.className = cls;
  const ctx = cv.getContext('2d');
  const col = { K: PAL.K, Y: '#ffd23c', O: '#d99a1e', W: '#fff6c4' };
  TROPHY.forEach((r, y) => [...r].forEach((c, x) => { if (c !== '.') { ctx.fillStyle = col[c]; ctx.fillRect(x, y, 1, 1); } }));
  return cv;
}

// 순위 탭: 게임마다 내가 몇 등인지 (전체 참가자 수, 1등은 황금 트로피로 장식)
let myRankToken = 0;
async function renderMyRanks() {
  const token = ++myRankToken;
  const acct = store.get('acct');
  const games = GAMES.filter((g) => g.ready);
  const ul = $('myRankList');
  // champ: { nick, score } (1등) / place: 오른쪽 큰 글씨 / first: 내가 1등
  const row = (g, place, placeSub, champ, first) => {
    const li = document.createElement('li');
    li.className = 'my-rank pixel-box' + (first ? ' first' : '');
    li.appendChild(makeIcon(g.id));
    const mid = document.createElement('div'); mid.className = 'mid';
    const nm = document.createElement('span'); nm.className = 'name'; nm.textContent = g.name;
    const sb = document.createElement('span');
    if (champ && typeof champ === 'object') {
      sb.className = 'champ';
      const lb = document.createElement('span'); lb.className = 'champ-lb'; lb.textContent = '1등';  // 트로피 대신 글자로 (트로피는 내가 1등일 때 오른쪽에만)
      sb.appendChild(lb);
      const who = document.createElement('span'); who.className = 'champ-name'; who.textContent = champ.nick;
      const pt = document.createElement('span'); pt.className = 'champ-pt'; pt.textContent = fmt(g, champ.score);
      sb.append(who, pt);
    } else { sb.className = 'sub'; sb.textContent = champ || ''; }
    mid.append(nm, sb);
    const pl = document.createElement('div'); pl.className = 'place';
    if (first) pl.appendChild(makeTrophy('trophy big'));
    const b = document.createElement('b'); b.textContent = place; if (!/등/.test(place)) b.className = 'none';
    const ps = document.createElement('span'); ps.textContent = placeSub;
    pl.append(b, ps);
    li.append(mid, pl);
    li.onclick = () => showRank(g);
    return li;
  };
  ul.innerHTML = '';
  games.forEach((g) => ul.appendChild(row(g, '…', '', `내 최고 ${fmt(g, getBest(g.id))}`)));
  if (!acct) { $('myRankNote').textContent = '로그인하면 모두가 함께 보는 순위에서 내 등수를 볼 수 있어요'; return; }
  $('myRankNote').textContent = isTestName(acct) ? '시험용 계정은 순위에 올라가지 않아요' : '게임을 누르면 전체 순위를 볼 수 있어요';
  try {
    await Promise.all(games.map((g) => sendBest(g).catch(() => {})));
    const boards = await Promise.all(games.map((g) => loadBoard(g.id)));
    if (token !== myRankToken) return;
    ul.innerHTML = '';
    games.forEach((g, i) => {
      const list = boards[i];
      const at = list.findIndex((r) => r.key === acct);
      const champ = list[0] || '아직 아무도 기록이 없어요';
      if (at < 0) ul.appendChild(row(g, '기록 없음', `참가 ${list.length}명`, champ));
      else ul.appendChild(row(g, `${at + 1}등`, `${list.length}명 중 · ${fmt(g, list[at].score)}`, champ, at === 0));
    });
  } catch {
    if (token === myRankToken) $('myRankNote').textContent = '인터넷 연결이 안 돼 순위를 불러오지 못했어요';
  }
}

// 내 정보 탭: 아이디 · 가입일 · 판 수 · 게임별 기록 · 설정 · 로그인/로그아웃
function drawAvatar() {
  const ctx = $('meAvatar').getContext('2d');
  ctx.clearRect(0, 0, 16, 16);
  const rows = [
    '................',
    '.....KKKKKK.....',
    '....KHHHHHHK....',
    '...KHHHHHHHHK...',
    '...KHFFFFFFHK...',
    '...KFFKFFKFFK...',
    '...KFFKFFKFFK...',
    '...KPFFFFFFPK...',
    '....KFFKKFFK....',
    '.....KKFFKK.....',
    '...KKBBWWBBKK...',
    '..KBBBBWWBBBBK..',
    '..KBBBBBBBBBBK..',
    '..KBBBBBBBBBBK..',
    '..KKKKKKKKKKKK..',
    '................',
  ];
  const col = { K: PAL.K, H: '#2b2d3a', F: '#f1c9a5', P: PAL.P, B: PAL.B, W: PAL.W };
  rows.forEach((r, y) => [...r].forEach((c, x) => { if (c !== '.') { ctx.fillStyle = col[c]; ctx.fillRect(x, y, 1, 1); } }));
}
let meToken = 0;
async function renderMe() {
  const token = ++meToken;
  const acct = store.get('acct');
  drawAvatar();
  $('meName').textContent = acct || '로그인 전';
  $('meKind').textContent = !acct ? '로그인하면 기록이 계정에 저장돼요' : acct === GM ? '🎮 운영자 계정' : isTestName(acct) ? '시험용 계정 (순위에 안 올라가요)' : '일반 계정';
  $('meId').textContent = acct || '-';
  $('meJoined').textContent = acct ? '불러오는 중…' : '-';
  const pin = acct && store.get('pin', null);
  $('mePin').textContent = !acct ? '-' : pin || '불러오는 중…';
  const plays = getPlays();
  $('mePlays').textContent = `${Object.values(plays).reduce((a, b) => a + b, 0)}판`;
  const body = $('meGames').tBodies[0];
  body.innerHTML = '';
  for (const g of GAMES.filter((x) => x.ready)) {
    const tr = body.insertRow();
    tr.insertCell().textContent = g.name;
    tr.insertCell().textContent = `${fmt(g, getBest(g.id))} · ${plays[g.id] || 0}판`;
  }
  $('optSound').checked = getSound();
  $('optVibe').checked = getVibe();
  $('optBgm').checked = bgm.isOn();
  showVol('Bgm', bgm.getVol(), bgm.isOn());
  showVol('Sfx', getSfxVol(), getSound());
  $('meLogout').classList.toggle('hidden', !acct);
  $('meSwitch').textContent = acct ? '다른 계정으로 로그인' : '로그인';
  if (!acct) return;
  try {
    const info = await loadAccount(acct);
    if (token !== meToken) return;
    $('meJoined').textContent = info?.at ? new Date(info.at).toLocaleDateString('ko-KR') : '-';
  } catch {
    if (token === meToken) $('meJoined').textContent = '인터넷 연결 확인';
  }
  // 예전에 로그인해서 이 기기에 비밀번호가 없으면, 로그인 기록에서 한 번 읽어 와 기억
  if (!pin) {
    let p = null;
    try { p = await loadMyPin(); } catch {}
    if (token !== meToken) return;
    if (p) store.set('pin', p);
    $('mePin').textContent = p || '다시 로그인하면 보여요';
  }
}
// 볼륨 막대: 0~100 으로 보여 주고, 꺼져 있으면 흐리게
function showVol(kind, v, enabled) {
  $(`vol${kind}`).value = Math.round(v * 100);
  $(`vol${kind}Text`).textContent = Math.round(v * 100);
  $(`vol${kind}`).closest('.slider').classList.toggle('off', !enabled);
}
$('optBgm').onchange = (e) => { unlockSound(); bgm.setOn(e.target.checked); showVol('Bgm', bgm.getVol(), e.target.checked); };
$('volBgm').oninput = (e) => { const v = e.target.value / 100; bgm.setVol(v); $('volBgmText').textContent = e.target.value; };
$('volSfx').oninput = (e) => { const v = e.target.value / 100; setSfxVol(v); $('volSfxText').textContent = e.target.value; };
$('volSfx').onchange = () => { unlockSound(); sfx.level(); }; // 손을 떼면 바뀐 크기로 한 번 들려줌
$('optSound').onchange = (e) => { setSound(e.target.checked); unlockSound(); showVol('Sfx', getSfxVol(), e.target.checked); if (e.target.checked) sfx.level(); };
$('optVibe').onchange = (e) => { setVibe(e.target.checked); if (e.target.checked) buzz(40); };
$('meSwitch').onclick = askNick;
$('meLogout').onclick = () => {
  if (!confirm('로그아웃할까요? 이 기기의 기록은 계정에 그대로 남아 있어요.')) return;
  try { localStorage.removeItem('acct'); localStorage.removeItem('nick'); localStorage.removeItem('pin'); } catch {}
  refreshNick();
  showTab('home');
  toast('로그아웃했어요');
  askNick();
};

// 게임 화면
let current = null;
const canvas = $('gameCanvas');
canvas.width = W; canvas.height = H;

// 휴대폰 화면 크기에 맞춰 도트가 깨지지 않게 확대
function fitCanvas() {
  // res: 화면을 몇 배 촘촘하게 그리는지 (확대 배율은 원래 크기 기준으로 계산)
  const r = +canvas.dataset.res || 1;
  const cw = canvas.width / r, ch = canvas.height / r;
  // 큰 캔버스(예: 붕어빵 1080×1920)가 화면 칸을 먼저 늘리지 않게, 잴 때는 잠시 0으로
  canvas.style.width = canvas.style.height = '0px';
  let fit;
  if ($('play').classList.contains('with-pad')) {
    // 게임기 화면: 가로폭에 맞추되 조작부 자리를 남겨 둠
    const bezel = document.querySelector('.screen-bezel');
    fit = Math.min((bezel.clientWidth - 16) / cw, (window.innerHeight * 0.42) / ch);
  } else {
    const st = $('stage');
    fit = Math.min(st.clientWidth / cw, st.clientHeight / ch);
  }
  const scale = fit >= 2 ? Math.floor(fit) : fit;
  canvas.style.width = cw * scale + 'px';
  canvas.style.height = ch * scale + 'px';
}
window.addEventListener('resize', fitCanvas);

// subs: 아래에 함께 보여 줄 보조 버튼 [{ label, onClick, keep }] (keep: 눌러도 안내창을 닫지 않음)
// btn 이 비어 있으면 큰 버튼을 숨김
// rows: 결과 내역 표 [[항목, 값], ...] (없으면 표를 숨김)
function showOverlay(title, text, btn, onClick, subs = [], rows = null) {
  $('ovTitle').textContent = title;
  $('ovText').textContent = text;
  const table = $('ovRows'), body = table.tBodies[0];
  body.innerHTML = '';
  for (const [label, value] of rows || []) {
    const tr = body.insertRow();
    tr.insertCell().textContent = label;
    tr.insertCell().textContent = value;
  }
  table.classList.toggle('hidden', !rows?.length);
  $('ovBtn').classList.toggle('hidden', !btn);
  $('ovBtn').textContent = btn || '';
  $('ovBtn').onclick = () => { $('overlay').classList.add('hidden'); onClick(); };
  const row = $('ovSub');
  row.innerHTML = '';
  for (const sb of subs) {
    const b = document.createElement('button');
    b.className = 'btn btn-sub';
    b.textContent = sb.label;
    b.onclick = () => { if (!sb.keep) $('overlay').classList.add('hidden'); sb.onClick(); };
    row.appendChild(b);
  }
  row.classList.toggle('hidden', !subs.length);
  $('overlay').classList.remove('hidden');
}
const exitSub = { label: '나가기', onClick: () => $('backBtn').onclick() };

// 순위 창
// 순위 목록 그리기. isMe(r): 내 기록 줄인지
function drawRankList(g, list, isMe, emptyText = '아직 기록이 없어요') {
  const ol = $('rankList');
  ol.innerHTML = '';
  if (!list.length) {
    const li = document.createElement('li');
    li.className = 'empty';
    li.textContent = emptyText;
    ol.appendChild(li);
  }
  list.forEach((r, i) => {
    const li = document.createElement('li');
    if (isMe(r)) li.className = 'me';
    const no = document.createElement('span'); no.className = 'no'; no.textContent = i + 1;
    const who = document.createElement('span'); who.className = r.nick === GM ? 'who gm' : 'who'; who.textContent = r.nick;
    const pt = document.createElement('span'); pt.className = 'pt'; pt.textContent = fmt(g, r.score);
    li.append(no, who, pt);
    ol.appendChild(li);
  });
}

// 기록 올리기 (실패해도 게임에는 영향 없음, 다음에 순위를 열 때 다시 올림)
const sendBest = (g) => {
  const best = getBest(g.id), acct = store.get('acct');
  if (!acct) return Promise.reject(new Error('로그인 전'));
  return best > 0 ? submitScore(g.id, acct, best) : Promise.resolve();
};

// 순위 창: 모두가 함께 보는 순위 (한 사람당 최고 기록 1개). 인터넷이 안 되면 이 기기 기록을 보여 줌
let rankToken = 0;
async function showRank(g, highlightAt) {
  const token = ++rankToken;
  $('rankTitle').textContent = `${g.name} 순위`;
  $('rankNote').textContent = '모두가 함께 보는 순위예요 · 한 사람당 최고 기록 1개';
  drawRankList(g, [], () => false, '불러오는 중…');
  $('rankModal').classList.remove('hidden');
  try {
    await sendBest(g); // 이 기기의 최고 기록이 아직 안 올라갔으면 올림
    const list = await loadRanking(g.id, store.get('acct'));
    if (token !== rankToken) return;
    drawRankList(g, list, (r) => r.me);
    if (isTestName(store.get('acct'))) $('rankNote').textContent = '시험용 계정은 순위에 올라가지 않아요';
  } catch {
    if (token !== rankToken) return;
    $('rankNote').textContent = store.get('acct') ? '인터넷 연결이 안 돼 이 기기 기록만 보여요' : '로그인하면 함께 보는 순위에 올라가요';
    drawRankList(g, store.get('records', {})[g.id] || [], (r) => r.at === highlightAt);
  }
}
$('rankClose').onclick = () => $('rankModal').classList.add('hidden');

function openGame(g) {
  bgm.play(g.id); // 게임마다 다른 배경음
  $('home').classList.remove('active');
  $('play').classList.add('active');
  $('playTitle').textContent = g.name;
  $('playScore').textContent = '0';
  const [cw, ch] = g.size || [W, H];
  const res = g.res || 1;
  canvas.dataset.res = res;
  canvas.width = cw * res; canvas.height = ch * res;
  $('play').classList.toggle('with-pad', !!g.pad);
  document.body.classList.toggle('landscape', !!g.landscape);
  $('padLegend').textContent = g.legend || '';
  resetPad();
  fitCanvas();

  current?.stop();
  current = withMusic(g, g.create(canvas, {
    onScore: (s) => { $('playScore').textContent = g.unit ? fmt(g, s) : s; },
    // meta.title: 게임이 정한 제목 (예: 격투의 '승리!', '패배'), meta.detail: 결과 창에 덧붙일 글
    // meta.rows: 결과 내역 표 [[항목, 값], ...]
    onGameOver: (s, meta = {}) => {
      addPlay(g.id);
      const best = getBest(g.id);
      const isBest = s > best;
      if (isBest) setBest(g.id, s);
      bgm.fadeOut(); // 배경음은 서서히 줄어들고
      if (!meta.quiet) sfx.gameOver(meta.title === '승리!'); // 게임 끝 소리로 마무리 (격투 승리만 밝게). quiet: 게임이 이미 끝 소리를 냄
      const at = addRecord(g.id, s);
      if (isBest) sendBest(g).catch(() => {}); // 최고 기록이면 함께 보는 순위에 올림
      showOverlay(meta.title || (isBest ? '최고 기록!' : '게임 끝'),
        `${g.unit === '원' ? '번 돈' : '점수'} ${fmt(g, s)}\n최고 ${fmt(g, Math.max(s, best))}` + (meta.detail ? `\n\n${meta.detail}` : ''),
        '다시 하기', () => current.start(),
        [{ label: '순위 보기', onClick: () => showRank(g, at), keep: true }, exitSub], meta.rows);
    },
  }));
  const subs = g.pvp ? [{ label: '친구와 대전', onClick: () => openLobby(g) }] : [];
  showOverlay(g.name, g.help, g.pvp ? 'CPU와 대전' : '시작', () => current.start(), subs);
}

// 게임이 (다시) 시작될 때마다 그 게임 배경음을 처음부터 틂 (게임이 끝나면 배경음은 서서히 꺼져 있으므로)
function withMusic(g, game) {
  const start = game.start.bind(game);
  game.start = (...a) => { bgm.play(g.id); return start(...a); };
  return game;
}

// ---------- 일시정지 (모든 게임 공통) ----------
// 게임들은 모두 requestAnimationFrame 으로 한 장면씩 그리므로, 멈춘 동안에는 다음 장면 예약을
// 잠시 모아 두었다가 계속할 때 다시 걸어 줌. 게임은 한 장면 시간을 최대 0.05초로 자르므로
// 멈췄던 시간만큼 한꺼번에 흘러가지 않음
let paused = false;
const pendingFrames = new Map();
let fakeFrameId = 0;
const rawRaf = window.requestAnimationFrame.bind(window);
const rawCancel = window.cancelAnimationFrame.bind(window);
window.requestAnimationFrame = (cb) => {
  if (!paused) return rawRaf(cb);
  const id = --fakeFrameId;
  pendingFrames.set(id, cb);
  return id;
};
window.cancelAnimationFrame = (id) => (id < 0 ? pendingFrames.delete(id) : rawCancel(id));

// 지금 멈출 수 있나: 게임 화면에서 진행 중 (안내창이 떠 있지 않음) · 온라인 대전은 상대가 있어서 안 됨
const canPause = () => current && !room && !paused && $('play').classList.contains('active') && $('overlay').classList.contains('hidden');
function clearPause() { paused = false; pendingFrames.clear(); }
function pauseGame() {
  if (!canPause()) return;
  paused = true;
  bgm.stop();
  showOverlay('일시정지', '잠깐 쉬어 가요', '계속하기', resumeGame, [
    { label: '처음부터', onClick: () => { clearPause(); bgm.wake(); current.start(); } },
    exitSub,
  ]);
}
function resumeGame() {
  paused = false;
  bgm.wake();
  const cbs = [...pendingFrames.values()];
  pendingFrames.clear();
  cbs.forEach((cb) => rawRaf(cb));
}
$('pauseBtn').onclick = () => {
  if (room) return toast('친구와 대전 중에는 멈출 수 없어요');
  pauseGame();
};
// 다른 앱으로 넘어가거나 화면이 꺼지면 자동으로 멈춤 (배경음도 끔, 돌아오면 홈 화면에선 다시 틂)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { pauseGame(); bgm.stop(); } else if (!paused) bgm.wake();
});
// 휴대폰은 화면을 한 번 눌러야 소리를 낼 수 있어서, 처음 누를 때 소리를 켜고 배경음을 시작
['pointerdown', 'keydown'].forEach((ev) => document.addEventListener(ev, () => { unlockSound(); if (!paused) bgm.wake(); }, { capture: true }));
window.addEventListener('keydown', (e) => { if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') pauseGame(); });

$('backBtn').onclick = () => {
  clearPause();
  leaveRoom();
  bgm.play('home');
  current?.stop();
  current = null;
  $('overlay').classList.add('hidden');
  $('play').classList.remove('active');
  document.body.classList.remove('landscape');
  $('home').classList.add('active');
  renderList();
};

// ---------- 친구와 대전 (온라인) ----------
let room = null;       // 지금 들어가 있는 방
let lobbyBusy = false;

function leaveRoom() {
  if (!room) return;
  room.leave();
  room = null;
}

function lobbyView(waiting, msg = '') {
  $('pvpMenu').classList.toggle('hidden', waiting);
  $('pvpWait').classList.toggle('hidden', !waiting);
  $('pvpMsg').textContent = msg;
}

function openLobby(g) {
  if (!store.get('acct')) { openGame(g); return askNick(); } // 친구와 대전은 로그인해야 할 수 있음
  lobbyView(false);
  $('pvpWait').querySelector('.ov-text').textContent = '친구에게 방 번호를 알려 주세요.\n상대를 기다리는 중…';
  $('pvpCode').value = '';
  $('pvpModal').classList.remove('hidden');

  const nick = () => store.get('nick', '플레이어');
  const run = async (job, waitingText) => {
    if (lobbyBusy) return;
    lobbyBusy = true;
    $('pvpMsg').textContent = waitingText;
    try { await job(); } catch (e) {
      leaveRoom();
      const m = String(e?.code || e?.message || '');
      lobbyView(false,
        /permission/i.test(m) ? '접속 권한이 없어요. 관리자에게 알려 주세요.'
        : m.startsWith('auth/') ? '로그인 설정을 확인해 주세요'
        : /[가-힣]/.test(m) ? m : '연결하지 못했어요. 인터넷을 확인해 주세요.');
    }
    lobbyBusy = false;
  };

  $('pvpCreate').onclick = () => run(async () => {
    room = await createRoom(nick());
    $('pvpRoomCode').textContent = room.code;
    lobbyView(true);
    const r = room;
    // 친구가 들어오면 바로 시작
    r.onOpponent((op) => { if (room === r && op && !r.started) { r.started = true; startPvp(g, r, [nick(), op.nick]); } });
  }, '연결하는 중…');

  $('pvpJoin').onclick = () => {
    const code = $('pvpCode').value.trim();
    if (!/^\d{4}$/.test(code)) return lobbyView(false, '4자리 숫자를 입력해 주세요');
    run(async () => {
      room = await joinRoom(code, nick());
      const r = room;
      let hostNick = '';
      r.onOpponent((op) => { if (op) hostNick = op.nick; });
      // 방장이 경기를 시작하면 따라 시작
      r.onRound((n) => {
        if (room !== r || !n) return;
        if (!r.started) { r.started = true; startPvp(g, r, [hostNick || '방장', nick()]); }
        else if (n !== r.round) { r.round = n; $('overlay').classList.add('hidden'); current.start(); }
      });
      lobbyView(true, '');
      $('pvpRoomCode').textContent = code;
      $('pvpWait').querySelector('.ov-text').textContent = '방장이 시작하기를 기다리는 중…';
    }, '들어가는 중…');
  };

  $('pvpCancel').onclick = () => {
    leaveRoom();
    $('pvpModal').classList.add('hidden');
    openGame(g); // 처음 안내창으로 돌아감
  };
}

// 온라인 대전 시작: names [왼쪽(방장), 오른쪽(들어온 사람)]
function startPvp(g, r, names) {
  $('pvpModal').classList.add('hidden');
  $('overlay').classList.add('hidden');
  $('playScore').textContent = '';
  resetPad();
  current?.stop();
  r.round = 1;
  current = withMusic(g, g.create(canvas, {
    net: r, names,
    onScore: () => {},
    onGameOver: (_, meta) => {
      if (room !== r) return;
      bgm.fadeOut();
      sfx.gameOver(meta.title === '승리!');
      showOverlay(meta.title, `${names[0]} vs ${names[1]}`, '다시 하기', () => {
        // 둘 다 '다시 하기'를 누르면 새 경기
        r.ready(r.round + 1);
        showOverlay('다시 하기', '상대를 기다리는 중…', '', () => {}, [exitSub]);
      }, [exitSub]);
    },
  }));

  // 대전 끝내기 (상대가 나갔거나 오래 연결이 끊김)
  let lostTimer = null;
  const endMatch = (text) => {
    if (room !== r) return;
    clearTimeout(lostTimer);
    current?.stop();
    room = null;
    r.leave();
    showOverlay('대전 끝', text, '확인', () => openGame(g));
  };

  // 상대가 '나가기'를 누르면 바로 끝
  r.onOpponent((op) => { if (!op) endMatch('상대가 나갔어요'); });

  // 상대 연결이 잠깐 끊기면 20초까지 기다려 줌 (데이터가 잠깐 흔들리거나 다른 앱을 잠깐 봐도 튕기지 않게)
  r.onFoeOnline((on) => {
    if (room !== r) return;
    if (on === false && !lostTimer) {
      toast('상대 연결이 불안정해요. 기다리는 중…', 4000);
      lostTimer = setTimeout(() => endMatch('상대 연결이 끊겼어요'), 20000);
    } else if (on === true && lostTimer) {
      clearTimeout(lostTimer);
      lostTimer = null;
      toast('상대가 다시 연결됐어요');
    }
  });

  if (r.role === 'host') {
    r.setRound(1);
    r.onReady((rd) => {
      const next = r.round + 1;
      if (room === r && rd.host === next && rd.guest === next) {
        r.round = next;
        r.setRound(next);
        $('overlay').classList.add('hidden');
        current.start();
      }
    });
  }
  current.start();
}

// 사파리에서 두 번 누르기·두 손가락으로 확대되는 것 막기
['gesturestart', 'gesturechange', 'dblclick'].forEach((ev) =>
  document.addEventListener(ev, (e) => e.preventDefault(), { passive: false }));

// 시작
initPad();
bgm.play('home'); // 화면을 처음 누르는 순간부터 메인 화면 배경음
drawHero();
renderList();
refreshNick();
pullBests(); // 앱을 열 때마다 인터넷의 내 최고 기록과 맞춤
syncPlays(); // 판 수도 다른 기기와 맞춤
if (!store.get('acct')) askNick(); // 로그인 전이면 로그인 창부터
