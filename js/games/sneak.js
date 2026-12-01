// 나는야 월급루팡: 회사 막내 사원이 등 뒤 팀장님 눈치를 보며 몰래 DS 게임을 함
//  - 나와 대머리 팀장님은 등을 맞대고 앞뒤로 앉아 있음
//  - 팀장님은 직접 안 보이고, 모니터 위에 세워 둔 거울로 등 뒤 팀장님을 살핌
//  - 팀장님이 의심스러우면 의자를 뒤로 돌려 내 화면을 감시함
//  - 게임 화면을 보고 있는 시간만큼 점수가 오름
//  - [Alt+Tab] 을 꾹 누르고 있는 동안만 모니터가 코드 작업 화면, 손을 떼면 다시 게임 화면
//  - 팀장님이 "흠..." 하고 움찔한 뒤 휙 뒤돌아 쳐다봄 → 쳐다보는 동안 손을 떼고 있으면 들킴
//    (움찔만 하고 안 돌아보는 속임수도 있음, 시간이 갈수록 움찔하는 시간이 짧아짐)
//  - 들키면 인사평가 -1점 (총 5점 = 목숨 5개), 0점이 되면 해고 엔딩
//  - 게임 화면으로 돌아올 때마다 모니터 속 게임이 바뀜 (별똥별 · 두더지 · 펭귄 · 격투)
import { sfx, buzz, unlockSound } from '../sfx.js';
import { bgm } from '../bgm.js';

const W = 180;
const H = 320;
const LIVES = 5;

// ---------- 화면 배치 ----------
const HUD_H = 20;
const DESK_Y = 234;                                      // 내 책상 윗면이 시작하는 높이
const MON = { x: 12, y: 160, w: 100, h: 66 };            // 내 모니터 테두리 (책상 왼쪽)
const SCR = { x: 16, y: 164, w: 92, h: 56 };             // 내 모니터 화면
const MIRROR = { x: 126, y: 168, w: 46, h: 56 };         // 책상 오른쪽 탁상 거울 (등 뒤 팀장님이 비침)
const BOSS_X = 149;                                      // 거울 속 팀장님 가운데
const BOSS_TOP = 184;                                    // 거울 속 팀장님 머리 꼭대기 (얼굴이 거울 가운데 오게, 상체는 어깨·가슴만)
const BOSS_SC = 2;                                       // 거울 속 팀장님 칸 크기(px)
const CHAIR = { x: 133, y: 205, w: 32, h: 22 };          // 거울 속 팀장님 의자 등받이
const WALL_Y = 62;                                       // 뒤쪽 벽과 바닥 경계
const KEYS = { x: 132, y: 290, h: 22 };                  // 책상 위 [Alt][Tab] 키
const GAUGE_MAX = 5;                                     // 아슬아슬 5번이면 피버
const AIM_T = 1.6;                                       // 동료가 버럭 하며 독침 대롱을 겨누는 시간
const RANT_T = 1.1;                                      // 그중 '빌어먹을 회사!' 외치는 시간
const FLY_T = 0.62;                                      // 독침이 날아가는 시간 (내 쪽으로 → 사라짐 → 거울 속에 나타남)
const FLY_OUT = 0.38, FLY_IN = 0.5;                      // 화면 밖으로 사라지는 때, 거울에 나타나는 때 (비율)
const FEVER_TIME = 8;                                    // 팀장님이 기절해 있는 시간 (점수 2배)

const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, t) => a + (b - a) * t;

// ---------- 그림 ----------
const COL = {
  K: '#0d0e18', W: '#f4f4f4', H: '#2b2d3a', h: '#454a5e', F: '#f1c9a5', f: '#d9a882',
  M: '#2b2d3a', R: '#c0392b', N: '#3d4457', n: '#262a36', B: '#5b8fd6', b: '#4672b0',
  L: '#e74c3c', P: '#ff77a8', Y: '#ffcd75', A: '#ff8f7a', O: '#ef7d57', G: '#38b764', D: '#8a5a3c',
  C: '#f2e6dc', X: '#c8955f', x: '#e0b07a', // 흰 셔츠, 짐 상자
  q: '#4a4f60',                              // 동료 의자
  U: '#24252d', u: '#6e7280', V: '#d9dce3', Z: '#16171d', // 개발자 체크셔츠 (검정 바탕 · 회색 줄 · 흰 교차 · 그늘)
  j: '#3e4048', g: '#b8bcc6',                              // 통 넓은 짙은 회색 청바지, 회색 운동화
};
// 검정 체크무늬: 4칸마다 회색 가로·세로 줄, 줄이 겹치는 곳은 하얗게. edge 면 가장자리 그늘
const plaid = (x, y, edge) => {
  const lx = Math.floor(x) % 4 === 0, ly = Math.floor(y) % 4 === 0;
  if (lx && ly) return 'V';
  if (lx || ly) return 'u';
  return edge ? 'Z' : 'U';
};

// 모양으로 도트를 찍고 바깥에 테두리를 두르는 도우미. paint(칸 가운데 x, y) → 글자 또는 '.'
function shapeSprite(GW, GH, paint) {
  const g = Array.from({ length: GH }, (_, y) => Array.from({ length: GW }, (_, x) => paint(x + 0.5, y + 0.5)));
  const out = g.map((r) => r.slice());
  const on = (x, y) => g[y]?.[x] !== undefined && g[y][x] !== '.';
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
    if (!on(x, y) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => on(x + dx, y + dy))) out[y][x] = 'K';
  }
  return out.map((r) => r.join(''));
}

// 나 (뒷모습): 뒤통수, 귀, 목, 어두운 체크셔츠 어깨, 안에 입은 흰 티. 34x24 칸을 칸당 2px 로
const ME = shapeSprite(34, 24, (X, Y) => {
  const head = ((X - 17) / 7.6) ** 2 + ((Y - 8.2) / 8) ** 2 <= 1;
  const earL = ((X - 9.2) / 1.4) ** 2 + ((Y - 9) / 2.1) ** 2 <= 1;
  const earR = ((X - 24.8) / 1.4) ** 2 + ((Y - 9) / 2.1) ** 2 <= 1;
  if (head) return ((X - 14) ** 2 + (Y - 3.5) ** 2 < 5) ? 'h' : 'H';
  if (earL || earR) return 'F';
  if (Y > 14.5 && Y < 18.5 && Math.abs(X - 17) < 3.6) return 'F';               // 목
  if (Y > 17.5) {
    const w = Math.min(16.6, 8.6 + (Y - 17.5) * 2.4);
    const d = Math.abs(X - 17);
    if (d > w) return '.';
    if (Y < 19.6 && d < 5.2) return 'W';                                       // 깃
    return plaid(X, Y, d > w - 2);
  }
  return '.';
});

// 팀장님 (16칸 너비). 머리~가슴까지만 (아래는 의자 등받이에 가려짐)
// 돌아앉으면 의자에 안 가려지므로 양복 상체를 거울 아래 끝 너머까지 이어 그림 (넥타이는 끝까지)
// 양팔: 어깨 아래로 몸통 양옆(1~2칸 · 13~14칸)이 팔. 몸통보다 한 톤 어두운 색(n)에 3칸 · 12칸의 검은 선이 경계.
// 팔꿈치를 굽혀 팔걸이에 손을 얹은 자세라, 하얀 소매와 손이 가슴 높이에 와서 작은 거울 안에서도 보임
// 넥타이는 정장 안: 가슴의 V자 틈으로만 셔츠와 넥타이가 보이고, 그 아래는 단추를 채운 정장 앞섶(이음선 + 단추 2개)
const SUIT = '...KNNNNNNNNK...';
const BOSS_BODY = [
  '..KKNWWRRWWNKK..',
  '.KNNNWWRRWWNNNK.',
  'KnNNNNWRRWNNNNnK',
  'KnnKNNWRRWNNKnnK', // V자 틈이 좁아짐
  'KnnKNNNRRNNNKnnK',
  'KnnKNNNKKNNNKnnK', // 양쪽 깃이 만나며 넥타이가 정장 안으로
  'KWWKNNNNKNNNKWWK', // 셔츠 소매 · 앞섶 이음선
  'KFFKNNNWKNNNKFFK', // 손 · 단추
  'KFFKNNNNKNNNKFFK',
  '.KKKNNNWKNNNKKK.', // 단추
  ...Array(9).fill(SUIT),
];
const BOSS_UP = 0; // 날 보거나 의자를 돌릴 때 위아래로 옮길 칸 (지금은 얼굴을 거울 가운데에 두어 옮기지 않음)
const BOSS_BACK_BODY = [
  '..KKNWWWWWWNKK..',
  '.KNNNNNNNNNNNNK.',
  'KNNNNNNNNNNNNNNK',
  'KnnKNNNNNNNNKnnK', // 등 뒤에서 본 양팔 (한 톤 어둡게) + 경계선
  'KnnKNNNNNNNNKnnK',
  'KnnKNNNNNNNNKnnK',
  'KnnKNNNNNNNNKnnK',
  'KnnKNNNNNNNNKnnK',
  'KnnKNNNNNNNNKnnK',
  'KKKKKKKKKKKKKKKK',
  'KnnnnnnnnnnnnnnK',
  'KnnnnnnnnnnnnnnK',
];
// 팀장님은 대머리: 반짝이는 민머리(W 반짝임) + 귀 옆·뒤통수 아래에만 말굽 모양으로 남은 머리카락
// 뒷모습 (일하는 중)
const BOSS_BACK = [
  '.....KKKKKK.....',
  '...KKFFFFFFKK...',
  '..KFWWFFFFFFFK..',
  '..KFWFFFFFFFFK..',
  '..KFFFFFFFFFFK..',
  '.KFKFFFFFFFFKFK.',
  '.KFKFFFFFFFFKFK.',
  '..KKHFFFFFFHKK..',
  '...KHHHHHHHHK...',
  '...KHHHHHHHHK...',
  '....KKFFFFKK....',
  '.....KFFFFK.....',
  ...BOSS_BACK_BODY,
];
// 옆모습: 의자를 돌리는 중 (안경 낀 옆얼굴)
const BOSS_SIDE = [
  '.....KKKKKK.....',
  '...KKFFFFFFKK...',
  '..KFWWFFFFFFK...',
  '..KFFWFFFFFFK...',
  '..KFFFFFFFFFFK..',
  '.KFKHHFKKKKFFK..',
  '.KFKHHFKWWKFFFK.',
  '..KKHHFKKKKFFK..',
  '...KHHFFFFFFK...',
  '...KHFFFMMMMK...',
  '....KKFFFFKK....',
  '.....KFFFFK.....',
  '..KKNWWWRRWNKK..',
  ...BOSS_BACK_BODY.slice(1, 6),
  'KWWKNNNNNNNNKWWK', // 소매와 손 (앞모습과 같은 높이)
  'KFFKNNNNNNNNKFFK',
  'KFFKNNNNNNNNKFFK',
  '.KKKNNNNNNNNKKK.',
  ...Array(9).fill(SUIT),
];
// 고개만 옆으로 휙 돌림 (의자는 그대로, 페이크)
const BOSS_PEEK = [...BOSS_SIDE.slice(0, 12), ...BOSS_BACK_BODY];
// 앞모습 (뒤돌아 날 쳐다봄) — 표정마다 눈썹·안경알·입 줄만 바꿈
const BOSS_FACE = {
  look:  { brow: '..KFKKFFFFKKFK..', lens: 'WKW', mouth: '..KFFFKKKKFFFK..' }, // 빤히 쳐다봄
  angry: { brow: '..KFFKKFFKKFFK..', lens: 'WKW', mouth: '..KFFKRRRRKFFK..' }, // 버럭
};
function bossFront(face) {
  const f = BOSS_FACE[face];
  return [
    '.....KKKKKK.....',
    '...KKFFWWFFKK...',
    '..KFFFWFFFFFFK..',
    '..KHFFFFFFFFHK..',
    f.brow,
    '..KFKKKFFKKKFK..',
    `.KFK${f.lens}KK${f.lens}KFK.`,
    '..KFKKKFFKKKFK..',
    '..KFFFFfFFFFFK..',
    '..KFFMMMMMMFFK..',
    f.mouth,
    '...KFFFFFFFFK...',
    ...BOSS_BODY,
  ];
}
// 독침 맞고 기절: 고개가 앞으로 툭 떨어지며 한쪽으로 꺾임 (눈 감고 입 벌리고 침 주르륵, 안경은 벗겨짐)
// 얼굴을 앞모습 좌표로 칠한 뒤, 턱 밑(목)을 축으로 tilt 만큼 돌리고 droop 칸만큼 아래로 내려 몸 위에 겹쳐 그림
function bossHeadPaint(x, y) {
  const inEll = (cx, cy, rx, ry) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;
  if (!inEll(8, 6, 5.4, 5.9)) {
    if (inEll(2.5, 6.6, 1, 1.5) || inEll(13.5, 6.6, 1, 1.5)) return 'F';   // 귀
    return null;
  }
  if (Math.abs(x - 8) > 4.2 && y > 3.2 && y < 8.4) return 'H';             // 옆머리
  if (inEll(6.2, 2, 1.3, 0.9)) return 'W';                                  // 민머리 반짝
  if (Math.abs(y - 6.9) < 0.5 && (Math.abs(x - 5.4) < 1.5 || Math.abs(x - 10.6) < 1.5)) return 'K'; // 감은 눈
  if (inEll(8, 8.4, 0.7, 0.6)) return 'f';                                  // 코
  if (inEll(8.2, 10.7, 1.5, 1)) return 'K';                                 // 헤 벌린 입
  if (y > 9 && y < 9.9 && Math.abs(x - 8) < 3) return 'M';                 // 콧수염
  return 'F';
}
function bossSleep(tilt, droop) {
  const GW = 18, GH = 12 + BOSS_BODY.length, PX = 9, PY = 12;                                 // 칸 가운데 18칸, 목 위치
  const g = Array.from({ length: GH }, (_, y) => (y < 12 ? Array(GW).fill('.') : ['.', ...BOSS_BODY[y - 12], '.']));
  const head = Array.from({ length: GH }, () => Array(GW).fill(null));
  const c = Math.cos(tilt), sn = Math.sin(tilt);
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
    const dx = x + 0.5 - PX, dy = y + 0.5 - droop - PY;
    head[y][x] = bossHeadPaint(PX - 1 + c * dx + sn * dy, PY - sn * dx + c * dy);
  }
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
    if (head[y][x]) g[y][x] = head[y][x];
    else if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => head[y + b]?.[x + a])) g[y][x] = 'K';
  }
  // 침: 벌린 입 아래로 똑바로 주르륵
  const ox = 0.6, oy = 10.7 - PY;                                          // 입꼬리 (목 기준)
  const mx = PX + c * ox - sn * oy, my = PY + droop + sn * ox + c * oy;
  const sx = Math.floor(mx), sy = Math.floor(my + 1.2);
  for (let i = 0; i < 3; i++) if (g[sy + i]) g[sy + i][sx] = 'B';
  return g.map((r) => r.join(''));
}
const SLEEP_TILT = -0.45;                                                   // 거울에 비치면 화면 오른쪽으로 꺾임
// 기절 자세: 맞자마자 고개가 툭 떨어지며 꺾이고(3장), 그 뒤엔 꾸벅꾸벅(2장)
const SLEEP_POSES = [
  ...[0.2, 0.5, 0.8].map((k) => ({ tilt: SLEEP_TILT * k, droop: Math.round(2 * k) })),
  { tilt: SLEEP_TILT, droop: 2 }, { tilt: SLEEP_TILT * 0.85, droop: 2 },
].map((p) => ({ ...p, rows: bossSleep(p.tilt, p.droop) }));
const sleepPose = (t) => SLEEP_POSES[t < 0.36 ? Math.min(2, Math.floor(t / 0.12)) : 3 + (Math.floor(t * 1.2) % 2)];
// 기절 자세에서 민머리 꼭대기의 화면 위치 (거울 좌우 반전 포함). 꽂힌 독침이 고개를 따라 움직이게 함
function sleepScalp(p) {
  const c = Math.cos(p.tilt), sn = Math.sin(p.tilt), ox = -0.8, oy = 1.4 - 12;   // 정수리 (목 기준)
  const gx = 9 + c * ox - sn * oy, gy = 12 + p.droop + sn * ox + c * oy;
  return { x: 2 * BOSS_X - (BOSS_X - 18 + gx * BOSS_SC), y: BOSS_TOP - BOSS_UP + gy * BOSS_SC, rot: -p.tilt };
}
const BOSS = { back: BOSS_BACK, side: BOSS_SIDE, peek: BOSS_PEEK, look: bossFront('look'), angry: bossFront('angry') };
// ---------- 엔딩 인물 (옆모습, 몸 부위를 모양으로 배치해 찍음) ----------
// 부위를 순서대로 겹쳐 칠하고, 앞 부위가 뒤 부위와 닿는 곳엔 테두리(e)를, 바깥엔 검은 테두리를 두름
function layerSprite(GW, GH, parts) {
  const id = Array.from({ length: GH }, () => Array(GW).fill(-1));
  const inside = (p, X, Y) => {
    if (p.t === 'ell') return ((X - p.cx) / p.rx) ** 2 + ((Y - p.cy) / p.ry) ** 2 <= 1;
    if (p.t === 'rect') return X >= p.x1 && X <= p.x2 && Y >= p.y1 && Y <= p.y2;
    if (p.t === 'cap') {
      const dx = p.x2 - p.x1, dy = p.y2 - p.y1, l2 = dx * dx + dy * dy;
      const t = clamp(((X - p.x1) * dx + (Y - p.y1) * dy) / l2, 0, 1);
      return (p.x1 + dx * t - X) ** 2 + (p.y1 + dy * t - Y) ** 2 <= p.r * p.r;
    }
    let c = false; // poly
    for (let i = 0, j = p.p.length - 1; i < p.p.length; j = i++) {
      const [xi, yi] = p.p[i], [xj, yj] = p.p[j];
      if ((yi > Y) !== (yj > Y) && X < ((xj - xi) * (Y - yi)) / (yj - yi) + xi) c = !c;
    }
    return c;
  };
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
    parts.forEach((p, i) => { if (inside(p, x + 0.5, y + 0.5)) id[y][x] = i; });
  }
  const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const out = id.map((row) => row.map((i) => (i < 0 ? '.' : parts[i].c)));
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
    const i = id[y][x];
    if (i < 0) { if (N4.some(([dx, dy]) => (id[y + dy]?.[x + dx] ?? -1) >= 0)) out[y][x] = 'K'; continue; }
    if (parts[i].e && N4.some(([dx, dy]) => { const j = id[y + dy]?.[x + dx] ?? -1; return j >= 0 && j < i && parts[j].g !== parts[i].g; })) out[y][x] = parts[i].e;
  }
  return out;
}
// 'B' 로 칠한 셔츠 부분을 체크무늬로
const plaidify = (g) => g.map((row, y) => row.map((c, x) => (c === 'B' ? plaid(x, y, false) : c)));
const finishRows = (g, dots) => { for (const [x, y, c] of dots) g[y][x] = c; return g.map((r) => r.join('')); };

// 화난 팀장님: 오른쪽을 보고 서서 한 팔을 쭉 뻗어 문을 가리키고, 다른 손은 허리에 (36x46 칸)
const BOSS_POINT = finishRows(layerSprite(36, 46, [
  { t: 'rect', x1: 6.2, x2: 10.4, y1: 29, y2: 43.4, c: 'n' },                         // 뒷다리
  { t: 'ell', cx: 9.4, cy: 44.2, rx: 3, ry: 1.2, c: 'K' },                              // 뒷발
  { t: 'cap', x1: 6.6, y1: 16.5, x2: 3, y2: 22.5, r: 2, c: 'N', g: 'arm2', e: 'K' },   // 허리 짚은 팔 (위)
  { t: 'cap', x1: 3, y1: 22.5, x2: 7, y2: 26.5, r: 1.8, c: 'N', g: 'arm2', e: 'K' },   // (아래)
  { t: 'poly', p: [[5.5, 14.5], [17, 14.5], [17.6, 30], [5, 30]], c: 'N', g: 'body' },   // 양복 몸통
  { t: 'poly', p: [[9.6, 14.5], [13.6, 14.5], [11.6, 20]], c: 'W', g: 'body' },          // 셔츠 깃
  { t: 'poly', p: [[11.2, 15.2], [12.1, 15.2], [12.2, 18.6], [11.65, 19.4], [11.1, 18.6]], c: 'R', g: 'body' }, // 넥타이 (셔츠 V자 틈 안에서만 보임)
  { t: 'rect', x1: 11.3, x2: 11.9, y1: 19.6, y2: 29.8, c: 'K', g: 'body' },                // 단추를 채운 정장 앞섶 이음선
  { t: 'ell', cx: 7.2, cy: 26.8, rx: 1.6, ry: 1.3, c: 'A', g: 'hand2', e: 'K' },        // 허리 짚은 손
  { t: 'rect', x1: 11.6, x2: 15.8, y1: 29, y2: 43.4, c: 'n', g: 'leg', e: 'K' },        // 앞다리
  { t: 'ell', cx: 15.4, cy: 44.2, rx: 3.2, ry: 1.2, c: 'K', g: 'leg' },                  // 앞발
  { t: 'rect', x1: 9.6, x2: 13.4, y1: 11, y2: 15, c: 'A', g: 'neck' },                   // 목
  { t: 'ell', cx: 12, cy: 7, rx: 5, ry: 5.8, c: 'A', g: 'head' },                        // 얼굴
  { t: 'poly', p: [[6.9, 6.4], [7.8, 5], [9.8, 5.6], [10, 10.4], [7.6, 10]], c: 'H', g: 'head' }, // 대머리: 귀 뒤에만 남은 머리카락
  { t: 'cap', x1: 15.6, y1: 16.6, x2: 31.4, y2: 15.2, r: 1.9, c: 'N', g: 'arm', e: 'K' }, // 가리키는 팔
  { t: 'ell', cx: 32.6, cy: 15.2, rx: 1.7, ry: 1.4, c: 'A', g: 'hand', e: 'K' },        // 주먹
  { t: 'rect', x1: 33.4, x2: 35.4, y1: 14.4, y2: 15, c: 'A', g: 'hand' },                // 쭉 편 검지
]), [
  // 화난 얼굴: 치켜뜬 눈썹, 안경, 버럭 벌린 입, 콧수염
  [12, 4, 'K'], [13, 5, 'K'], [14, 5, 'K'], [15, 4, 'K'],
  [12, 6, 'K'], [13, 6, 'K'], [14, 6, 'K'], [15, 6, 'K'], [12, 7, 'K'], [13, 7, 'W'], [14, 7, 'K'], [15, 7, 'K'], [12, 8, 'K'], [13, 8, 'K'], [14, 8, 'K'], [15, 8, 'K'],
  [16, 8, 'f'],
  [13, 10, 'M'], [14, 10, 'M'], [15, 10, 'M'],
  [14, 11, 'K'], [15, 11, 'R'], [16, 11, 'K'], [15, 12, 'K'],
  [10, 7, 'f'], [10, 8, 'f'],
  [10, 2, 'W'], [11, 2, 'W'], [9, 3, 'W'], // 반짝이는 민머리
  [12, 22, 'W'], [12, 25, 'W'],            // 정장 단추
]);

// 나: 게임 속과 같은 차림(어두운 오버핏 체크셔츠 + 흰 티, 통 넓은 청바지)으로, 아무 표정 없이 짐 상자를 들고 걸어 나감 (26x42 칸, 걷는 그림 2장)
function meCarry(step) {
  const back = step ? [[7, 27], [5.6, 39.6]] : [[7.4, 27], [8.6, 39.6]];
  const front = step ? [[11.8, 27], [14.4, 39.6]] : [[11.4, 27], [11.6, 39.6]];
  return finishRows(plaidify(layerSprite(26, 42, [
    { t: 'cap', x1: back[0][0], y1: back[0][1], x2: back[1][0], y2: back[1][1], r: 2.6, c: 'j' },     // 뒷다리 (통 넓은 청바지)
    { t: 'ell', cx: back[1][0] + 1, cy: 40.4, rx: 2.8, ry: 1.2, c: 'g' },                             // 뒷발 (회색 운동화)
    { t: 'poly', p: [[5, 13.5], [14.2, 13.5], [15.6, 29.4], [4.4, 29.4]], c: 'B', g: 'body' },         // 오버핏 체크셔츠 몸통 (B 는 체크무늬로 바뀜)
    { t: 'poly', p: [[9.4, 13.5], [12.6, 13.5], [11, 15.4]], c: 'W', g: 'body' },                       // 흰 깃
    { t: 'cap', x1: front[0][0], y1: front[0][1], x2: front[1][0], y2: front[1][1], r: 2.6, c: 'j', g: 'leg', e: 'K' }, // 앞다리
    { t: 'ell', cx: front[1][0] + 1, cy: 40.4, rx: 3, ry: 1.2, c: 'g', g: 'leg' },                    // 앞발
    { t: 'rect', x1: 15, x2: 24.6, y1: 19.5, y2: 27.6, c: 'X', g: 'box', e: 'K' },                     // 상자
    { t: 'rect', x1: 15, x2: 24.6, y1: 19.5, y2: 20.6, c: 'x', g: 'box' },                             // 상자 윗면
    { t: 'cap', x1: 12.6, y1: 15.6, x2: 13.6, y2: 21.6, r: 2.1, c: 'B', g: 'arm', e: 'K' },            // 팔 (위, 넉넉한 소매)
    { t: 'cap', x1: 13.6, y1: 21.6, x2: 16.4, y2: 23.6, r: 1.9, c: 'B', g: 'arm', e: 'K' },            // 팔 (아래)
    { t: 'ell', cx: 17, cy: 23.6, rx: 1.4, ry: 1.2, c: 'F', g: 'hand', e: 'K' },                       // 손
    { t: 'rect', x1: 9.4, x2: 12.4, y1: 11, y2: 14, c: 'F', g: 'neck' },                               // 목
    { t: 'ell', cx: 11.6, cy: 7.4, rx: 4.6, ry: 5.2, c: 'F', g: 'head' },                              // 얼굴 (살짝 숙임)
    { t: 'poly', p: [[6.8, 7.6], [7.4, 3.2], [10, 1.2], [14.4, 1.6], [16.4, 4.4], [14, 4.2], [12.2, 3.8], [10.2, 6.4], [9.6, 10.6], [7.6, 10.4]], c: 'H', g: 'head' }, // 머리카락
    { t: 'rect', x1: 16.4, x2: 19.4, y1: 16.4, y2: 19.4, c: 'G', g: 'plant' },                         // 상자 속 화분
    { t: 'rect', x1: 20.4, x2: 23.4, y1: 18, y2: 19.4, c: 'W', g: 'paper' },                           // 서류
  ])), [
    // 무표정: 초점 없는 점 눈, 일자 입 (아무렇지 않은 듯 섬뜩하게)
    [14, 7, 'K'], [14, 8, 'K'], [15, 9, 'f'], [13, 11, 'K'], [14, 11, 'K'], [15, 11, 'K'],
  ]);
}
const ME_CARRY = [meCarry(0), meCarry(1)];

// ---------- 동료들: 다른 그림보다 1.5배 촘촘한 도트로 찍어 덜 각져 보이게 ----------
// 모양은 원래 칸 좌표로 적고, 1.5배로 늘린 칸에 찍음. 눈·안경처럼 콕 찍는 점은 촘촘한 칸 좌표로 따로 적음
const FINE = 1.5;
function fineSprite(GW, GH, parts, dots) {
  const scaled = parts.map((p) => {
    const q = { ...p };
    for (const k of ['cx', 'cy', 'rx', 'ry', 'x1', 'x2', 'y1', 'y2', 'r']) if (k in q) q[k] *= FINE;
    if (q.p) q.p = q.p.map(([x, y]) => [x * FINE, y * FINE]);
    return q;
  });
  const g = layerSprite(Math.round(GW * FINE), Math.round(GH * FINE), scaled);
  // 머리 꼭대기에서 머리카락과 테두리 사이에 한 칸씩 피부가 비쳐 보이는 틈을 머리카락으로 메움
  // (위가 머리카락·테두리이고 양옆도 머리카락·테두리로 막힌 피부 칸)
  const hk = (v) => v === 'K' || v === 'H';
  for (let y = 1; y < g.length; y++) for (let x = 1; x < g[y].length - 1; x++) {
    if (g[y][x] === 'F' && hk(g[y - 1][x]) && hk(g[y][x - 1]) && hk(g[y][x + 1]) && (g[y][x - 1] === 'H' || g[y][x + 1] === 'H')) g[y][x] = 'H';
  }
  return finishRows(g, dots);
}
// 왼쪽을 보는 옆얼굴의 눈 (안경이면 동그란 테 + 다리), ex·ey 는 눈 위치
const sideEye = (ex, ey, glasses) => (glasses
  ? [[ex - 1, ey - 1, 'K'], [ex, ey - 1, 'K'], [ex + 1, ey - 1, 'K'], [ex - 1, ey, 'K'], [ex + 1, ey, 'K'], [ex - 1, ey + 1, 'K'], [ex, ey + 1, 'K'], [ex + 1, ey + 1, 'K'], [ex, ey, 'K'], [ex + 2, ey, 'K'], [ex + 3, ey, 'K']]
  : [[ex, ey - 1, 'K'], [ex, ey, 'K']]);

// 뒤쪽 동료: 의자에 앉아 왼쪽 책상을 보고 타자 치는 옆모습 (20x24 칸). 오른쪽 줄 동료는 좌우를 뒤집어 그림
//  H 머리색, S 옷색은 동료마다 바꿔 칠함, q 의자
function coworkerSide(long, glasses) {
  const hair = long
    ? [[6.8, 3.2], [8.4, 0.6], [12, 0.4], [14.2, 2.6], [14.4, 9.6], [12.4, 10], [11.2, 4.4], [9, 3.4]]
    : [[7, 3], [8.5, 0.6], [12, 0.4], [14, 2.5], [13.8, 6.5], [12, 7.5], [11, 4], [9, 3.2]];
  return fineSprite(20, 24, [
    { t: 'rect', x1: 12.6, x2: 15.2, y1: 6.5, y2: 19, c: 'q' },                                   // 의자 등받이
    { t: 'rect', x1: 6, x2: 15.2, y1: 16.6, y2: 18.6, c: 'q' },                                   // 의자 방석
    { t: 'rect', x1: 10, x2: 11.6, y1: 18.6, y2: 22, c: 'q' },                                    // 의자 기둥
    { t: 'rect', x1: 6.4, x2: 15, y1: 22, y2: 23.2, c: 'q' },                                     // 의자 바퀴
    { t: 'cap', x1: 12, y1: 15.4, x2: 6.4, y2: 15.4, r: 1.8, c: 'n', g: 'leg' },                  // 허벅지
    { t: 'cap', x1: 6.4, y1: 16, x2: 5.8, y2: 21.4, r: 1.5, c: 'n', g: 'leg' },                   // 종아리
    { t: 'ell', cx: 4.8, cy: 22.2, rx: 1.9, ry: 0.9, c: 'K', g: 'leg' },                          // 신발
    { t: 'poly', p: [[8.4, 8], [13, 8], [13.4, 16], [8.6, 16]], c: 'S', g: 'body', e: 'K' },        // 몸통
    { t: 'cap', x1: 10, y1: 10, x2: 6, y2: 13, r: 1.3, c: 'S', g: 'arm', e: 'K' },                // 팔
    { t: 'cap', x1: 6, y1: 13, x2: 2.6, y2: 12.6, r: 1.1, c: 'S', g: 'arm', e: 'K' },             // 팔뚝
    { t: 'ell', cx: 1.9, cy: 12.5, rx: 1.1, ry: 0.9, c: 'F', g: 'hand' },                          // 손 (키보드 위)
    { t: 'rect', x1: 9.6, x2: 11.6, y1: 6.4, y2: 8.6, c: 'F', g: 'neck' },                         // 목
    { t: 'ell', cx: 10.2, cy: 4.2, rx: 3.4, ry: 3.8, c: 'F', g: 'head' },                          // 얼굴
    { t: 'poly', p: hair, c: 'H', g: 'head' },                                                     // 머리카락
  ], sideEye(12, 6, glasses));
}
const COWORKER_SIDE = [false, true].map((long) => [false, true].map((g) => coworkerSide(long, g)));
// 동료가 일어선 뒤 남은 빈 의자 (앉은 그림과 같은 칸 위치)
const EMPTY_CHAIR = fineSprite(20, 24, [
  { t: 'rect', x1: 12.6, x2: 15.2, y1: 6.5, y2: 19, c: 'q' },
  { t: 'rect', x1: 6, x2: 15.2, y1: 16.6, y2: 18.6, c: 'q' },
  { t: 'rect', x1: 10, x2: 11.6, y1: 18.6, y2: 22, c: 'q' },
  { t: 'rect', x1: 6.4, x2: 15, y1: 22, y2: 23.2, c: 'q' },
], []);
// 벌떡 일어서서 두 손으로 독침 대롱을 입에 대고 부는 옆모습 (16x30 칸, 왼쪽을 봄). 대롱은 그릴 때 따로
function coworkerStand(long, glasses) {
  const hair = long
    ? [[4.6, 3.2], [6.2, 0.6], [9.8, 0.4], [12, 2.6], [12.2, 9.6], [10.2, 10], [9, 4.4], [6.8, 3.4]]
    : [[4.8, 3], [6.3, 0.6], [9.8, 0.4], [11.8, 2.5], [11.6, 6.5], [9.8, 7.5], [8.8, 4], [6.8, 3.2]];
  return fineSprite(16, 30, [
    { t: 'rect', x1: 6.2, x2: 8, y1: 18, y2: 28.4, c: 'n', g: 'leg' },                            // 뒷다리
    { t: 'rect', x1: 8.4, x2: 10.2, y1: 18, y2: 28.4, c: 'n', g: 'leg2', e: 'K' },               // 앞다리
    { t: 'ell', cx: 6.6, cy: 29, rx: 2, ry: 0.9, c: 'K', g: 'leg' },                              // 신발
    { t: 'ell', cx: 8.8, cy: 29, rx: 2, ry: 0.9, c: 'K', g: 'leg2' },
    { t: 'poly', p: [[5.6, 8.2], [10.6, 8.2], [10.9, 18.4], [5.7, 18.4]], c: 'S', g: 'body', e: 'K' }, // 몸통
    { t: 'cap', x1: 9.4, y1: 9.6, x2: 4.4, y2: 8.4, r: 1.2, c: 'S', g: 'arm', e: 'K' },           // 대롱 잡은 뒷팔
    { t: 'rect', x1: 7.4, x2: 9.4, y1: 6.4, y2: 8.6, c: 'F', g: 'neck' },                          // 목
    { t: 'ell', cx: 8, cy: 4.2, rx: 3.4, ry: 3.8, c: 'F', g: 'head' },                             // 얼굴
    { t: 'poly', p: hair, c: 'H', g: 'head' },                                                     // 머리카락
    { t: 'cap', x1: 7.6, y1: 10.2, x2: 3.2, y2: 7.2, r: 1.2, c: 'S', g: 'arm2', e: 'K' },         // 앞팔
    { t: 'ell', cx: 2.8, cy: 6.4, rx: 1, ry: 0.9, c: 'F', g: 'hand' },                             // 손 (입 앞)
  ], [...sideEye(8, 6, glasses), [7, 9, 'f'], [8, 9, 'f'], [8, 10, 'f']]); // 볼 빵빵
}
const COWORKER_STAND = [false, true].map((long) => [false, true].map((g) => coworkerStand(long, g)));

// 피버 타임: 팀장님이 잠든 틈에 모두 일어나 신나게 춤춤 (16x30 칸, 왼쪽을 봄, 자세 4가지)
const DANCE_POSES = [
  // [뒷팔: 어깨→팔꿈치→손], [앞팔], [뒷다리: 엉덩이→무릎→발], [앞다리]
  { arm: [[7.6, 9.6], [5, 6.2], [3.6, 2.6]], arm2: [[8.6, 9.6], [11.2, 6.2], [12.6, 2.6]], leg: [[7.1, 18], [7, 23], [6.8, 28.2]], leg2: [[9.3, 18], [9.4, 23], [9.6, 28.2]] },   // 만세
  { arm: [[7.6, 9.8], [5, 12.4], [6.6, 14.6]], arm2: [[8.6, 9.6], [11.6, 6.6], [13.6, 2.8]], leg: [[7.1, 18], [7, 23], [6.6, 28.2]], leg2: [[9.3, 18], [12.2, 21.6], [12.6, 26.4]] }, // 디스코 (무릎 번쩍)
  { arm: [[7.6, 9.8], [4.4, 10.2], [2.2, 7.6]], arm2: [[8.6, 9.8], [11.8, 10.2], [14, 7.6]], leg: [[7.1, 18], [5.6, 23], [5, 28.2]], leg2: [[9.3, 18], [10.8, 23], [11.4, 28.2]] },   // 팔 벌려 쩍벌
  { arm: [[7.6, 9.6], [4.8, 6.6], [2.8, 2.8]], arm2: [[8.6, 10], [11.2, 12.6], [9.6, 14.6]], leg: [[7.1, 18], [4.2, 21.6], [3.8, 26.4]], leg2: [[9.3, 18], [9.4, 23], [9.8, 28.2]] },  // 반대쪽 디스코
];
// P.lean: 윗몸·머리를 좌우로 기울이는 정도(칸), P.hy: 고개를 숙이는 정도(칸), P.face: 'smile' 헤 웃음 / 'shout' 고래고래
function coworkerDance(long, glasses, P) {
  const lean = P.lean || 0, hy = P.hy || 0;
  const hair = (long
    ? [[4.6, 3.2], [6.2, 0.6], [9.8, 0.4], [12, 2.6], [12.2, 9.6], [10.2, 10], [9, 4.4], [6.8, 3.4]]
    : [[4.8, 3], [6.3, 0.6], [9.8, 0.4], [11.8, 2.5], [11.6, 6.5], [9.8, 7.5], [8.8, 4], [6.8, 3.2]]).map(([x, y]) => [x + lean, y + hy]);
  const limb = (pts, r, c, g) => [
    { t: 'cap', x1: pts[0][0], y1: pts[0][1], x2: pts[1][0], y2: pts[1][1], r, c, g, e: 'K' },
    { t: 'cap', x1: pts[1][0], y1: pts[1][1], x2: pts[2][0], y2: pts[2][1], r: r * 0.9, c, g, e: 'K' },
  ];
  const shoe = (pts, g) => ({ t: 'ell', cx: pts[2][0] - 0.4, cy: pts[2][1] + 0.6, rx: 1.9, ry: 0.9, c: 'K', g });
  const hand = (pts, g) => ({ t: 'ell', cx: pts[2][0], cy: pts[2][1], rx: 1, ry: 1, c: 'F', g });
  // 얼굴 점들은 고운 칸(FINE 배) 좌표라 기울인 만큼 옮김
  const fx = Math.round(lean * FINE), fy = Math.round(hy * FINE);
  const face = P.face === 'shout'
    ? [[7 + fx, 9 + fy, 'K'], [8 + fx, 9 + fy, 'K'], [7 + fx, 10 + fy, 'K'], [8 + fx, 10 + fy, 'L'], [9 + fx, 9 + fy, 'K']]
    : [[8 + fx, 9 + fy, 'K'], [9 + fx, 9 + fy, 'K'], [8 + fx, 10 + fy, 'L']];
  return fineSprite(16, 30, [
    ...limb(P.leg, 1, 'n', 'leg'), shoe(P.leg, 'leg'),
    ...limb(P.arm, 1.2, 'S', 'arm'), hand(P.arm, 'arm'),
    { t: 'poly', p: [[5.6 + lean, 8.2 + hy * 0.4], [10.6 + lean, 8.2 + hy * 0.4], [10.9, 18.4], [5.7, 18.4]], c: 'S', g: 'body', e: 'K' }, // 몸통
    ...limb(P.leg2, 1, 'n', 'leg2'), shoe(P.leg2, 'leg2'),
    { t: 'rect', x1: 7.4 + lean, x2: 9.4 + lean, y1: 6.4 + hy, y2: 8.6 + hy * 0.6, c: 'F', g: 'neck' }, // 목
    { t: 'ell', cx: 8 + lean, cy: 4.2 + hy, rx: 3.4, ry: 3.8, c: 'F', g: 'head' },                    // 얼굴
    { t: 'poly', p: hair, c: 'H', g: 'head' },                                                          // 머리카락
    ...limb(P.arm2, 1.2, 'S', 'arm2'), hand(P.arm2, 'arm2'),
  ], [...sideEye(8 + fx, 6 + fy, glasses), ...face]); // 신나서 헤 웃음 (기타는 고래고래)
}
// 정면을 보고 추는 춤 (제로투 · 코카인): 앞모습 16x30 칸. 두 눈·볼이 보이고 팔다리가 몸 양옆으로
//  P.lean: 윗몸·머리를 좌우로 기울임, P.hy: 들썩(고개를 살짝 내림), arm = 왼팔, arm2 = 오른팔 [어깨, 팔꿈치, 손]
function coworkerFront(long, glasses, P) {
  const lean = P.lean || 0, hy = P.hy || 0;
  const hx = 8 + lean, hyy = 4.2 + hy;
  const limb = (pts, r, c, g) => [
    { t: 'cap', x1: pts[0][0], y1: pts[0][1], x2: pts[1][0], y2: pts[1][1], r, c, g, e: 'K' },
    { t: 'cap', x1: pts[1][0], y1: pts[1][1], x2: pts[2][0], y2: pts[2][1], r: r * 0.9, c, g, e: 'K' },
  ];
  const shoe = (pts, g) => ({ t: 'ell', cx: pts[2][0], cy: pts[2][1] + 0.6, rx: 1.7, ry: 0.9, c: 'K', g });
  const hand = (pts, g) => ({ t: 'ell', cx: pts[2][0], cy: pts[2][1], rx: 1, ry: 1, c: 'F', g });
  const hairTop = { t: 'poly', p: [[hx - 3.5, hyy - 0.6], [hx - 2.8, hyy - 3.4], [hx, hyy - 4.3], [hx + 2.8, hyy - 3.4], [hx + 3.5, hyy - 0.6], [hx + 2.4, hyy - 2], [hx, hyy - 2.6], [hx - 2.4, hyy - 2]], c: 'H', g: 'head' };
  const sides = long ? [
    { t: 'rect', x1: hx - 3.8, x2: hx - 2.6, y1: hyy - 1.6, y2: hyy + 5.2, c: 'H', g: 'head' },
    { t: 'rect', x1: hx + 2.6, x2: hx + 3.8, y1: hyy - 1.6, y2: hyy + 5.2, c: 'H', g: 'head' },
  ] : [];
  // 얼굴 점들 (고운 칸 = FINE 배 좌표). 눈은 얼굴 가운데, 입은 턱 위에 (턱 테두리에 묻히지 않게)
  //  wink: 제로투 — 왼눈 찡긋(일자), 오른눈 동그랗게, 혀 빼꼼 웃음
  //  wild: 코카인 — 눈썹 번쩍, 반짝이는 큰 눈, 쩍 벌린 입
  const ex = Math.round(hx * FINE), ey = Math.round((hyy + 0.2) * FINE), my = Math.round((hyy + 2.2) * FINE);
  const dot = (pts, c) => pts.map(([x, y]) => [ex + x, y, c]);
  let eyes, mouth;
  if (P.face === 'blow') {
    // 수면총 부는 얼굴: 눈을 가늘게 뜨고 겨눔, 막대기를 문 동그란 입
    eyes = dot([[-4, ey], [-3, ey], [-2, ey], [2, ey], [3, ey], [4, ey], [-4, ey - 1], [4, ey - 1]], 'K');
    mouth = dot([[-1, my - 1], [0, my - 1], [-1, my], [0, my]], 'K');
  } else if (P.face === 'wink') {
    eyes = [...dot([[-4, ey], [-3, ey], [-2, ey], [-4, ey - 1]], 'K'), ...dot([[2, ey - 1], [3, ey - 1], [2, ey], [3, ey]], 'K')];
    mouth = [...dot([[-2, my - 1], [2, my - 1], [-1, my], [0, my], [1, my]], 'K'), ...dot([[0, my + 1]], 'L')];
  } else if (P.face === 'grin') {
    // 셔플: 신나서 눈 크게 뜨고 활짝 웃음
    eyes = dot([[-4, ey - 1], [-3, ey - 1], [-4, ey], [-3, ey], [3, ey - 1], [4, ey - 1], [3, ey], [4, ey]], 'K');
    mouth = [...dot([[-2, my - 1], [2, my - 1], [-1, my], [0, my], [1, my]], 'K')];
  } else {
    eyes = [...dot([[-4, ey - 2], [-3, ey - 2], [3, ey - 2], [4, ey - 2]], 'K'),
      ...dot([[-4, ey], [-3, ey], [-4, ey + 1], [-3, ey + 1], [3, ey], [4, ey], [3, ey + 1], [4, ey + 1]], 'K'),
      ...dot([[-4, ey], [3, ey]], 'W')];
    mouth = [...dot([[-1, my - 1], [0, my - 1], [1, my - 1], [-2, my], [2, my], [-1, my + 1], [0, my + 1], [1, my + 1]], 'K'), ...dot([[-1, my], [0, my], [1, my]], 'L')];
  }
  const rim = glasses ? dot([[-5, ey - 1], [-2, ey - 1], [-1, ey - 1], [1, ey - 1], [2, ey - 1], [5, ey - 1], [-5, ey], [5, ey], [0, ey - 1]], 'K') : [];
  const face = [...mouth, ...rim];
  return fineSprite(16, 30, [
    ...limb(P.leg, 1, 'n', 'leg'), shoe(P.leg, 'leg'),
    ...limb(P.leg2, 1, 'n', 'leg2'), shoe(P.leg2, 'leg2'),
    { t: 'poly', p: [[5.2 + lean * 0.7, 8.4 + hy * 0.4], [10.8 + lean * 0.7, 8.4 + hy * 0.4], [10.4, 18.4], [5.6, 18.4]], c: 'S', g: 'body', e: 'K' }, // 몸통
    { t: 'rect', x1: hx - 1, x2: hx + 1, y1: hyy + 2.4, y2: hyy + 4.6, c: 'F', g: 'neck' },             // 목
    { t: 'ell', cx: hx, cy: hyy, rx: 3.6, ry: 3.8, c: 'F', g: 'head' },                                 // 얼굴
    hairTop, ...sides,
    ...limb(P.arm, 1.1, 'S', 'arm'), hand(P.arm, 'arm'),
    ...limb(P.arm2, 1.1, 'S', 'arm2'), hand(P.arm2, 'arm2'),
  ], [...eyes, ...face]);
}
const FRONT_LEGS = { leg: [[7, 18], [6.8, 23], [6.6, 28.2]], leg2: [[9, 18], [9.2, 23], [9.4, 28.2]] };
// 제로투 댄스: 정면을 보고 두 손을 얼굴 양옆에 대고 몸을 좌우로 살랑살랑 (2장)
const ZEROTWO_POSES = [-1, 1].map((d) => ({
  lean: d * 1.2, face: 'wink',
  arm: [[5.6 + d * 0.8, 9.4], [2.6 + d * 1.2, 9.2], [3 + d * 1.2, 5.6]],      // 손은 볼 바로 바깥 (얼굴을 가리지 않게)
  arm2: [[10.4 + d * 0.8, 9.4], [13.4 + d * 1.2, 9.2], [13 + d * 1.2, 5.6]],
  leg: [[7, 18], [6.8 - d * 0.5, 23], [6.6, 28.2]], leg2: [[9, 18], [9.2 - d * 0.5, 23], [9.4, 28.2]],
}));
// 코카인 댄스: 정면을 보고 양팔을 번갈아 위아래로 쭉쭉 찌르고, 발을 옆으로 차며 들썩들썩 (4장)
const COCAINE_POSES = [
  { face: 'wild', lean: -0.6, arm: [[5.6, 9.4], [4.2, 6], [3.4, 2.2]], arm2: [[10.4, 9.6], [12.2, 12.4], [12.8, 15.6]], leg: FRONT_LEGS.leg, leg2: [[9, 18], [12, 20.8], [14, 23.6]] },
  { face: 'wild', hy: 0.6, arm: [[5.6, 9.6], [3.6, 12], [4.8, 14.4]], arm2: [[10.4, 9.4], [12.4, 7.8], [13.4, 5.4]], ...FRONT_LEGS },
  { face: 'wild', lean: 0.6, arm: [[5.6, 9.6], [3.8, 12.4], [3.2, 15.6]], arm2: [[10.4, 9.4], [11.8, 6], [12.6, 2.2]], leg: [[7, 18], [4, 20.8], [2, 23.6]], leg2: FRONT_LEGS.leg2 },
  { face: 'wild', hy: 0.6, arm: [[5.6, 9.4], [3.6, 7.8], [2.6, 5.4]], arm2: [[10.4, 9.6], [12.4, 12], [11.2, 14.4]], ...FRONT_LEGS },
];
// 셔플 댄스: 정면을 보고 러닝맨(무릎 번쩍)과 T스텝(발 옆으로 차기)을 번갈아, 팔은 앞뒤로 펌프질 (4장)
const SH_ARM_UP = [[5.6, 9.4], [2.4, 10.2], [2.2, 6.6]], SH_ARM_DN = [[5.6, 9.4], [3.4, 12.4], [2.4, 15.4]];
const SH_ARM2_UP = [[10.4, 9.4], [13.6, 10.2], [13.8, 6.6]], SH_ARM2_DN = [[10.4, 9.4], [12.6, 12.4], [13.6, 15.4]];
const SHUFFLE_POSES = [
  { face: 'grin', lean: -0.4, arm: SH_ARM_UP, arm2: SH_ARM2_DN, leg: FRONT_LEGS.leg, leg2: [[9, 18], [12, 19.8], [11.2, 24]] },               // 오른 무릎 번쩍
  { face: 'grin', hy: 0.6, arm: SH_ARM_DN, arm2: SH_ARM2_UP, leg: [[7, 18], [5.6, 23], [4.4, 28.2]], leg2: [[9, 18], [10.4, 23], [11.6, 28.2]] }, // 쭉 미끄러지며 착지
  { face: 'grin', lean: 0.4, arm: SH_ARM_DN, arm2: SH_ARM2_UP, leg: [[7, 18], [4, 19.8], [4.8, 24]], leg2: FRONT_LEGS.leg2 },                   // 왼 무릎 번쩍
  { face: 'grin', hy: 0.3, arm: SH_ARM_UP, arm2: SH_ARM2_DN, leg: FRONT_LEGS.leg, leg2: [[9, 18], [11.8, 22.4], [14, 26.6]] },              // T스텝: 오른발 옆으로 차기
];
// 키보드 기타: 다리를 벌리고 서서, 한 손은 키보드 끝(기타 줄 잡는 곳)을 짚고 한 손으로 줄을 퉁기며 헤드뱅잉 (2장)
// 키보드는 그릴 때 GUITAR_NECK → GUITAR_BODY 로 비스듬히 따로 그림
const GUITAR_NECK = [1.4, 11.4], GUITAR_BODY = [12.4, 17.4];
const GUITAR_POSES = [0, 1].map((f) => ({
  face: 'shout', hy: f ? 1.4 : 0, lean: -0.6,
  arm: [[7.4, 9.8], [4.2, 11.6], [2.4, 11.8]],                                   // 키보드 끝을 짚은 손
  arm2: [[8.8, 9.8], [11.6, 12.8], f ? [10.2, 17.2] : [10.8, 14.6]],             // 줄을 위아래로 퉁기는 손
  leg: [[7.1, 18], [5.6, 23], [4.6, 28.2]], leg2: [[9.3, 18], [11, 23], [11.8, 28.2]],
}));
const COWORKER_DANCE = [false, true].map((long) => [false, true].map((g) => DANCE_POSES.map((p) => coworkerDance(long, g, p))));
// 수면총 쏘기: 정면을 보고 서서 두 손으로 나무 막대기를 입에 대고 붊 (막대기는 그릴 때 따로)
const SHOOT_POSE = {
  face: 'blow',
  arm: [[5.6, 9.4], [4.2, 11.6], [7, 8.4]], arm2: [[10.4, 9.4], [11.8, 11.6], [9, 8.6]],
  ...FRONT_LEGS,
};
const SHOOT_MOUTH = [8, 6.4];                                                        // 막대기를 문 입 (칸 좌표)
const COWORKER_SHOOT = [false, true].map((long) => [false, true].map((g) => coworkerFront(long, g, SHOOT_POSE)));
const COWORKER_ZEROTWO = [false, true].map((long) => [false, true].map((g) => ZEROTWO_POSES.map((p) => coworkerFront(long, g, p))));
const COWORKER_COCAINE = [false, true].map((long) => [false, true].map((g) => COCAINE_POSES.map((p) => coworkerFront(long, g, p))));
const COWORKER_SHUFFLE = [false, true].map((long) => [false, true].map((g) => SHUFFLE_POSES.map((p) => coworkerFront(long, g, p))));
const COWORKER_GUITAR = [false, true].map((long) => [false, true].map((g) => GUITAR_POSES.map((p) => coworkerDance(long, g, p))));

// 키보드를 머리 위로 번쩍 들고 흔듦 (2장: 왼쪽·오른쪽으로 기울임). 키보드는 그릴 때 두 손 사이에 따로
const KEYBOARD_HANDS = [[[3.4, 1.6], [12.8, 3.4]], [[3.4, 3.4], [12.8, 1.6]]];
function coworkerKeyboard(long, glasses, f) {
  const hair = long
    ? [[4.6, 3.2], [6.2, 0.6], [9.8, 0.4], [12, 2.6], [12.2, 9.6], [10.2, 10], [9, 4.4], [6.8, 3.4]]
    : [[4.8, 3], [6.3, 0.6], [9.8, 0.4], [11.8, 2.5], [11.6, 6.5], [9.8, 7.5], [8.8, 4], [6.8, 3.2]];
  const [h1, h2] = KEYBOARD_HANDS[f];
  const cap = (x1, y1, x2, y2, r, c, g) => ({ t: 'cap', x1, y1, x2, y2, r, c, g, e: 'K' });
  const knee = f ? 1 : -1;
  return fineSprite(16, 30, [
    cap(7.1, 18, 6.4 + knee * 0.8, 23, 1, 'n', 'leg'), cap(6.4 + knee * 0.8, 23, 5.6, 28.2, 0.9, 'n', 'leg'),
    { t: 'ell', cx: 5.2, cy: 28.8, rx: 1.9, ry: 0.9, c: 'K', g: 'leg' },
    cap(7.6, 9.6, 5.2, 6, 1.2, 'S', 'arm'), cap(5.2, 6, h1[0], h1[1], 1.1, 'S', 'arm'),
    { t: 'ell', cx: h1[0], cy: h1[1], rx: 1, ry: 1, c: 'F', g: 'arm' },
    { t: 'poly', p: [[5.6, 8.2], [10.6, 8.2], [10.9, 18.4], [5.7, 18.4]], c: 'S', g: 'body', e: 'K' },
    cap(9.3, 18, 10 - knee * 0.8, 23, 1, 'n', 'leg2'), cap(10 - knee * 0.8, 23, 10.8, 28.2, 0.9, 'n', 'leg2'),
    { t: 'ell', cx: 10.4, cy: 28.8, rx: 1.9, ry: 0.9, c: 'K', g: 'leg2' },
    { t: 'rect', x1: 7.4, x2: 9.4, y1: 6.4, y2: 8.6, c: 'F', g: 'neck' },
    { t: 'ell', cx: 8, cy: 4.2, rx: 3.4, ry: 3.8, c: 'F', g: 'head' },
    { t: 'poly', p: hair, c: 'H', g: 'head' },
    cap(8.6, 9.6, 11, 6, 1.2, 'S', 'arm2'), cap(11, 6, h2[0], h2[1], 1.1, 'S', 'arm2'),
    { t: 'ell', cx: h2[0], cy: h2[1], rx: 1, ry: 1, c: 'F', g: 'arm2' },
  ], [...sideEye(8, 6, glasses), [7, 9, 'K'], [8, 9, 'K'], [7, 10, 'K'], [8, 10, 'L'], [9, 9, 'K']]); // 고래고래 소리 지르는 입
}
const COWORKER_KEYBOARD = [false, true].map((long) => [false, true].map((g) => [0, 1].map((f) => coworkerKeyboard(long, g, f))));

// 트월킹: 허리를 숙이고 무릎을 굽힌 채 엉덩이를 씰룩씰룩 (2장)
function coworkerTwerk(long, glasses, f) {
  const hair = (long
    ? [[4.6, 3.2], [6.2, 0.6], [9.8, 0.4], [12, 2.6], [12.2, 9.6], [10.2, 10], [9, 4.4], [6.8, 3.4]]
    : [[4.8, 3], [6.3, 0.6], [9.8, 0.4], [11.8, 2.5], [11.6, 6.5], [9.8, 7.5], [8.8, 4], [6.8, 3.2]]).map(([x, y]) => [x - 3.6, y + 5.8]);
  const bx = f ? 1 : 0, by = f ? -0.9 : 0;
  const cap = (x1, y1, x2, y2, r, c, g) => ({ t: 'cap', x1, y1, x2, y2, r, c, g, e: 'K' });
  return fineSprite(16, 30, [
    cap(10.4, 19.4, 7.6, 23.6, 1.1, 'n', 'leg'), cap(7.6, 23.6, 9, 28.2, 1, 'n', 'leg'),
    { t: 'ell', cx: 8.6, cy: 28.8, rx: 1.9, ry: 0.9, c: 'K', g: 'leg' },
    { t: 'poly', p: [[4.6, 12.2], [7.4, 10.4], [12.2, 16.4], [9.6, 19.6]], c: 'S', g: 'body', e: 'K' },  // 앞으로 숙인 몸통
    { t: 'ell', cx: 11.8 + bx, cy: 18.2 + by, rx: 2.9, ry: 2.5, c: 'n', g: 'butt', e: 'K' },           // 씰룩이는 엉덩이
    cap(11.2, 19.6, 8.6, 24, 1.1, 'n', 'leg2'), cap(8.6, 24, 10.4, 28.2, 1, 'n', 'leg2'),
    { t: 'ell', cx: 10, cy: 28.8, rx: 1.9, ry: 0.9, c: 'K', g: 'leg2' },
    { t: 'rect', x1: 4.2, x2: 6.4, y1: 11.2, y2: 13.4, c: 'F', g: 'neck' },
    { t: 'ell', cx: 4.4, cy: 10, rx: 3.4, ry: 3.8, c: 'F', g: 'head' },
    { t: 'poly', p: hair, c: 'H', g: 'head' },
    cap(6.4, 12.6, 5.6, 17.4, 1.1, 'S', 'arm'), cap(5.6, 17.4, 7.6, 22.4, 1, 'S', 'arm'),            // 무릎 짚은 팔
    { t: 'ell', cx: 7.8, cy: 22.6, rx: 1, ry: 1, c: 'F', g: 'arm' },
  ], [...sideEye(3, 15, glasses), [3, 18, 'K'], [4, 18, 'K'], [3, 19, 'L']]); // 메롱
}
const COWORKER_TWERK = [false, true].map((long) => [false, true].map((g) => [0, 1].map((f) => coworkerTwerk(long, g, f))));
// 피버 때 출 수 있는 춤: 책상 위에서 춤 · 트월킹 · 키보드 흔들기 · 막춤 · 제로투 · 코카인 · 키보드 기타
// 피버가 시작될 때 사람마다 무작위로 나눠 주고, 피버 중에도 2초마다 몇 명씩 다른 춤으로 바꿈
const DANCE_ACTS = ['desk', 'twerk', 'keyboard', 'flail', 'zerotwo', 'cocaine', 'guitar', 'shuffle'];

// 모니터 속 작은 게임 그림들
const MINI = {
  rabbit: ['.K...K.', 'KWK.KWK', 'KWKKKWK', 'KWWWWWK', 'KWKWKWK', 'KWWPWWK', '.KWWWK.', '..K.K..'],
  mole: ['..KKKK..', '.KDDDDK.', 'KDKDDKDK', 'KDDYYDDK', 'KDDDDDDK', 'KDDDDDDK'],
  penguin: ['.KKKK.', 'KKWWKK', 'KWKKWK', 'KWOOWK', 'KWWWWK', '.KKKK.', '.O..O.'],
};
const MINI_GAMES = [
  { id: 'dodge', name: '별똥별 피하기' },
  { id: 'mole', name: '두더지 콩콩' },
  { id: 'penguin', name: '펭귄 얼음 점프' },
  { id: 'fight', name: '도트 격투' },
];

// 도트 그림은 그림·색 조합마다 한 번만 작은 그림판에 찍어 두고, 그 뒤로는 통째로 붙여 그림
// (매 장면마다 점을 하나하나 찍으면 휴대폰에서 버벅임)
const spriteCache = new WeakMap(); // 그림 → { 색 조합 → 그림판 }
function spriteImage(rows, colors) {
  let byColor = spriteCache.get(rows);
  if (!byColor) { byColor = new Map(); spriteCache.set(rows, byColor); }
  const key = colors === COL ? '' : Object.entries(colors).filter(([k, v]) => COL[k] !== v).join(';');
  let cv = byColor.get(key);
  if (!cv) {
    cv = document.createElement('canvas');
    cv.width = rows[0].length; cv.height = rows.length;
    const t = cv.getContext('2d');
    for (let r = 0; r < rows.length; r++) {
      for (let c = 0; c < rows[r].length; c++) {
        const ch = rows[r][c];
        if (ch === '.') continue;
        t.fillStyle = colors[ch] || '#ff00ff';
        t.fillRect(c, r, 1, 1);
      }
    }
    byColor.set(key, cv);
  }
  return cv;
}
function drawRows(ctx, rows, x, y, scale, colors) {
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(spriteImage(rows, colors), Math.round(x), Math.round(y), rows[0].length * scale, rows.length * scale);
}
// 소수 배율도 칸 사이가 벌어지지 않게 통째로 늘림
function drawRowsScaled(ctx, rows, x, y, scale, colors) {
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(spriteImage(rows, colors), Math.round(x), Math.round(y), Math.round(rows[0].length * scale), Math.round(rows.length * scale));
}
// 이 게임은 실제 화면을 RES 배 촘촘하게 그림 (나머지 그림은 그대로, 동료만 더 작은 점으로 찍기 위해)
const RES = 4;
// 촘촘한 동료 그림: 한 칸이 cell(화면 점 단위, 1/RES 의 배수)이 되게, 실제 화면 점에 딱 맞춰 그림
function drawFine(ctx, rows, x, y, cell, colors) {
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(spriteImage(rows, colors), Math.round(x * RES) / RES, Math.round(y * RES) / RES, rows[0].length * cell, rows.length * cell);
}

// 코드 화면에 보일 줄들: [들여쓰기, [길이, 색]...]
const CODE_COLS = { kw: '#c586c0', fn: '#dcdcaa', v: '#9cdcfe', s: '#ce9178', c: '#6a9955', p: '#d4d4d4', n: '#b5cea8' };
const CODE = [
  [0, [[6, 'kw'], [9, 'v'], [2, 'p'], [12, 's']]],
  [0, []],
  [0, [[8, 'kw'], [11, 'fn'], [5, 'p']]],
  [2, [[5, 'kw'], [7, 'v'], [2, 'p'], [4, 'n']]],
  [2, [[3, 'kw'], [6, 'p'], [9, 'v'], [3, 'p']]],
  [4, [[8, 'v'], [2, 'p'], [10, 'fn'], [4, 'p']]],
  [4, [[14, 'c']]],
  [4, [[6, 'kw'], [7, 'v'], [3, 'p'], [5, 'n']]],
  [2, [[2, 'p']]],
  [2, [[6, 'kw'], [9, 'fn'], [6, 'p'], [8, 's']]],
  [0, [[2, 'p']]],
  [0, []],
  [0, [[16, 'c']]],
  [0, [[6, 'kw'], [8, 'fn'], [3, 'p']]],
  [2, [[4, 'v'], [2, 'p'], [11, 'fn'], [3, 'p']]],
];

export function createSneak(canvas, { onScore, onGameOver }) {
  const ctx = canvas.getContext('2d');
  let s, raf, last;
  const held = new Set(); // 누르고 있는 손가락·키

  function reset() {
    s = {
      time: 0, playT: 0, bonus: 0, score: 0,
      lives: LIVES, caughtN: 0, closeCalls: 0, switches: 0,
      holding: false, holdStart: 0,
      screen: 'game', flash: 0, typed: 0,
      boss: { st: 'work', t: 0, dur: rand(2, 3.5), fake: false },
      bubble: null,
      fx: [], shake: 0, jolt: 0, sweat: 0,
      starBreak: -1, starT: 0,
      over: false, ending: false, endT: 0,
      game: Math.floor(rand(0, MINI_GAMES.length)), mt: 0, // 모니터 속 게임과 그 진행 시간
      stars: [], rx: 70, rvx: 30,
      // 피버: 아슬아슬 5번 → 동료가 독침으로 팀장님을 재움 (aim 겨눔 → fly 날아감 → sleep 기절)
      gauge: 0, feverPhase: null, feverT: 0, fever: 0, shooter: -1, fevers: 0,
      dances: [], danceT: 0, // 피버 때 동료마다 추는 춤 (무작위), 다음에 춤을 바꿀 때까지 남은 시간
      meSay: null, // 내가 하는 한마디 { text, t }
    };
  }

  const level = () => Math.min(1, s.time / 100); // 100초에 걸쳐 점점 어려워짐

  // ---------- 팀장님 ----------
  // trick: 페이크를 준 뒤 안심한 틈에 진짜로 뒤돌아보는 중 (들키면 '내가 모를 것 같나!')
  function setBoss(st, dur, extra = {}) { Object.assign(s.boss, { st, t: 0, dur, trick: false }, extra); }
  // 페이크(고개 휙 · 의자 반쯤 돌리기) 뒤에 가끔 다시 홱 돌아봄. 단계가 오를수록 자주
  const trickChance = () => 0.35 + level() * 0.25;
  function say(text, t = 1) { s.bubble = { text, t }; }

  function nextEvent() {
    const lv = level();
    const fake = Math.random() < 0.4 - lv * 0.1;                  // 속임수 (안 돌아봄)
    const sudden = !fake && lv > 0.5 && Math.random() < 0.3;      // 움찔 없이 바로 뒤돌아봄
    if (fake) {
      const r = Math.random();
      // 고개만 옆으로 휙 돌렸다가 다시 앞을 봄
      if (r < 0.35) { setBoss('peek', rand(0.5, 0.9)); say(['응?', '뭐지?', '...'][Math.floor(rand(0, 3))], 0.6); return; }
      // 의자를 반쯤 돌리다가 그냥 다시 돌아감
      if (r < 0.6) { setBoss('faketurn', 0.3); return; }
    }
    if (sudden) { setBoss('turn', 0.3); return; } // 움찔 없이 돌 때는 도는 모습을 조금 길게 보여 줘서 반응할 틈을 줌
    setBoss('twitch', fake ? rand(0.5, 0.8) : clamp(rand(0.45, 0.7) - lv * 0.3, 0.18, 0.7), { fake });
    say(['흠...', '크흠!', '음...?', '에헴'][Math.floor(rand(0, 4))], 0.7);
  }

  // 지금 위험한가 (움찔하거나 돌아보는 중)
  const danger = () => ['twitch', 'turn', 'look', 'peek', 'faketurn'].includes(s.boss.st);

  function updateBoss(dt) {
    const b = s.boss;
    b.t += dt;
    // 쳐다보는 동안 게임 화면이면 바로 들킴
    if (b.st === 'look' && s.screen === 'game') return caught();
    if (b.t < b.dur) return;
    switch (b.st) {
      case 'work':
        // 페이크 뒤 잠깐 일하는 척하다가 움찔 없이 홱 돌아봄
        if (b.trick) setBoss('turn', clamp(0.24 - level() * 0.08, 0.16, 0.24), { trick: true });
        else nextEvent();
        break;
      case 'twitch':
        if (b.fake) setBoss('work', rand(1.2, 2.8) * (1 - level() * 0.4));
        else setBoss('turn', 0.12);
        break;
      case 'turn':
        setBoss('look', rand(0.8, 1.6), { trick: b.trick });
        sfx.ready();
        // 뒤돌아보기 직전에 화면을 바꿨으면 아슬아슬 보너스
        if (s.holding && s.time - s.holdStart < 0.3) {
          s.closeCalls++;
          s.bonus += 50;
          s.sweat = 1.2;
          pop(W / 2, SCR.y + 14, '아슬아슬! +50', '#ffcd75');
          sfx.whoosh();
          // 피버 게이지 1칸, 5칸이 차면 피버 타임
          s.gauge = Math.min(GAUGE_MAX, s.gauge + 1);
          if (s.gauge >= GAUGE_MAX) startFever();
        }
        break;
      case 'peek':
        if (Math.random() < trickChance()) setBoss('work', rand(0.4, 0.7), { trick: true });
        else setBoss('work', rand(1.2, 2.6) * (1 - level() * 0.4));
        break;
      case 'faketurn': setBoss('turnback', 0.2, { trick: Math.random() < trickChance() }); say('아, 아니다', 0.8); break;
      case 'sleep': break; // 기절 중 (피버가 끝나면 깨어남)
      case 'look': setBoss('turnback', 0.15); break;
      case 'caught': setBoss('turnback', 0.15); if (s.lives <= 0) startEnding(); break;
      case 'turnback':
        if (b.trick) setBoss('work', rand(0.4, 0.7), { trick: true }); // 돌아앉는 척하고 곧바로 다시
        else setBoss('work', rand(1.2, 3) * (1 - level() * 0.4));
        break;
    }
  }

  // ---------- 조작: [Alt+Tab] 을 꾹 누르고 있기 ----------
  function setHold(on) {
    if (s.over || s.ending) on = false;
    if (on === s.holding) return;
    s.holding = on;
    if (on) { s.holdStart = s.time; s.switches++; s.jolt = 0.12; sfx.swing(); }
  }
  function onDown(e) {
    e.preventDefault(); unlockSound();
    held.add('p' + e.pointerId);
    canvas.setPointerCapture?.(e.pointerId);
    setHold(true);
  }
  function onUp(e) { held.delete('p' + e.pointerId); setHold(held.size > 0); }
  function onKey(e) {
    if (!['Tab', ' ', 'Enter', 'Alt'].includes(e.key)) return;
    e.preventDefault();
    if (e.type === 'keydown') { unlockSound(); held.add('k' + e.key); } else held.delete('k' + e.key);
    setHold(held.size > 0);
  }

  // ---------- 들킴 ----------
  function caught() {
    const tricked = s.boss.trick;
    setBoss('caught', 1.6);
    s.lives--;
    s.caughtN++;
    s.starBreak = s.lives;
    s.starT = 0.8;
    s.shake = 0.4;
    s.sweat = 1.6;
    say(tricked ? '내가 모를 것 같나!' : ['김사원! 지금 뭐 해?!', '근무 시간에 게임?!', '이게 일하는 거야?!'][Math.floor(rand(0, 3))], 1.6);
    pop(W / 2, 54, '인사평가 -1', '#ff6b6b', true);
    sfx.ko();
    buzz([80, 40, 120]);
  }

  // ---------- 피버 타임: 앞줄 동료가 독침 대롱으로 팀장님 목을 맞혀 재움 ----------
  function startFever() {
    s.feverPhase = 'aim';
    s.feverT = 0;
    s.shooter = Math.random() < 0.5 ? 1 : 5; // 거울(오른쪽) 쪽을 보고 앉은, 거울보다 왼쪽 자리 동료 (대롱이 비스듬히 겨눠지게)
  }
  // 춤 고르기: 바로 전에 추던 춤과 다른 걸로 무작위 (who: 바꿀 사람 번호들)
  function pickDances(who) {
    for (const i of who) {
      const choices = DANCE_ACTS.filter((a) => a !== s.dances[i]);
      s.dances[i] = choices[Math.floor(rand(0, choices.length))];
    }
  }
  function updateFever(dt) {
    s.feverT += dt;
    if (s.feverPhase === 'sleep') {
      // 2초마다 2~3명이 다른 춤으로 바꿈
      s.danceT -= dt;
      if (s.danceT <= 0) {
        s.danceT = 2;
        const idx = COWORKERS.map((_, i) => i).sort(() => Math.random() - 0.5);
        pickDances(idx.slice(0, 2 + Math.floor(rand(0, 2))));
      }
    }
    if (s.feverPhase === 'aim' && s.feverT > AIM_T) { s.feverPhase = 'fly'; s.feverT = 0; sfx.dart(); } // 쇽!
    else if (s.feverPhase === 'fly' && s.feverT > FLY_T) {
      s.feverPhase = 'sleep'; s.feverT = 0;
      s.fever = FEVER_TIME;
      pickDances(COWORKERS.map((_, i) => i)); // 다 같이 무작위 춤 시작
      s.danceT = 2;
      s.fevers++;
      setBoss('sleep', FEVER_TIME + 1);
      s.bubble = null;
      s.shake = 0.25;
      pop(W / 2, 72, '피버 타임! 점수 x2', '#ffcd75', true);
      s.meSay = { text: ['대리님 나이스샷~!', '대리님 최고예요~!', '역시 우리 대리님~!'][Math.floor(rand(0, 3))], t: 2.4 };
      sfx.dartHit(); // 툭! 목에 꽂힘
      sfx.fever();
      bgm.play('club'); // 사무실이 클럽으로!
      buzz([40, 30, 40]);
    } else if (s.feverPhase === 'sleep') {
      s.fever -= dt;
      s.gauge = GAUGE_MAX * Math.max(0, s.fever) / FEVER_TIME;
      if (s.fever <= 0) {
        s.feverPhase = null; s.fever = 0; s.gauge = 0;
        bgm.play('sneak'); // 팀장님이 깨어나면 다시 살금살금 음악
        // 깨어나서 다시 의자를 돌려 등을 돌림
        setBoss('turnback', 0.35);
        say('내가 잠깐 기절했었나?', 1.8);
      }
    }
  }
  const feverOn = () => s.feverPhase === 'sleep';

  // ---------- 해고 엔딩 ----------
  function startEnding() { s.ending = true; s.endT = 0; s.bubble = null; held.clear(); s.holding = false; }
  function finish() {
    s.over = true;
    onGameOver(s.score, {
      title: '해고…',
      detail: '인사평가 0점. 회사에서 해고당했어요',
      rows: [
        ['몰래 게임한 시간', `${Math.floor(s.playT)}초`],
        ['회사에서 버틴 시간', `${Math.floor(s.time)}초`],
        ['Alt+Tab', `${s.switches}번`],
        ['아슬아슬', `${s.closeCalls}번`],
        ['피버 타임', `${s.fevers}번`],
      ],
    });
  }

  function pop(x, y, text, color, big) { s.fx.push({ type: 'text', x, y, text, color, big, t: big ? 1.3 : 0.9 }); }

  // ---------- 진행 ----------
  function update(dt) {
    s.flash = Math.max(0, s.flash - dt);
    s.shake = Math.max(0, s.shake - dt);
    s.jolt = Math.max(0, s.jolt - dt);
    s.sweat = Math.max(0, s.sweat - dt);
    s.starT = Math.max(0, s.starT - dt);
    for (const e of s.fx) { e.t -= dt; if (e.type === 'text') e.y -= (e.big ? 10 : 18) * dt; }
    s.fx = s.fx.filter((e) => e.t > 0);
    if (s.bubble) { s.bubble.t -= dt; if (s.bubble.t <= 0) s.bubble = null; }
    if (s.meSay) { s.meSay.t -= dt; if (s.meSay.t <= 0) s.meSay = null; }

    if (s.ending) {
      s.endT += dt;
      if (s.endT > 4.6) finish();
      return;
    }
    s.time += dt;

    // 누르고 있거나 혼나는 중이면 작업 화면, 아니면 게임 화면
    const want = s.holding || s.boss.st === 'caught' ? 'work' : 'game';
    if (want !== s.screen) {
      s.screen = want;
      s.flash = 0.1;
      if (want === 'work') s.typed = 3;
      else {
        // 게임 화면으로 돌아올 때마다 다른 게임
        s.game = (s.game + 1 + Math.floor(rand(0, MINI_GAMES.length - 1))) % MINI_GAMES.length;
        s.mt = 0; s.stars = [];
      }
    }
    // 독침을 겨누고 날리는 동안은 팀장님이 멈춤
    if (s.feverPhase) updateFever(dt);
    if (!s.feverPhase || s.feverPhase === 'sleep') updateBoss(dt);

    // 피버 중엔 모니터 속 게임도 점수도 2배 빠르게
    const speed = feverOn() ? 2 : 1;
    if (s.screen === 'game') { s.playT += dt * speed; s.mt += dt * speed; updateMini(dt * speed); }
    else s.typed = Math.min(CODE.length, s.typed + dt * 4);
    s.score = Math.floor(s.playT * 10 * (1 + level() * 0.5)) + s.bonus;
    onScore(s.score);
  }

  // 모니터 속 게임 움직임 (별똥별 피하기만 별을 실제로 떨어뜨림, 나머지는 시간으로 움직임)
  function updateMini(dt) {
    if (MINI_GAMES[s.game].id !== 'dodge') return;
    if (Math.random() < dt * 3) s.stars.push({ x: rand(SCR.x + 6, SCR.x + SCR.w - 6), y: SCR.y + 10, v: rand(30, 50) });
    for (const st of s.stars) st.y += st.v * dt;
    s.stars = s.stars.filter((st) => st.y < SCR.y + SCR.h - 4);
    const near = s.stars.filter((st) => st.y > SCR.y + 40).sort((a, b) => b.y - a.y)[0];
    if (near && Math.abs(near.x - s.rx) < 12) s.rvx = near.x > s.rx ? -45 : 45;
    s.rx += s.rvx * dt;
    if (s.rx < SCR.x + 8 || s.rx > SCR.x + SCR.w - 8) { s.rvx *= -1; s.rx = clamp(s.rx, SCR.x + 8, SCR.x + SCR.w - 8); }
  }

  // ---------- 그리기 ----------
  // 사무실: 뒤쪽 벽 → 세로로 놓인 책상 두 줄 (동료들이 좌우로 등을 맞대고 앉음) → 바닥 → 내 책상
  function drawOffice() {
    // 뒤쪽 벽
    ctx.fillStyle = '#e9dcc4'; ctx.fillRect(0, HUD_H, W, WALL_Y - HUD_H);
    ctx.fillStyle = '#d8c9ad'; ctx.fillRect(0, HUD_H, W, 3);
    // 창문 두 개 (구름이 천천히 흐름)
    for (const wx of [14, 118]) {
      ctx.fillStyle = '#5a6070'; ctx.fillRect(wx, 26, 48, 28);
      ctx.fillStyle = '#9fd3ff'; ctx.fillRect(wx + 2, 28, 44, 24);
      ctx.save(); ctx.beginPath(); ctx.rect(wx + 2, 28, 44, 24); ctx.clip();
      const cx = wx + 2 + ((s.time * 4 + wx) % 64) - 14;
      ctx.fillStyle = '#ffffff'; ctx.fillRect(cx, 36, 12, 3); ctx.fillRect(cx + 3, 33, 6, 3);
      ctx.restore();
      ctx.fillStyle = '#5a6070'; ctx.fillRect(wx + 23, 28, 2, 24); ctx.fillRect(wx + 2, 39, 44, 2);
    }
    // 시계
    ctx.fillStyle = '#5a6070'; ctx.fillRect(80, 28, 20, 20);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(82, 30, 16, 16);
    // 오후 1시부터 천천히 흐름 (게임 1초 = 시계 1분)
    const mins = 13 * 60 + s.time;
    const hand = (ang, len, col) => {
      ctx.fillStyle = col;
      for (let i = 0; i <= len; i += 0.5) ctx.fillRect(Math.round(90 + Math.sin(ang) * i), Math.round(38 - Math.cos(ang) * i), 1, 1);
    };
    hand((mins % 60) / 60 * Math.PI * 2, 6, '#3d4457');                 // 분침 (길게)
    hand(((mins / 60) % 12) / 12 * Math.PI * 2, 4, '#0d0e18');          // 시침 (짧게)
    ctx.fillStyle = '#e74c3c'; ctx.fillRect(90, 38, 1, 1);
    // 바닥 (카펫)
    ctx.fillStyle = '#8e97a8'; ctx.fillRect(0, WALL_Y, W, DESK_Y - WALL_Y);
    ctx.fillStyle = '#838c9d';
    for (let y = WALL_Y + 8; y < DESK_Y; y += 14) ctx.fillRect(0, y, W, 1);
    drawCoworkers();
    // 내 책상 윗면
    ctx.fillStyle = '#0d0e18'; ctx.fillRect(0, DESK_Y - 1, W, 1);
    ctx.fillStyle = '#c8a27a'; ctx.fillRect(0, DESK_Y, W, H - DESK_Y);
    ctx.fillStyle = '#b48e66'; ctx.fillRect(0, DESK_Y, W, 2);
    // 검은 머그컵: 위로 커피가 보이고, 오른쪽에 둥근 손잡이, 김이 모락모락
    ctx.fillStyle = '#0d0e18';
    ctx.fillRect(5, 252, 14, 17);                                   // 컵 테두리
    ctx.fillRect(19, 255, 4, 1); ctx.fillRect(22, 256, 2, 7); ctx.fillRect(19, 263, 4, 1); // 손잡이 바깥
    ctx.fillStyle = '#2f3140'; ctx.fillRect(6, 254, 12, 14);        // 무광 검은 몸통
    ctx.fillStyle = '#3d4052'; ctx.fillRect(7, 255, 2, 11);         // 은은한 빛
    ctx.fillStyle = '#4a3226'; ctx.fillRect(6, 253, 12, 1);         // 커피
    ctx.fillStyle = '#2f3140'; ctx.fillRect(19, 256, 3, 1); ctx.fillRect(21, 257, 1, 5); ctx.fillRect(19, 262, 3, 1); // 손잡이
    const steam = Math.floor(s.time * 3) % 2;
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.fillRect(9 + steam, 248, 1, 2); ctx.fillRect(10 - steam, 245, 1, 2); ctx.fillRect(13 - steam, 247, 1, 2);
    // 스프링 공책과 볼펜
    ctx.fillStyle = '#0d0e18'; ctx.fillRect(4, 276, 22, 28);
    ctx.fillStyle = '#41a6f6'; ctx.fillRect(5, 277, 20, 26);         // 파란 표지
    ctx.fillStyle = '#f4f4f4'; ctx.fillRect(9, 280, 14, 20);         // 펼친 속지
    ctx.fillStyle = '#9fc3e6';
    for (let y = 283; y < 299; y += 3) ctx.fillRect(10, y, 12, 1); // 줄
    ctx.fillStyle = '#e74c3c'; ctx.fillRect(12, 280, 1, 20);        // 빨간 여백선
    ctx.fillStyle = '#9aa0ad';
    for (let y = 279; y < 302; y += 3) ctx.fillRect(4, y, 4, 1);    // 스프링
    ctx.fillStyle = '#0d0e18';                                       // 볼펜 (비스듬히)
    for (let i = 0; i < 14; i++) ctx.fillRect(14 + i, 300 - i, 3, 2);
    ctx.fillStyle = '#29366f';
    for (let i = 1; i < 12; i++) ctx.fillRect(15 + i, 300 - i, 1, 1);
    ctx.fillStyle = '#f4f4f4'; ctx.fillRect(15, 300, 1, 1);         // 펜촉
  }

  // 뒤쪽 동료 8명: 앞뒤 두 줄, 한 줄에 등을 맞댄 2인 1조가 두 조씩
  //  조마다 왼쪽 사람은 왼쪽 짧은 책상을, 오른쪽 사람은 오른쪽 짧은 책상을 보고 앉아 의자 등받이끼리 맞댐
  //  먼 줄은 조금 작게. 모두 타자 치며 서로 다른 박자로 들썩임
  const LOOKS = [
    { hair: '#2b2d3a', shirt: '#41a6f6', long: false, glasses: false },
    { hair: '#d08a3a', shirt: '#b98bdc', long: true, glasses: false },
    { hair: '#8a5a3c', shirt: '#ffcd75', long: true, glasses: false },
    { hair: '#2b2d3a', shirt: '#38b764', long: false, glasses: true },
    { hair: '#5a3a28', shirt: '#ef7d57', long: false, glasses: false },
    { hair: '#2b2d3a', shirt: '#f4f4f4', long: true, glasses: true },
    { hair: '#7a7f8c', shirt: '#29366f', long: false, glasses: true },
    { hair: '#b13e53', shirt: '#a7f070', long: true, glasses: false },
  ];
  const COWORKERS = [];
  // [칸 크기, 바닥 높이, 조 가운데 x 들]
  // 칸 크기는 촘촘한 그림 한 칸(칸 크기 ÷ 1.5)이 실제 화면 점에 딱 맞는 값 (0.75, 1)
  [[1.125, 104, [56, 124]], [1.5, 150, [46, 134]]].forEach(([sc, feet, centers], row) => {
    centers.forEach((cx, pair) => [-1, 1].forEach((side, k) => {
      const i = row * 4 + pair * 2 + k;
      // side: -1 왼쪽 책상을 봄, 1 오른쪽 책상을 봄 / x: 의자 등받이 위치
      COWORKERS.push({ side, sc, x: cx + side * 5 * sc, feet, ph: i * 0.73, ...LOOKS[i] });
    }));
  });
  // 독침을 쏘는 동료: 의자에서 벌떡 일어서서 독침 대롱을 입에 대고 거울 속 팀장님 목을 겨눔
  // 팀장님은 진짜로는 내 등 뒤에 있으므로, 대롱은 내 어깨 너머(화면 아래쪽)를 겨누고
  // 독침은 내 쪽으로 커지며 날아와 화면 밖으로 사라졌다가, 거울 속에 나타나 팀장님 목에 꽂힘
  const DART_TARGET = { x: BOSS_X + 1, y: BOSS_TOP - BOSS_UP + 4 };  // 날 쳐다보는 팀장님의 반짝이는 민머리 정수리
  const DART_EXIT = { x: 150, y: H + 12 };                            // 내 오른쪽 어깨 너머 화면 밖
  const DART_ENTER = { x: MIRROR.x + MIRROR.w + 4, y: MIRROR.y - 6 };            // 거울 오른쪽 위 끝에서 들어와 정수리에 콕
  // 일어선 동료 그림의 칸 좌표 → 화면 좌표 (오른쪽 줄 동료는 좌우가 뒤집힘)
  function standPos(c, cx, cy) {
    const left = c.x - 11.5 * c.sc, top = c.feet - 30 * c.sc;
    const x = left + cx * c.sc;
    return { x: c.side < 0 ? x : 2 * Math.round(c.x) - x, y: top + cy * c.sc };
  }
  function blowpipe(c) {
    const m = standPos(c, SHOOT_MOUTH[0], SHOOT_MOUTH[1]);        // 정면을 보고 막대기를 문 입
    const dx = DART_EXIT.x - m.x, dy = DART_EXIT.y - m.y, l = Math.hypot(dx, dy);
    return { mx: m.x, my: m.y, ux: dx / l, uy: dy / l, len: 11 * c.sc };
  }
  function drawCoworkers() {
    COWORKERS.forEach((c, idx) => {
      const aiming = (s.feverPhase === 'aim' || s.feverPhase === 'fly') && idx === s.shooter;
      const dancing = feverOn();                                          // 팀장님이 잠든 사이 다 같이 춤
      const rows = aiming || dancing ? EMPTY_CHAIR : COWORKER_SIDE[c.long ? 1 : 0][c.glasses ? 1 : 0];
      const h = 24 * c.sc;
      const top = c.feet - h;
      // 내가 팀장님께 들키면 다들 깜짝 놀라 타자를 멈추고 펄쩍 (사람마다 조금씩 늦게)
      const shockT = s.boss.st === 'caught' ? s.boss.t - c.ph * 0.04 : -1;
      const shocked = shockT >= 0;
      const bob = aiming || dancing ? 0 : shocked ? -Math.round(Math.max(0, Math.sin(Math.min(1, shockT / 0.35) * Math.PI)) * 3 * c.sc) : Math.floor(s.time * 5 + c.ph * 3) % 2;
      // 책상 (손이 닿는 높이) + 옆에서 본 모니터
      const deskY = Math.round(top + 13.4 * c.sc);
      const near = c.side < 0 ? c.x - 14.6 * c.sc : c.x + 14.6 * c.sc;   // 손 쪽 끝
      const far = near + c.side * 10 * c.sc;                               // 짧은 1인용 책상
      const dx0 = Math.round(Math.min(near, far)), dx1 = Math.round(Math.max(near, far));
      ctx.fillStyle = '#0d0e18'; ctx.fillRect(dx0, deskY - 1, dx1 - dx0, Math.round(4 + c.sc));
      ctx.fillStyle = '#b07a4f'; ctx.fillRect(dx0, deskY, dx1 - dx0, Math.round(2 + c.sc));
      ctx.fillStyle = '#0d0e18';
      ctx.fillRect(dx0 + 2, deskY + 2, 2, c.feet - deskY - 2); ctx.fillRect(dx1 - 4, deskY + 2, 2, c.feet - deskY - 2); // 책상 다리
      const mx = Math.round(c.side < 0 ? near - 7 * c.sc : near + 5 * c.sc);
      const mh = Math.round(9 * c.sc), mw = Math.round(2 * c.sc);
      ctx.fillStyle = '#0d0e18'; ctx.fillRect(mx - 1, deskY - mh - 1, mw + 2, mh + 2);
      ctx.fillStyle = '#3a3e4c'; ctx.fillRect(mx, deskY - mh, mw, mh);
      ctx.fillStyle = '#7fb6e8'; ctx.fillRect(c.side < 0 ? mx + mw - 1 : mx, deskY - mh + 1, 1, mh - 2); // 화면 불빛
      // 동료 (왼쪽 줄은 그대로, 오른쪽 줄은 좌우 반전) — 의자 등받이(14칸 지점)가 c.x 에 오게
      // 외치는 동안엔 얼굴이 시뻘게지고 씩씩대며 몸이 부들부들
      const ranting = aiming && s.feverPhase === 'aim' && s.feverT < RANT_T;
      const colors = { ...COL, H: c.hair, S: c.shirt, ...(ranting ? { F: COL.A, f: '#e8705c' } : {}) };
      const flip = () => { ctx.translate(Math.round(c.x) * 2, 0); ctx.scale(-1, 1); };
      ctx.save();
      if (c.side > 0) flip();
      const cell = c.sc / FINE;
      drawFine(ctx, rows, c.x - 14 * c.sc, top + bob, cell, colors);
      // 일어선 모습 (빈 의자 앞에 서서 대롱을 붊)
      const shake = ranting ? (Math.floor(s.feverT * 20) % 2 ? 1 : -1) : 0;
      if (aiming) drawFine(ctx, COWORKER_SHOOT[c.long ? 1 : 0][c.glasses ? 1 : 0], c.x - 11.5 * c.sc + shake, c.feet - 30 * c.sc, cell, colors); // 정면을 보고 쏨
      // 춤: 사람마다 정해진 춤을 빠른 박자로 오두방정 떨며
      else if (dancing) {
        const act = s.dances[idx] || 'flail';
        const beat = Math.floor(s.time * 6 + c.ph * 3);
        const L = c.long ? 1 : 0, G = c.glasses ? 1 : 0;
        let sx = c.x - 11.5 * c.sc, sy = c.feet - 30 * c.sc;
        if (act === 'desk') {
          // 책상 위에 올라가 폴짝폴짝 (왼쪽 줄 기준 좌표, 오른쪽 줄은 뒤집혀 그려짐)
          sx = c.x - 19.6 * c.sc - 8 * c.sc;
          sy = deskY - 29.4 * c.sc + (beat % 2 ? -Math.round(3 * c.sc) : 0);
          drawFine(ctx, COWORKER_DANCE[L][G][beat % 4], sx, sy, cell, colors);
        } else if (act === 'twerk') {
          drawFine(ctx, COWORKER_TWERK[L][G][beat % 2], sx, sy, cell, colors);
        } else if (act === 'keyboard') {
          const f = Math.floor(s.time * 5 + c.ph) % 2;
          const hop = f ? -Math.round(c.sc) : 0;
          drawFine(ctx, COWORKER_KEYBOARD[L][G][f], sx, sy + hop, cell, colors);
          // 두 손 사이에 들린 키보드 (손 너머로 조금 더 길게)
          const [h1, h2] = KEYBOARD_HANDS[f];
          const ax = sx + h1[0] * c.sc, ay = sy + hop + h1[1] * c.sc, bx2 = sx + h2[0] * c.sc, by2 = sy + hop + h2[1] * c.sc;
          ctx.save();
          ctx.translate((ax + bx2) / 2, (ay + by2) / 2 - c.sc);
          ctx.rotate(Math.atan2(by2 - ay, bx2 - ax));
          const kl = Math.hypot(bx2 - ax, by2 - ay) + 5 * c.sc, kh = 3 * c.sc;
          ctx.fillStyle = '#0d0e18'; ctx.fillRect(-kl / 2 - 0.5, -kh / 2 - 0.5, kl + 1, kh + 1);
          ctx.fillStyle = '#3a3d55'; ctx.fillRect(-kl / 2, -kh / 2, kl, kh);
          ctx.fillStyle = '#c7ccd6';
          for (let i = 0; i < 7; i++) { ctx.fillRect(-kl / 2 + 1 + i * (kl - 2) / 7, -kh / 2 + 0.5, (kl - 2) / 7 - 0.5, kh / 2 - 0.75); ctx.fillRect(-kl / 2 + 1 + i * (kl - 2) / 7, 0.25, (kl - 2) / 7 - 0.5, kh / 2 - 0.75); }
          ctx.restore();
        } else if (act === 'zerotwo') {
          // 제로투: 두 박자마다 좌우로 살랑, 살짝 통통
          const f = Math.floor(s.time * 3 + c.ph) % 2;
          drawFine(ctx, COWORKER_ZEROTWO[L][G][f], sx, sy - (beat % 2 ? Math.round(c.sc) : 0), cell, colors);
        } else if (act === 'cocaine') {
          // 코카인: 빠른 4박자로 팔 찌르기 + 발차기, 들썩들썩
          const f = Math.floor(s.time * 8 + c.ph * 2) % 4;
          drawFine(ctx, COWORKER_COCAINE[L][G][f], sx, sy - (f % 2 ? 0 : Math.round(1.5 * c.sc)), cell, colors);
        } else if (act === 'shuffle') {
          // 셔플: 빠른 4박자 + 제자리에서 좌우로 스르륵 미끄러짐
          const f = Math.floor(s.time * 8 + c.ph * 2) % 4;
          const glide = Math.round(Math.sin(s.time * 2.5 + c.ph * 3) * 2.5 * c.sc);
          drawFine(ctx, COWORKER_SHUFFLE[L][G][f], sx + glide, sy - (f % 2 ? 0 : Math.round(c.sc)), cell, colors);
        } else if (act === 'guitar') {
          // 키보드 기타: 헤드뱅잉하며 줄을 퉁김
          const f = Math.floor(s.time * 7 + c.ph) % 2;
          drawFine(ctx, COWORKER_GUITAR[L][G][f], sx, sy, cell, colors);
          // 기타처럼 비스듬히 멘 키보드 (줄 잡는 쪽이 더 높게), 퉁기는 손은 키보드 위로
          const ax = sx + GUITAR_NECK[0] * c.sc, ay = sy + GUITAR_NECK[1] * c.sc, bx2 = sx + GUITAR_BODY[0] * c.sc, by2 = sy + GUITAR_BODY[1] * c.sc;
          ctx.save();
          ctx.translate((ax + bx2) / 2, (ay + by2) / 2);
          ctx.rotate(Math.atan2(by2 - ay, bx2 - ax));
          const kl = Math.hypot(bx2 - ax, by2 - ay) + 2 * c.sc, kh = 3 * c.sc;
          ctx.fillStyle = '#0d0e18'; ctx.fillRect(-kl / 2 - 0.5, -kh / 2 - 0.5, kl + 1, kh + 1);
          ctx.fillStyle = '#3a3d55'; ctx.fillRect(-kl / 2, -kh / 2, kl, kh);
          ctx.fillStyle = '#c7ccd6';
          for (let i = 0; i < 7; i++) { ctx.fillRect(-kl / 2 + 1 + i * (kl - 2) / 7, -kh / 2 + 0.5, (kl - 2) / 7 - 0.5, kh / 2 - 0.75); ctx.fillRect(-kl / 2 + 1 + i * (kl - 2) / 7, 0.25, (kl - 2) / 7 - 0.5, kh / 2 - 0.75); }
          ctx.restore();
          const ph = GUITAR_POSES[f].arm2[2];
          ctx.fillStyle = '#0d0e18'; ctx.fillRect(sx + (ph[0] - 1.1) * c.sc, sy + (ph[1] - 1.1) * c.sc, 2.2 * c.sc, 2.2 * c.sc);
          ctx.fillStyle = COL.F; ctx.fillRect(sx + (ph[0] - 0.8) * c.sc, sy + (ph[1] - 0.8) * c.sc, 1.6 * c.sc, 1.6 * c.sc);
        } else {
          // 막춤: 크게 펄쩍펄쩍
          const hop = beat % 2 ? -Math.round(4 * c.sc) : 0;
          drawFine(ctx, COWORKER_DANCE[L][G][(beat * 3) % 4], sx, sy + hop, cell, colors);
        }
      }
      ctx.restore();
      // 깜짝 놀란 "!" (머리 위에서 깜빡)
      if (shocked && Math.floor(shockT * 8) % 4 !== 3) {
        const hx = Math.round(c.x + c.side * 3.8 * c.sc), hy = Math.round(top + bob - 9);
        ctx.fillStyle = '#0d0e18'; ctx.fillRect(hx - 3, hy - 1, 7, 10);
        ctx.fillStyle = '#ffffff'; ctx.fillRect(hx - 2, hy, 5, 8);
        ctx.fillStyle = '#e74c3c'; ctx.fillRect(hx, hy + 1, 1, 4); ctx.fillRect(hx, hy + 6, 1, 1);
      }
      if (aiming) {
        // 수면총: 아주 얇은 나뭇가지 (마디 하나와 짧은 잔가지)
        drawBlowgun(blowpipe(c));
        const hpos = standPos(c, 8, 0);
        if (ranting) {
          // 팀장님한테 쌓인 화풀이: 말풍선 + 머리 위 빨간 핏대
          const hx = Math.round(hpos.x), hy = Math.round(hpos.y);
          ctx.font = '10px Galmuri9, monospace'; ctx.textAlign = 'center';
          const text = '빌어먹을 회사!';
          const tw = Math.ceil(ctx.measureText(text).width) + 8;
          const bx = clamp(hx - tw / 2, 2, W - tw - 2), by = hy - 22 + (Math.floor(s.feverT * 12) % 2);
          ctx.fillStyle = '#0d0e18'; ctx.fillRect(bx - 1, by - 1, tw + 2, 15);
          ctx.fillStyle = '#ffffff'; ctx.fillRect(bx, by, tw, 13);
          ctx.fillStyle = '#0d0e18'; ctx.fillRect(clamp(hx - 2, bx + 2, bx + tw - 6), by + 13, 4, 3);
          ctx.fillStyle = '#ffffff'; ctx.fillRect(clamp(hx - 1, bx + 3, bx + tw - 5), by + 13, 2, 2);
          ctx.fillStyle = '#c0392b'; ctx.fillText(text, bx + tw / 2, by + 10);
          const vx = hx + (c.side > 0 ? -7 : 5), vy = hy - 4;   // 핏대 (빠직)
          ctx.fillStyle = '#e74c3c';
          ctx.fillRect(vx, vy, 1, 2); ctx.fillRect(vx + 3, vy, 1, 2); ctx.fillRect(vx, vy + 3, 1, 2); ctx.fillRect(vx + 3, vy + 3, 1, 2);
          ctx.fillRect(vx - 1, vy + 1, 2, 1); ctx.fillRect(vx + 3, vy + 1, 2, 1); ctx.fillRect(vx - 1, vy + 3, 2, 1); ctx.fillRect(vx + 3, vy + 3, 2, 1);
        } else if (s.feverPhase === 'aim') {                                                          // 후욱!
          ctx.font = '10px Galmuri9, monospace'; ctx.textAlign = 'center';
          ctx.fillStyle = '#0d0e18'; ctx.fillText('후욱!', Math.round(hpos.x) + 1, Math.round(hpos.y) - 3);
          ctx.fillStyle = '#ffcd75'; ctx.fillText('후욱!', Math.round(hpos.x), Math.round(hpos.y) - 4);
        }
      }
    });
  }
  // 날아가는 독침 (대롱 끝 → 거울 속 팀장님 목)
  // 피버 때 사무실에 둥실둥실 떠오르는 음표
  function drawNotes() {
    if (!feverOn()) return;
    // 글꼴 기호(♪) 대신 도트로 직접 찍음 (휴대폰이 기호용 글꼴을 찾느라 처음에 버벅이지 않게)
    const cols = ['#ff77a8', '#ffcd75', '#41a6f6', '#a7f070'];
    const note = (x, y, c, dbl) => {
      ctx.fillStyle = c;
      ctx.fillRect(x, y + 5, 3, 2); ctx.fillRect(x + 2, y, 1, 6); ctx.fillRect(x + 3, y, 2, 1); ctx.fillRect(x + 4, y + 1, 1, 1); // 음표 머리·기둥·꼬리
      if (dbl) { ctx.fillRect(x + 5, y + 5, 3, 2); ctx.fillRect(x + 7, y, 1, 6); ctx.fillRect(x + 3, y, 4, 1); }                     // 이어진 두 음표
    };
    for (let i = 0; i < 6; i++) {
      const k = (s.time * 0.5 + i / 6) % 1;
      const x = Math.round(14 + ((i * 53) % 150) + Math.sin(s.time * 3 + i) * 5), y = Math.round(144 - k * 90);
      ctx.globalAlpha = Math.min(1, (1 - k) * 2);
      note(x + 1, y + 1, '#0d0e18', i % 2 === 0);
      note(x, y, cols[i % 4], i % 2 === 0);
    }
    ctx.globalAlpha = 1;
  }
  // 독침 한 개: (x, y) 가 바늘 끝, (ux, uy) 날아가는 방향, sz 굵기(가까울수록 큼)
  // 수면총 그리기: 정면을 보고 화면 쪽(내 어깨 너머)을 겨누는 나무 막대기.
  // 굵기 2px 갈색 줄기 + 1px 검은 테두리, 가운데 짙은 마디 하나, 끝은 짙은 색으로 잘린 단면
  const BLOWGUN_LEN = 0.8;                                                                // 막대기 길이 비율
  function drawBlowgun(p) {
    const L = p.len * BLOWGUN_LEN;
    const sq = (x, y, s, col) => { ctx.fillStyle = col; ctx.fillRect(Math.round(x - s / 2), Math.round(y - s / 2), s, s); };
    for (let i = 0; i <= L; i += 0.5) sq(p.mx + p.ux * i, p.my + p.uy * i, 4, '#0d0e18');
    for (let i = 0; i <= L; i += 0.5) sq(p.mx + p.ux * i, p.my + p.uy * i, 2, i > L * 0.45 && i < L * 0.55 ? '#4a2e18' : '#8a5a32');
    sq(p.mx + p.ux * L, p.my + p.uy * L, 2, '#5a3a20');                                   // 막대기 끝 단면
  }
  function dartAt(x, y, ux, uy, sz, trail = true) {
    const L = sz * 4;
    ctx.fillStyle = 'rgba(255,255,255,0.45)';                                            // 꼬리 바람
    if (trail) for (let i = 1; i <= 3; i++) ctx.fillRect(Math.round(x - ux * (L + i * sz * 2)), Math.round(y - uy * (L + i * sz * 2)), Math.max(1, sz - 1), Math.max(1, sz - 1));
    for (let i = 0; i <= L; i++) {                                                       // 테두리
      ctx.fillStyle = '#0d0e18'; ctx.fillRect(Math.round(x - ux * i - sz / 2) - 1, Math.round(y - uy * i - sz / 2) - 1, sz + 2, sz + 2);
    }
    for (let i = 0; i <= L; i++) {
      ctx.fillStyle = i < sz * 1.5 ? '#c8ccd6' : i > L - sz * 1.5 ? '#ffcd75' : '#e74c3c'; // 바늘 · 몸통 · 깃털
      ctx.fillRect(Math.round(x - ux * i - sz / 2), Math.round(y - uy * i - sz / 2), sz, sz);
    }
  }
  // 날아가는 독침 (1) 대롱 끝 → 내 어깨 너머로 커지며 날아와 화면 밖으로 사라짐
  function drawDart() {
    if (s.feverPhase !== 'fly') return;
    const k = s.feverT / FLY_T;
    if (k > FLY_OUT) return;
    const p = blowpipe(COWORKERS[s.shooter]);
    const t = k / FLY_OUT, e = t * t;                                                     // 다가올수록 빨라짐
    const sx = p.mx + p.ux * p.len * BLOWGUN_LEN, sy = p.my + p.uy * p.len * BLOWGUN_LEN; // 막대기 끝에서 출발
    dartAt(lerp(sx, DART_EXIT.x, e), lerp(sy, DART_EXIT.y, e), p.ux, p.uy, Math.round(1 + e * 3));
  }
  // 날아가는 독침 (2) 거울 속: 거울 끝에서 나타나 작아지며 팀장님 목으로
  function drawDartInMirror() {
    if (s.feverPhase !== 'fly') return;
    const k = s.feverT / FLY_T;
    if (k < FLY_IN) return;
    const t = Math.min(1, (k - FLY_IN) / (1 - FLY_IN));
    const dx = DART_TARGET.x - DART_ENTER.x, dy = DART_TARGET.y - DART_ENTER.y, l = Math.hypot(dx, dy);
    dartAt(lerp(DART_ENTER.x, DART_TARGET.x, t), lerp(DART_ENTER.y, DART_TARGET.y, t), dx / l, dy / l, Math.max(1, Math.round(3 - t * 2)));
  }

  // 거울 아래 디지털 점수판: 지금 내 점수를 실시간으로 (피버 중엔 x2 표시)
  // [Alt+Tab] 을 누르고 있으면 평범한 탁상시계로 변신 (벽시계와 같은 시각, 오후 1시부터)
  function drawScoreBoard() {
    const x = 124, y = 246, w = 52, h = 20;
    ctx.fillStyle = '#0d0e18'; ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
    ctx.fillStyle = '#26283a'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#10241a'; ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
    ctx.font = '8px Galmuri9, monospace';
    if (s.screen === 'work') {
      const mins = Math.floor(13 * 60 + s.time);
      const hh = String(Math.floor(mins / 60) % 24).padStart(2, '0');
      const mm = String(mins % 60).padStart(2, '0');
      const colon = Math.floor(s.time * 2) % 2 ? ':' : ' ';   // 가운데 : 가 깜빡
      ctx.textAlign = 'left'; ctx.fillStyle = '#5f9d6e'; ctx.fillText('PM', x + 4, y + 13);
      ctx.textAlign = 'right'; ctx.fillStyle = '#7ef0a0'; ctx.fillText(`${hh}${colon}${mm}`, x + w - 4, y + 13);
      return;
    }
    ctx.textAlign = 'left';
    ctx.fillStyle = feverOn() && Math.floor(s.time * 6) % 2 ? '#ffcd75' : '#5f9d6e';
    ctx.fillText(feverOn() ? 'x2' : '점수', x + 4, y + 13);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#7ef0a0';
    ctx.fillText(`${s.score}`, x + w - 4, y + 13);
  }

  // 내 책상 위 키보드와 마우스 (누르고 있으면 키보드 불빛이 파랗게)
  function drawKeyboard() {
    const kx = 34, ky = 244, kw = 70, kh = 16;
    ctx.fillStyle = '#0d0e18'; ctx.fillRect(kx - 1, ky - 1, kw + 2, kh + 2);
    ctx.fillStyle = '#3a3d55'; ctx.fillRect(kx, ky, kw, kh);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 11; c++) {
      const f = Math.floor(s.time * 14);                                   // 1초에 14번 바뀜
      const v = Math.sin((r * 11 + c) * 12.9898 + f * 78.233) * 43758.5453;
      const lit = s.holding && v - Math.floor(v) < 0.1;                     // 매번 무작위 키 몇 개만
      ctx.fillStyle = lit ? '#8fd0ff' : '#c7ccd6';
      ctx.fillRect(kx + 3 + c * 6, ky + 2 + r * 4, 4, 3);
    }
    ctx.fillStyle = '#c7ccd6'; ctx.fillRect(kx + 15, ky + 13, 36, 2); // 스페이스바
    // 마우스와 선
    ctx.fillStyle = '#0d0e18'; ctx.fillRect(110, 245, 9, 13);
    ctx.fillStyle = '#f4f4f4'; ctx.fillRect(111, 246, 7, 11);
    ctx.fillStyle = '#9aa0ad'; ctx.fillRect(114, 246, 1, 4);
    ctx.fillStyle = '#3a3d55'; ctx.fillRect(114, 240, 1, 5); ctx.fillRect(104, 240, 10, 1);
  }

  // 거울 속 팀장님 모습
  function bossSprite() {
    const st = s.boss.st;
    if (st === 'look') return BOSS.look;
    if (st === 'caught') return BOSS.angry;
    if (st === 'sleep') {
      // 맞자마자 고개가 툭 떨어지며 꺾이고, 그 뒤엔 꾸벅꾸벅
      return sleepPose(s.boss.t).rows;
    }
    if (st === 'peek') return BOSS.peek;
    if (turning()) return BOSS.side;
    return BOSS.back;
  }
  const facing = () => ['look', 'caught', 'sleep'].includes(s.boss.st);       // 의자를 돌려 날 보고 있음 (기절도 날 본 채로)
  const turning = () => ['turn', 'turnback', 'faketurn'].includes(s.boss.st); // 의자를 돌리는 중 (옆모습)

  function drawBoss() {
    const st = s.boss.st;
    const rows = bossSprite();
    const angry = st === 'caught';
    const colors = angry ? { ...COL, F: COL.A, f: '#e8705c' } : COL;
    // 움찔: 고개를 살짝 갸웃, 버럭: 벌떡 일어남, 일할 땐 타자 치며 어깨가 들썩
    let dx = 0, dy = 0;
    if (st === 'twitch') dx = Math.floor(s.boss.t * 10) % 2 ? 2 : 0;
    else if (st === 'work') dy = Math.floor(s.time * 6) % 2;
    else if (angry) dy = -Math.round(Math.min(1, s.boss.t / 0.15) * 8);
    else if (st === 'peek') dx = s.boss.t < 0.08 ? 1 : 0;      // 고개를 휙
    if (facing() || turning()) dy -= BOSS_UP;
    const w = rows[0].length * BOSS_SC;
    drawRows(ctx, rows, BOSS_X - w / 2 + dx, BOSS_TOP + dy, BOSS_SC, colors);
  }

  // 팀장님 의자: 등지고 있으면 등받이가 몸을 가리고, 돌아앉으면 몸 뒤에 보임
  function drawChair() {
    const c = CHAIR;
    // 의자를 돌리는 중엔 등받이가 옆으로 돌아가 몸 뒤에 좁게 보임
    if (turning()) {
      const x = c.x + c.w - 8, y = c.y - 12, h = c.h + 12;
      ctx.fillStyle = '#0d0e18'; ctx.fillRect(x - 1, y - 1, 9, h + 2);
      ctx.fillStyle = '#3a3e4c'; ctx.fillRect(x, y, 7, h);
      return;
    }
    const turned = facing();
    const y = turned ? c.y - 12 : c.y;
    const h = turned ? c.h + 12 : c.h;
    ctx.fillStyle = '#0d0e18'; ctx.fillRect(c.x - 1, y - 1, c.w + 2, h + 2);
    ctx.fillStyle = turned ? '#3a3e4c' : '#4a4f60'; ctx.fillRect(c.x, y, c.w, h);
    if (!turned) { ctx.fillStyle = '#5a6074'; ctx.fillRect(c.x + 2, y + 2, c.w - 4, 2); }
  }

  // 책상 위 탁상 거울: 등 뒤에 앉은 팀장님이 비침 (좌우가 뒤집혀 보임). 위험하면 테두리가 빨갛게 깜빡
  function drawMirror() {
    const m = MIRROR;
    const cxm = m.x + m.w / 2;
    // 받침
    ctx.fillStyle = '#0d0e18'; ctx.fillRect(cxm - 5, m.y + m.h, 10, DESK_Y - m.y - m.h + 4); ctx.fillRect(cxm - 15, DESK_Y + 2, 30, 6);
    ctx.fillStyle = '#e8c5d0'; ctx.fillRect(cxm - 4, m.y + m.h, 8, DESK_Y - m.y - m.h + 3); ctx.fillRect(cxm - 14, DESK_Y + 3, 28, 4);
    // 테두리
    const warn = danger() && Math.floor(s.time * 10) % 2;
    ctx.fillStyle = '#0d0e18'; ctx.fillRect(m.x - 4, m.y - 4, m.w + 8, m.h + 8);
    ctx.fillStyle = warn ? '#e74c3c' : '#f2b8c8'; ctx.fillRect(m.x - 3, m.y - 3, m.w + 6, m.h + 6);
    ctx.fillStyle = warn ? '#ff8f7a' : '#fbd9e3'; ctx.fillRect(m.x - 3, m.y - 3, m.w + 6, 1);
    ctx.fillStyle = '#0d0e18'; ctx.fillRect(m.x - 1, m.y - 1, m.w + 2, m.h + 2);
    ctx.save();
    ctx.beginPath(); ctx.rect(m.x, m.y, m.w, m.h); ctx.clip();
    ctx.translate(m.x * 2 + m.w, 0); ctx.scale(-1, 1); // 거울이라 좌우 반전
    // 등 뒤 사무실
    ctx.fillStyle = '#d9ccb4'; ctx.fillRect(m.x, m.y, m.w, m.h);
    ctx.fillStyle = '#5a6070'; ctx.fillRect(m.x + 3, m.y + 4, 14, 12);
    ctx.fillStyle = '#9fd3ff'; ctx.fillRect(m.x + 4, m.y + 5, 12, 10);
    ctx.fillStyle = '#b07a4f'; ctx.fillRect(m.x, m.y + 36, m.w, 4);
    if (facing() || turning()) { drawChair(); drawBoss(); } else { drawBoss(); drawChair(); }
    ctx.restore();
    // 유리 반사광
    ctx.save();
    ctx.beginPath(); ctx.rect(m.x, m.y, m.w, m.h); ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    for (let i = 0; i < 9; i++) { ctx.fillRect(m.x + 4 + i * 2, m.y + 22 - i * 3, 2, 3); ctx.fillRect(m.x + 10 + i * 2, m.y + 24 - i * 3, 1, 3); }
    ctx.fillStyle = 'rgba(160,200,230,0.12)'; ctx.fillRect(m.x, m.y, m.w, m.h);
    drawDartInMirror();
    if (s.boss.st === 'sleep') {
      // 목에 꽂힌 독침
      // 정수리에 꽂힌 독침 (고개가 꺾이면 같이 기울어짐)
      const p = sleepScalp(sleepPose(s.boss.t));
      const c = Math.cos(p.rot), sn = Math.sin(p.rot), ux = -0.45, uy = 0.89; // 머리 안쪽으로 비스듬히, 꼬리는 위로 솟게
      dartAt(p.x, p.y + 2, c * ux - sn * uy, sn * ux + c * uy, 2, false);
      // Zzz 가 둥실둥실
      ctx.font = '8px Galmuri9, monospace'; ctx.textAlign = 'left';
      for (let i = 0; i < 3; i++) {
        const k = (s.time * 0.8 + i / 3) % 1;
        ctx.globalAlpha = 1 - k;
        ctx.fillStyle = '#29366f';
        ctx.fillText('Z', Math.round(BOSS_X + 8 + k * 8), Math.round(BOSS_TOP + 6 - k * 14));
      }
      ctx.globalAlpha = 1;
    }
    ctx.restore();
    return { x: m.x, y: m.y, w: m.w };
  }

  function drawMyMonitor() {
    const cxm = MON.x + MON.w / 2;
    // 받침
    ctx.fillStyle = '#0d0e18'; ctx.fillRect(cxm - 7, MON.y + MON.h, 14, DESK_Y - MON.y - MON.h + 4); ctx.fillRect(cxm - 19, DESK_Y + 2, 38, 6);
    ctx.fillStyle = '#3a3d55'; ctx.fillRect(cxm - 6, MON.y + MON.h, 12, DESK_Y - MON.y - MON.h + 3); ctx.fillRect(cxm - 18, DESK_Y + 3, 36, 4);
    ctx.fillStyle = '#0d0e18'; ctx.fillRect(MON.x - 1, MON.y - 1, MON.w + 2, MON.h + 2);
    ctx.fillStyle = '#26283a'; ctx.fillRect(MON.x, MON.y, MON.w, MON.h);
    ctx.fillStyle = '#3a3d55'; ctx.fillRect(MON.x + 2, MON.y + 1, MON.w - 4, 1);
    ctx.save();
    ctx.beginPath(); ctx.rect(SCR.x, SCR.y, SCR.w, SCR.h); ctx.clip();
    if (s.screen === 'game') drawMiniGame(); else drawCode();
    if (s.flash > 0) { ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fillRect(SCR.x, SCR.y, SCR.w, SCR.h); }
    if (feverOn() && s.screen === 'game') { // 피버 중 x2 표시
      const blink = Math.floor(s.time * 6) % 2;
      ctx.fillStyle = '#0d0e18'; ctx.fillRect(SCR.x + SCR.w - 23, SCR.y + 10, 22, 11);
      ctx.fillStyle = blink ? '#ef7d57' : '#ffcd75'; ctx.fillRect(SCR.x + SCR.w - 22, SCR.y + 11, 20, 9);
      ctx.font = '8px Galmuri9, monospace'; ctx.textAlign = 'center';
      ctx.fillStyle = '#0d0e18'; ctx.fillText('x2', SCR.x + SCR.w - 12, SCR.y + 18);
    }
    ctx.restore();
    ctx.fillStyle = s.screen === 'game' ? '#38b764' : '#41a6f6';
    ctx.fillRect(MON.x + MON.w - 6, MON.y + MON.h - 3, 3, 2);
  }

  // 모니터 속 DS 게임 (위쪽 막대 + 게임마다 다른 장면). 화면 크기에 맞춰 비율로 배치
  function drawMiniGame() {
    const { x, y, w, h } = SCR;
    const g = MINI_GAMES[s.game];
    const t = s.mt;
    const top = y + 8, gh = h - 8;
    const X = (f) => Math.round(x + w * f), Y = (f) => Math.round(top + gh * f);
    if (g.id === 'dodge') {
      const bands = ['#4a8fe0', '#5a9be6', '#6aa8ec', '#7bb5f1', '#8cc2f6'];
      bands.forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(x, Y(i / 5), w, Math.ceil(gh / 5) + 1); });
      for (const st of s.stars) {
        const sx = Math.round(st.x), sy = Math.round(st.y);
        ctx.fillStyle = 'rgba(255,205,117,0.5)'; ctx.fillRect(sx, sy - 4, 1, 3);
        ctx.fillStyle = '#ffcd75'; ctx.fillRect(sx - 1, sy, 3, 1); ctx.fillRect(sx, sy - 1, 1, 3);
      }
      ctx.fillStyle = '#38b764'; ctx.fillRect(x, y + h - 5, w, 5);
      ctx.fillStyle = '#a7f070'; ctx.fillRect(x, y + h - 5, w, 1);
      drawRows(ctx, MINI.rabbit, Math.round(s.rx - 3), y + h - 13, 1, COL);
    } else if (g.id === 'mole') {
      ctx.fillStyle = '#38b764'; ctx.fillRect(x, top, w, gh);
      ctx.fillStyle = '#a7f070'; ctx.fillRect(x, top, w, 1);
      const holes = [[X(0.2), Y(0.42)], [X(0.5), Y(0.42)], [X(0.8), Y(0.42)], [X(0.35), Y(0.85)], [X(0.65), Y(0.85)]];
      const up = Math.floor(t * 1.6) % holes.length;
      holes.forEach(([hx, hy], i) => {
        ctx.fillStyle = '#0d0e18'; ctx.fillRect(hx - 7, hy, 14, 3); ctx.fillRect(hx - 5, hy - 1, 10, 5);
        if (i === up) {
          const k = Math.min(1, ((t * 1.6) % 1) * 4);
          ctx.save(); ctx.beginPath(); ctx.rect(hx - 8, hy - 12, 16, 13); ctx.clip();
          drawRows(ctx, MINI.mole, hx - 4, hy + 2 - Math.round(k * 8), 1, COL);
          ctx.restore();
          if (((t * 1.6) % 1) > 0.6) { // 뿅망치가 내려침
            ctx.fillStyle = '#c0392b'; ctx.fillRect(hx - 2, hy - 15, 8, 5);
            ctx.fillStyle = '#ffcd75'; ctx.fillRect(hx - 3, hy - 15, 1, 5); ctx.fillRect(hx + 6, hy - 15, 1, 5);
            ctx.fillStyle = '#8a5a3c'; ctx.fillRect(hx + 4, hy - 20, 2, 6);
          }
        }
      });
    } else if (g.id === 'penguin') {
      ctx.fillStyle = '#1d5fa3'; ctx.fillRect(x, top, w, gh);
      ctx.fillStyle = '#3d86cc';
      for (let i = 0; i < 5; i++) ctx.fillRect(x + ((i * 29 + t * 10) % w), top + 5 + i * 9, 5, 1);
      // 얼음 세 개: 위 얼음들은 좌우로 왔다 갔다
      const cxs = x + w / 2;
      const floes = [[cxs, Y(0.86)], [cxs + Math.sin(t * 2) * w * 0.2, Y(0.56)], [cxs + Math.sin(t * 2 + 2) * w * 0.24, Y(0.26)]];
      floes.forEach(([fx, fy]) => {
        ctx.fillStyle = '#9cc8ec'; ctx.fillRect(Math.round(fx) - 12, fy + 2, 24, 2);
        ctx.fillStyle = '#eef8ff'; ctx.fillRect(Math.round(fx) - 12, fy - 1, 24, 3);
      });
      const hop = Math.round(Math.sin(((t * 1.2) % 1) * Math.PI) * 11);
      drawRows(ctx, MINI.penguin, Math.round(cxs) - 3, Y(0.86) - 7 - hop, 1, COL);
    } else {
      // 격투: 두 캐릭터가 번갈아 주먹질
      ctx.fillStyle = '#29366f'; ctx.fillRect(x, top, w, gh);
      ctx.fillStyle = '#3b5dc9'; ctx.fillRect(x, top + gh - 8, w, 8);
      const bw = Math.round(w * 0.4);
      ctx.fillStyle = '#0d0e18'; ctx.fillRect(x + 4, top + 3, bw, 4); ctx.fillRect(x + w - 4 - bw, top + 3, bw, 4);
      ctx.fillStyle = '#ffcd75';
      ctx.fillRect(x + 5, top + 4, bw - 2 - (Math.floor(t * 3) % 20), 2);
      ctx.fillRect(x + w - 3 - bw, top + 4, bw - 2 - (Math.floor(t * 4) % 24), 2);
      const fighter = (fx, dir, shirt, punch) => {
        const fy = top + gh - 8 - 25;
        ctx.fillStyle = '#0d0e18'; ctx.fillRect(fx - 4, fy - 1, 9, 9);
        ctx.fillStyle = '#e8b796'; ctx.fillRect(fx - 3, fy, 7, 7);
        ctx.fillStyle = '#0d0e18'; ctx.fillRect(fx - 4, fy + 8, 9, 11);
        ctx.fillStyle = shirt; ctx.fillRect(fx - 3, fy + 9, 7, 9);
        ctx.fillStyle = '#29366f'; ctx.fillRect(fx - 3, fy + 18, 3, 7); ctx.fillRect(fx + 1, fy + 18, 3, 7);
        ctx.fillStyle = '#e8b796'; ctx.fillRect(fx + dir * (punch ? 6 : 3), fy + 10, dir * (punch ? 7 : 3), 3);
      };
      const turn = Math.floor(t * 3) % 2;
      fighter(X(0.39), 1, '#c0392b', turn === 0);
      fighter(X(0.61), -1, '#41a6f6', turn === 1);
      if (Math.floor(t * 6) % 2) { ctx.fillStyle = '#ffcd75'; ctx.fillRect(X(0.5) - 1 + (turn ? -2 : 2), top + gh - 26, 3, 3); }
    }
    // DS 화면 느낌의 위쪽 막대 (지금 하는 게임 이름)
    ctx.fillStyle = '#29366f'; ctx.fillRect(x, y, w, 8);
    ctx.font = '8px Galmuri9, monospace'; ctx.textAlign = 'left';
    ctx.fillStyle = '#ffcd75'; ctx.fillText('HYO DS', x + 2, y + 7);
    ctx.fillStyle = '#f4f4f4'; ctx.fillText(g.name, x + 32, y + 7);
  }

  function drawCode() {
    const { x, y, w, h } = SCR;
    ctx.fillStyle = '#1e1e1e'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#333333'; ctx.fillRect(x, y, 10, h);
    ctx.fillStyle = '#858585'; ctx.fillRect(x + 3, y + 6, 4, 4); ctx.fillRect(x + 3, y + 14, 4, 4);
    ctx.fillStyle = '#252526'; ctx.fillRect(x + 10, y, w - 10, 9);
    ctx.fillStyle = '#1e1e1e'; ctx.fillRect(x + 10, y, 38, 9);
    ctx.font = '8px Galmuri9, monospace'; ctx.textAlign = 'left';
    ctx.fillStyle = '#e6c84f'; ctx.fillText('JS', x + 13, y + 7);
    ctx.fillStyle = '#cccccc'; ctx.fillText('main.js', x + 24, y + 7);
    const n = Math.floor(s.typed);
    for (let i = 0; i < CODE.length; i++) {
      const ly = y + 13 + i * 5;
      if (ly > y + h - 3) break;
      ctx.fillStyle = '#5a5a5a'; ctx.fillRect(x + 13, ly, i + 1 >= 10 ? 4 : 2, 2);
      if (i >= n) continue;
      const [indent, toks] = CODE[i];
      let tx = x + 21 + indent * 2;
      for (const [len, c] of toks) { ctx.fillStyle = CODE_COLS[c]; ctx.fillRect(tx, ly, len * 2, 2); tx += len * 2 + 2; }
    }
    if (Math.floor(s.time * 3) % 2) {
      const cl = Math.min(n, CODE.length - 1);
      const [indent, toks] = CODE[cl];
      const tx = x + 21 + indent * 2 + toks.reduce((a, [len]) => a + len * 2 + 2, 0);
      ctx.fillStyle = '#aeafad'; ctx.fillRect(tx, y + 12 + cl * 5, 1, 4);
    }
    ctx.fillStyle = '#007acc'; ctx.fillRect(x, y + h - 5, w, 5);
  }

  function drawMe() {
    const jolt = s.jolt > 0 ? -2 : 0;
    const shake = s.boss.st === 'caught' ? Math.round(Math.sin(s.time * 50)) : 0;
    const x = W / 2 - 34 + shake, y = H - 48 + jolt;
    drawRows(ctx, ME, x, y, 2, COL);
    if (s.sweat > 0) drawSweat(x, y);
    // 내 한마디: 머리 위 말풍선 (톡 튀어나오며 살짝 통통)
    if (s.meSay) {
      ctx.font = '10px Galmuri9, monospace'; ctx.textAlign = 'center';
      const tw = Math.ceil(ctx.measureText(s.meSay.text).width) + 10;
      const bx = Math.round(W / 2 - tw / 2), by = y - 20 - (Math.floor(s.time * 4) % 2);
      ctx.fillStyle = '#0d0e18'; ctx.fillRect(bx - 1, by - 1, tw + 2, 15); ctx.fillRect(W / 2 - 3, by + 13, 6, 4);
      ctx.fillStyle = '#fff6c8'; ctx.fillRect(bx, by, tw, 13); ctx.fillRect(W / 2 - 2, by + 13, 4, 3);
      ctx.fillStyle = '#c0392b'; ctx.fillText(s.meSay.text, W / 2, by + 10);
    }
  }

  // 식은땀: 뒤통수를 타고 주르륵 흘러내리는 땀방울 + 양옆으로 튀는 땀
  function drawSweat(x, y) {
    const a = Math.min(1, s.sweat / 0.3); // 끝날 때 서서히 사라짐
    ctx.globalAlpha = a;
    const cx = x + 34;
    // 뒤통수 땀줄기 (시간차를 두고 위에서 목덜미까지 흘러내림)
    const lanes = [[-10, 6, 0], [8, 4, 0.35], [-1, 9, 0.7], [13, 12, 0.5], [-14, 13, 0.15]];
    for (const [dx, top, ph] of lanes) {
      const p = (s.time * 1.1 + ph) % 1;
      const len = Math.round(p * 16);
      const dy = Math.round(top + len);
      ctx.fillStyle = 'rgba(159,216,255,0.55)';               // 지나간 자리 젖은 줄
      ctx.fillRect(cx + dx, y + top, 1, len);
      drop(cx + dx - 2, y + dy);
    }
    // 관자놀이에서 양옆으로 튀는 땀
    for (const side of [-1, 1]) {
      const p = (s.time * 2.2 + (side > 0 ? 0.5 : 0)) % 1;
      const fx = Math.round(cx + side * (18 + p * 8)) - 2;
      const fy = Math.round(y + 10 - Math.sin(p * Math.PI) * 7 + p * 4);
      drop(fx, fy);
    }
    ctx.globalAlpha = 1;
  }
  // 물방울 하나 (5x6: 위는 뾰족, 아래는 둥글게, 흰 반짝임)
  function drop(x, y) {
    const D = ['..o..', '.oLo.', 'oLWLo', 'oLLLo', 'oLLLo', '.ooo.'];
    const c = { o: '#2f6fb0', L: '#9fd8ff', W: '#ffffff' };
    for (let r = 0; r < D.length; r++) for (let k = 0; k < 5; k++) {
      const ch = D[r][k];
      if (ch === '.') continue;
      ctx.fillStyle = c[ch]; ctx.fillRect(x + k, y + r, 1, 1);
    }
  }

  // 책상 위 [Alt][Tab] 키: 누르고 있으면 쑥 들어감, 위험할 땐 반짝이며 "꾹!"
  function drawKeys() {
    const press = s.holding;
    const warn = danger() && !press && !s.ending;
    const blink = warn && Math.floor(s.time * 10) % 2;
    const { x, y } = KEYS;
    const key = (kx, kw, label) => {
      const ky = y + (press ? 3 : 0), kh = KEYS.h - (press ? 3 : 0);
      ctx.fillStyle = '#0d0e18'; ctx.fillRect(kx - 1, ky - 1, kw + 2, kh + 2);
      ctx.fillStyle = press ? '#8fd0ff' : blink ? '#ffcd75' : warn ? '#ffe9a8' : '#c7ccd6';
      ctx.fillRect(kx, ky, kw, kh);
      ctx.fillStyle = press ? '#5a9bc9' : warn ? '#e0a83a' : '#9aa0ad';
      ctx.fillRect(kx, ky + kh - (press ? 2 : 4), kw, press ? 2 : 4);
      ctx.fillStyle = '#0d0e18';
      ctx.font = '8px Galmuri9, monospace'; ctx.textAlign = 'center';
      ctx.fillText(label, kx + kw / 2, ky + 11);
    };
    key(x, 20, 'Alt');
    key(x + 24, 22, 'Tab');
    ctx.font = '10px Galmuri9, monospace'; ctx.textAlign = 'center';
    if (warn) {
      const ty = y - 6 - (blink ? 1 : 0);
      ctx.fillStyle = '#0d0e18'; ctx.fillText('꾹!', x + 24, ty + 1);
      ctx.fillStyle = '#ff6b6b'; ctx.fillText('꾹!', x + 23, ty);
    } else if (press) {
      ctx.fillStyle = '#0d0e18'; ctx.fillText('일하는 중', x + 24, y - 5);
      ctx.fillStyle = '#8fd0ff'; ctx.fillText('일하는 중', x + 23, y - 6);
    }
  }

  function drawBubble(box) {
    if (!s.bubble) return;
    ctx.font = '10px Galmuri9, monospace'; ctx.textAlign = 'center';
    const tw = Math.ceil(ctx.measureText(s.bubble.text).width) + 10;
    const bx = clamp(Math.round(box.x + box.w - 6), 2, W - tw - 2);
    const by = Math.max(HUD_H + 2, Math.round(box.y - 12));
    ctx.fillStyle = '#0d0e18'; ctx.fillRect(bx - 1, by - 1, tw + 2, 15);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(bx, by, tw, 13);
    ctx.fillStyle = '#0d0e18'; ctx.fillText(s.bubble.text, bx + tw / 2, by + 10);
  }

  function drawHud() {
    ctx.fillStyle = '#1b1c25'; ctx.fillRect(0, 0, W, HUD_H);
    ctx.font = '10px Galmuri9, monospace'; ctx.textAlign = 'left';
    ctx.fillStyle = '#94b0c2'; ctx.fillText('인사평가', 5, 14);
    for (let i = 0; i < LIVES; i++) {
      const sx = 54 + i * 11, sy = 5;
      const alive = i < s.lives;
      const breaking = i === s.starBreak && s.starT > 0;
      const dy = breaking ? Math.round((0.8 - s.starT) * 12) : 0;
      ctx.fillStyle = alive ? '#ffcd75' : breaking ? (Math.floor(s.starT * 12) % 2 ? '#ff6b6b' : '#ffcd75') : '#4a4d5e';
      ctx.fillRect(sx + 4, sy + dy, 1, 2);
      ctx.fillRect(sx + 3, sy + 2 + dy, 3, 1);
      ctx.fillRect(sx, sy + 3 + dy, 9, 2);
      ctx.fillRect(sx + 2, sy + 5 + dy, 5, 2);
      ctx.fillRect(sx + 1, sy + 7 + dy, 2, 2); ctx.fillRect(sx + 6, sy + 7 + dy, 2, 2);
    }
    ctx.textAlign = 'right';
    // 피버 게이지 (아슬아슬할 때마다 1칸, 5칸이면 피버 / 피버 중엔 줄어들며 반짝)
    const fever = s.feverPhase !== null;
    const glow = fever && Math.floor(s.time * 8) % 2;
    ctx.fillStyle = glow ? '#ffcd75' : '#94b0c2';
    ctx.fillText('피버', W - 47, 14);
    for (let i = 0; i < GAUGE_MAX; i++) {
      const fill = Math.max(0, Math.min(1, s.gauge - i));
      const gx = W - 44 + i * 8;
      ctx.fillStyle = '#0d0e18'; ctx.fillRect(gx - 1, 5, 7, 10);
      ctx.fillStyle = '#3a3d55'; ctx.fillRect(gx, 6, 5, 8);
      if (fill > 0) {
        ctx.fillStyle = glow ? '#ffcd75' : '#ef7d57';
        const fh = Math.round(8 * fill);
        ctx.fillRect(gx, 6 + 8 - fh, 5, fh);
      }
    }
  }

  function drawFx() {
    ctx.textAlign = 'center';
    for (const e of s.fx) {
      if (e.type !== 'text') continue;
      ctx.globalAlpha = Math.min(1, e.t / 0.3);
      ctx.font = e.big ? '16px Galmuri11, monospace' : '10px Galmuri9, monospace';
      const x = Math.round(e.x), y = Math.round(e.y);
      ctx.fillStyle = '#0d0e18'; ctx.fillText(e.text, x + 1, y + 1);
      ctx.fillStyle = e.color; ctx.fillText(e.text, x, y);
      ctx.globalAlpha = 1;
    }
  }

  // 해고 엔딩: 짐 상자를 들고 회사 문밖으로 걸어 나감, 팀장님은 문을 가리킴
  function drawEnding() {
    const t = s.endT;
    ctx.fillStyle = '#e9dcc4'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#8e97a8'; ctx.fillRect(0, 210, W, H - 210);
    ctx.fillStyle = '#c9b796'; ctx.fillRect(0, 204, W, 6);
    ctx.fillStyle = '#0d0e18'; ctx.fillRect(127, 109, 46, 102);
    ctx.fillStyle = '#ffb36b'; ctx.fillRect(129, 111, 42, 99);
    ctx.fillStyle = '#ef7d57'; ctx.fillRect(129, 170, 42, 40);
    ctx.fillStyle = '#7a4d33'; ctx.fillRect(160, 111, 11, 99);
    ctx.fillStyle = '#38b764'; ctx.fillRect(138, 95, 24, 11);
    ctx.font = '10px Galmuri9, monospace'; ctx.textAlign = 'center';
    ctx.fillStyle = '#f4f4f4'; ctx.fillText('EXIT', 150, 104);
    // 팀장님 책상 (빨간 노트북)
    ctx.fillStyle = '#0d0e18'; ctx.fillRect(0, 171, 34, 5); ctx.fillRect(3, 175, 3, 35); ctx.fillRect(28, 175, 3, 35);
    ctx.fillStyle = '#c8a27a'; ctx.fillRect(0, 172, 33, 3);
    ctx.fillStyle = '#b48e66'; ctx.fillRect(4, 175, 1, 34); ctx.fillRect(29, 175, 1, 34);
    ctx.fillStyle = '#0d0e18'; ctx.fillRect(9, 159, 16, 13);
    ctx.fillStyle = '#e74c3c'; ctx.fillRect(10, 160, 14, 11);
    ctx.fillStyle = '#ff9a8a'; ctx.fillRect(16, 164, 2, 2);
    // 화난 팀장님: 문을 쭉 가리킴
    drawRows(ctx, BOSS_POINT, 16, 210 - BOSS_POINT.length * 2, 2, COL);
    // 나: 상자를 들고 고개 숙인 채 터벅터벅 문으로
    const walk = clamp((t - 0.6) / 3.2, 0, 1);
    const mx = Math.round(lerp(92, 126, walk));
    const step = Math.floor(t * 4) % 2;
    if (walk < 1) drawRows(ctx, ME_CARRY[step], mx, 210 - 42 * 2 + 2 - step, 2, COL);
    // 팀장님 한마디
    if (t > 0.4) {
      ctx.font = '10px Galmuri9, monospace'; ctx.textAlign = 'center';
      const text = '내일부터 나오지 마!';
      const tw = Math.ceil(ctx.measureText(text).width) + 10;
      ctx.fillStyle = '#0d0e18'; ctx.fillRect(13, 99, tw + 2, 15);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(14, 100, tw, 13);
      ctx.fillRect(40, 113, 4, 2); ctx.fillStyle = '#0d0e18'; ctx.fillRect(40, 115, 2, 2);
      ctx.fillText(text, 14 + tw / 2, 110);
    }
    ctx.globalAlpha = clamp(t / 0.6, 0, 1);
    ctx.font = '20px Galmuri11, monospace'; ctx.textAlign = 'center';
    ctx.fillStyle = '#0d0e18'; ctx.fillText('해고', W / 2 + 1, 51);
    ctx.fillStyle = '#e74c3c'; ctx.fillText('해고', W / 2, 50);
    ctx.font = '10px Galmuri9, monospace';
    ctx.fillStyle = '#3d4457'; ctx.fillText('인사평가 0점', W / 2, 70);
    ctx.fillText('짐 싸서 나가세요...', W / 2, 84);
    ctx.globalAlpha = 1;
    if (t > 3.6) { ctx.fillStyle = `rgba(13,14,24,${clamp((t - 3.6) / 1, 0, 1)})`; ctx.fillRect(0, 0, W, H); }
  }

  function draw() {
    ctx.setTransform(RES, 0, 0, RES, 0, 0); // 180x320 좌표 그대로 쓰되, 실제로는 RES 배 촘촘한 화면에 그림
    ctx.imageSmoothingEnabled = false;
    if (s.ending) { drawEnding(); return; }
    ctx.save();
    if (s.shake > 0) ctx.translate(Math.round(rand(-2, 2)), Math.round(rand(-2, 2)));
    drawOffice();
    drawNotes();
    drawMyMonitor();
    const box = drawMirror();
    drawDart();
    drawKeyboard();
    drawScoreBoard();
    drawMe();
    drawBubble(box);
    drawFx();
    ctx.restore();
    drawKeys();
    drawHud();
  }

  function loop(t) {
    const dt = Math.max(0, Math.min((t - last) / 1000, 0.05)); // 첫 장면은 시각이 살짝 앞설 수 있어 음수가 되지 않게
    last = t;
    if (!s.over) update(dt);
    draw();
    if (!s.over) raf = requestAnimationFrame(loop);
  }

  function bind(on) {
    const m = on ? 'addEventListener' : 'removeEventListener';
    canvas[m]('pointerdown', onDown);
    canvas[m]('pointerup', onUp);
    canvas[m]('pointercancel', onUp);
    window[m]('keydown', onKey);
    window[m]('keyup', onKey);
  }

  reset();
  draw();

  return {
    start() {
      unlockSound();
      reset();
      bgm.play('sneak'); // 피버 중에 다시 시작해도 원래 음악으로
      held.clear();
      onScore(0);
      bind(false); bind(true);
      cancelAnimationFrame(raf);
      last = performance.now();
      raf = requestAnimationFrame(loop);
    },
    stop() { cancelAnimationFrame(raf); bind(false); held.clear(); },
  };
}
