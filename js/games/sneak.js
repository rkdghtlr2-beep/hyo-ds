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
const BOSS_TOP = 177;                                    // 거울 속 팀장님 머리 꼭대기
const BOSS_SC = 2;                                       // 거울 속 팀장님 칸 크기(px)
const CHAIR = { x: 133, y: 205, w: 32, h: 22 };          // 거울 속 팀장님 의자 등받이
const WALL_Y = 62;                                       // 뒤쪽 벽과 바닥 경계
const KEYS = { x: 132, y: 290, h: 22 };                  // 책상 위 [Alt][Tab] 키
const GAUGE_MAX = 5;                                     // 아슬아슬 5번이면 피버
const AIM_T = 0.9;                                       // 동료가 독침 대롱을 겨누는 시간
const FLY_T = 0.35;                                      // 독침이 날아가는 시간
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
// 돌아앉으면 의자에 안 가려지므로 배·허리띠·무릎 위 손까지 거울 아래 끝까지 그림
const BOSS_BODY = [
  '..KKNWWRRWWNKK..',
  '.KNNNWWRRWWNNNK.',
  'KNNNNNWRRWNNNNNK',
  'KNNNNNWRRWNNNNNK',
  'KNNNNNNRRNNNNNNK',
  'KNNNNNNRRNNNNNNK',
  'KnNNNNNRRNNNNNnK',
  'KnNNNNNKKNNNNNnK',
  'KnNNNNNNNNNNNNnK',
  'KnKKKKKKKKKKKKnK',
  'KFKnnnnnnnnnnKFK',
  'KFKnnnnnnnnnnKFK',
];
const BOSS_BACK_BODY = [
  '..KKNWWWWWWNKK..',
  '.KNNNNNNNNNNNNK.',
  'KNNNNNNNNNNNNNNK',
  'KNNNNNNNNNNNNNNK',
  'KNNNNNNNNNNNNNNK',
  'KNNNNNNNNNNNNNNK',
  'KNNNNNNNNNNNNNNK',
  'KNNNNNNNNNNNNNNK',
  'KNNNNNNNNNNNNNNK',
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
  ...BOSS_BACK_BODY.map((r, i) => (i === 0 ? '..KKNWWWRRWNKK..' : r)),
];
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
// 독침 맞고 기절: 날 쳐다보던 그대로 고개를 살짝 떨굼 (안경은 코끝으로 흘러내리고, 눈 감고, 입 벌리고 침 주르륵)
const BOSS_SLEEP = [
  '................',
  '.....KKKKKK.....',
  '...KKFFWWFFKK...',
  '..KFFFWFFFFFFK..',
  '..KHFFFFFFFFHK..',
  '..KFFFFFFFFFFK..',
  '.KFFKKKFFKKKFFK.',
  '..KFFFFFFFFFFK..',
  '..KFKKKFFKKKFK..',
  '..KFKWKKKKWKFK..',
  '..KFFMMMMMMFFK..',
  '..KFFFFKKFFFFK..',
  '...KFFFKKFFBK...',
  ...BOSS_BODY.slice(0, -1),
];
const BOSS = { back: BOSS_BACK, side: BOSS_SIDE, look: bossFront('look'), angry: bossFront('angry'), sleep: BOSS_SLEEP };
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
  { t: 'poly', p: [[11.2, 15.2], [12.1, 15.2], [12.5, 22.5], [11.7, 23.6], [10.9, 22.5]], c: 'R', g: 'body' }, // 넥타이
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

// 뒤쪽 동료: 의자에 앉아 왼쪽 책상을 보고 타자 치는 옆모습 (20x24 칸). 오른쪽 줄 동료는 좌우를 뒤집어 그림
//  H 머리색, S 옷색은 동료마다 바꿔 칠함, q 의자
function coworkerSide(long, glasses) {
  const hair = long
    ? [[6.8, 3.2], [8.4, 0.6], [12, 0.4], [14.2, 2.6], [14.4, 9.6], [12.4, 10], [11.2, 4.4], [9, 3.4]]
    : [[7, 3], [8.5, 0.6], [12, 0.4], [14, 2.5], [13.8, 6.5], [12, 7.5], [11, 4], [9, 3.2]];
  return finishRows(layerSprite(20, 24, [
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
  ]), glasses ? [[7, 4, 'K'], [8, 4, 'K'], [9, 4, 'K'], [8, 3, 'K']] : [[8, 4, 'K']]);
}
const COWORKER_SIDE = [false, true].map((long) => [false, true].map((g) => coworkerSide(long, g)));
// 동료가 일어선 뒤 남은 빈 의자 (앉은 그림과 같은 칸 위치)
const EMPTY_CHAIR = finishRows(layerSprite(20, 24, [
  { t: 'rect', x1: 12.6, x2: 15.2, y1: 6.5, y2: 19, c: 'q' },
  { t: 'rect', x1: 6, x2: 15.2, y1: 16.6, y2: 18.6, c: 'q' },
  { t: 'rect', x1: 10, x2: 11.6, y1: 18.6, y2: 22, c: 'q' },
  { t: 'rect', x1: 6.4, x2: 15, y1: 22, y2: 23.2, c: 'q' },
]), []);
// 벌떡 일어서서 두 손으로 독침 대롱을 입에 대고 부는 옆모습 (16x30 칸, 왼쪽을 봄). 대롱은 그릴 때 따로
function coworkerStand(long, glasses) {
  const hair = long
    ? [[4.6, 3.2], [6.2, 0.6], [9.8, 0.4], [12, 2.6], [12.2, 9.6], [10.2, 10], [9, 4.4], [6.8, 3.4]]
    : [[4.8, 3], [6.3, 0.6], [9.8, 0.4], [11.8, 2.5], [11.6, 6.5], [9.8, 7.5], [8.8, 4], [6.8, 3.2]];
  return finishRows(layerSprite(16, 30, [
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
  ]), [glasses ? [5, 4, 'K'] : [6, 4, 'K'], ...(glasses ? [[6, 4, 'K'], [7, 4, 'K'], [6, 3, 'K']] : []), [5, 5, 'f']]); // 볼 빵빵
}
const COWORKER_STAND = [false, true].map((long) => [false, true].map((g) => coworkerStand(long, g)));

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

function drawRows(ctx, rows, x, y, scale, colors) {
  for (let r = 0; r < rows.length; r++) {
    for (let c = 0; c < rows[r].length; c++) {
      const ch = rows[r][c];
      if (ch === '.') continue;
      ctx.fillStyle = colors[ch] || '#ff00ff';
      ctx.fillRect(Math.round(x + c * scale), Math.round(y + r * scale), Math.ceil(scale), Math.ceil(scale));
    }
  }
}
// 소수 배율도 칸 사이가 벌어지지 않게 작은 캔버스에 그린 뒤 통째로 늘림
const tmpCanvas = document.createElement('canvas');
function drawRowsScaled(ctx, rows, x, y, scale, colors) {
  tmpCanvas.width = rows[0].length; tmpCanvas.height = rows.length;
  const t = tmpCanvas.getContext('2d');
  t.clearRect(0, 0, tmpCanvas.width, tmpCanvas.height);
  drawRows(t, rows, 0, 0, 1, colors);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(tmpCanvas, Math.round(x), Math.round(y), Math.round(rows[0].length * scale), Math.round(rows.length * scale));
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
    };
  }

  const level = () => Math.min(1, s.time / 100); // 100초에 걸쳐 점점 어려워짐

  // ---------- 팀장님 ----------
  function setBoss(st, dur, extra = {}) { Object.assign(s.boss, { st, t: 0, dur }, extra); }
  function say(text, t = 1) { s.bubble = { text, t }; }

  function nextEvent() {
    const lv = level();
    const fake = Math.random() < 0.32 - lv * 0.1;                 // 움찔만 하고 안 돌아봄
    const sudden = !fake && lv > 0.5 && Math.random() < 0.3;      // 움찔 없이 바로 뒤돌아봄
    if (sudden) { setBoss('turn', 0.3); return; } // 움찔 없이 돌 때는 도는 모습을 조금 길게 보여 줘서 반응할 틈을 줌
    setBoss('twitch', fake ? rand(0.5, 0.8) : clamp(rand(0.45, 0.7) - lv * 0.3, 0.18, 0.7), { fake });
    say(['흠...', '크흠!', '음...?', '에헴'][Math.floor(rand(0, 4))], 0.7);
  }

  // 지금 위험한가 (움찔하거나 돌아보는 중)
  const danger = () => ['twitch', 'turn', 'look'].includes(s.boss.st);

  function updateBoss(dt) {
    const b = s.boss;
    b.t += dt;
    // 쳐다보는 동안 게임 화면이면 바로 들킴
    if (b.st === 'look' && s.screen === 'game') return caught();
    if (b.t < b.dur) return;
    switch (b.st) {
      case 'work': nextEvent(); break;
      case 'twitch':
        if (b.fake) setBoss('work', rand(1.2, 2.8) * (1 - level() * 0.4));
        else setBoss('turn', 0.12);
        break;
      case 'turn':
        setBoss('look', rand(0.8, 1.6));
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
      case 'sleep': break; // 기절 중 (피버가 끝나면 깨어남)
      case 'look': setBoss('turnback', 0.15); break;
      case 'caught': setBoss('turnback', 0.15); if (s.lives <= 0) startEnding(); break;
      case 'turnback': setBoss('work', rand(1.2, 3) * (1 - level() * 0.4)); break;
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
    setBoss('caught', 1.6);
    s.lives--;
    s.caughtN++;
    s.starBreak = s.lives;
    s.starT = 0.8;
    s.shake = 0.4;
    s.sweat = 1.6;
    say(['김사원! 지금 뭐 해?!', '근무 시간에 게임?!', '이게 일하는 거야?!'][Math.floor(rand(0, 3))], 1.6);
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
  function updateFever(dt) {
    s.feverT += dt;
    if (s.feverPhase === 'aim' && s.feverT > AIM_T) { s.feverPhase = 'fly'; s.feverT = 0; sfx.whoosh(); }
    else if (s.feverPhase === 'fly' && s.feverT > FLY_T) {
      s.feverPhase = 'sleep'; s.feverT = 0;
      s.fever = FEVER_TIME;
      s.fevers++;
      setBoss('sleep', FEVER_TIME + 1);
      s.bubble = null;
      s.shake = 0.25;
      pop(W / 2, 72, '피버 타임! 점수 x2', '#ffcd75', true);
      sfx.fever();
      buzz([40, 30, 40]);
    } else if (s.feverPhase === 'sleep') {
      s.fever -= dt;
      s.gauge = GAUGE_MAX * Math.max(0, s.fever) / FEVER_TIME;
      if (s.fever <= 0) {
        s.feverPhase = null; s.fever = 0; s.gauge = 0;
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
        ['들킨 횟수', `${s.caughtN}번`],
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
  [[1.2, 104, [56, 124]], [1.5, 150, [46, 134]]].forEach(([sc, feet, centers], row) => {
    centers.forEach((cx, pair) => [-1, 1].forEach((side, k) => {
      const i = row * 4 + pair * 2 + k;
      // side: -1 왼쪽 책상을 봄, 1 오른쪽 책상을 봄 / x: 의자 등받이 위치
      COWORKERS.push({ side, sc, x: cx + side * 5 * sc, feet, ph: i * 0.73, ...LOOKS[i] });
    }));
  });
  // 독침을 쏘는 동료: 의자에서 벌떡 일어서서 독침 대롱을 입에 대고 거울 속 팀장님 목을 겨눔
  const DART_TARGET = { x: BOSS_X + 3, y: BOSS_TOP + 25 };   // 날 쳐다보는 팀장님의 목 (거울 속 화면 기준)
  // 일어선 동료 그림의 칸 좌표 → 화면 좌표 (오른쪽 줄 동료는 좌우가 뒤집힘)
  function standPos(c, cx, cy) {
    const left = c.x - 11.5 * c.sc, top = c.feet - 30 * c.sc;
    const x = left + cx * c.sc;
    return { x: c.side < 0 ? x : 2 * Math.round(c.x) - x, y: top + cy * c.sc };
  }
  function blowpipe(c) {
    const m = standPos(c, 2.4, 6.1);                              // 대롱을 문 입 앞
    const dx = DART_TARGET.x - m.x, dy = DART_TARGET.y - m.y, l = Math.hypot(dx, dy);
    return { mx: m.x, my: m.y, ux: dx / l, uy: dy / l, len: 11 * c.sc };
  }
  function drawCoworkers() {
    COWORKERS.forEach((c, idx) => {
      const aiming = (s.feverPhase === 'aim' || s.feverPhase === 'fly') && idx === s.shooter;
      const rows = aiming ? EMPTY_CHAIR : COWORKER_SIDE[c.long ? 1 : 0][c.glasses ? 1 : 0];
      const h = 24 * c.sc;
      const top = c.feet - h;
      // 내가 팀장님께 들키면 다들 깜짝 놀라 타자를 멈추고 펄쩍 (사람마다 조금씩 늦게)
      const shockT = s.boss.st === 'caught' ? s.boss.t - c.ph * 0.04 : -1;
      const shocked = shockT >= 0;
      const bob = aiming ? 0 : shocked ? -Math.round(Math.max(0, Math.sin(Math.min(1, shockT / 0.35) * Math.PI)) * 3 * c.sc) : Math.floor(s.time * 5 + c.ph * 3) % 2;
      // 책상 (손이 닿는 높이) + 옆에서 본 모니터
      const deskY = Math.round(top + 13.4 * c.sc);
      const near = c.side < 0 ? c.x - 14.6 * c.sc : c.x + 14.6 * c.sc;   // 손 쪽 끝
      const far = near + c.side * 10 * c.sc;                               // 짧은 1인용 책상
      const dx0 = Math.round(Math.min(near, far)), dx1 = Math.round(Math.max(near, far));
      ctx.fillStyle = '#0d0e18'; ctx.fillRect(dx0, deskY - 1, dx1 - dx0, 4 + c.sc);
      ctx.fillStyle = '#b07a4f'; ctx.fillRect(dx0, deskY, dx1 - dx0, 2 + c.sc);
      ctx.fillStyle = '#0d0e18';
      ctx.fillRect(dx0 + 2, deskY + 2, 2, c.feet - deskY - 2); ctx.fillRect(dx1 - 4, deskY + 2, 2, c.feet - deskY - 2); // 책상 다리
      const mx = Math.round(c.side < 0 ? near - 7 * c.sc : near + 5 * c.sc);
      const mh = Math.round(9 * c.sc), mw = Math.round(2 * c.sc);
      ctx.fillStyle = '#0d0e18'; ctx.fillRect(mx - 1, deskY - mh - 1, mw + 2, mh + 2);
      ctx.fillStyle = '#3a3e4c'; ctx.fillRect(mx, deskY - mh, mw, mh);
      ctx.fillStyle = '#7fb6e8'; ctx.fillRect(c.side < 0 ? mx + mw - 1 : mx, deskY - mh + 1, 1, mh - 2); // 화면 불빛
      // 동료 (왼쪽 줄은 그대로, 오른쪽 줄은 좌우 반전) — 의자 등받이(14칸 지점)가 c.x 에 오게
      const colors = { ...COL, H: c.hair, S: c.shirt };
      const flip = () => { ctx.translate(Math.round(c.x) * 2, 0); ctx.scale(-1, 1); };
      ctx.save();
      if (c.side > 0) flip();
      drawRowsScaled(ctx, rows, c.x - 14 * c.sc, top + bob, c.sc, colors);
      // 일어선 모습 (빈 의자 앞에 서서 대롱을 붊)
      if (aiming) drawRowsScaled(ctx, COWORKER_STAND[c.long ? 1 : 0][c.glasses ? 1 : 0], c.x - 11.5 * c.sc, c.feet - 30 * c.sc, c.sc, colors);
      ctx.restore();
      // 깜짝 놀란 "!" (머리 위에서 깜빡)
      if (shocked && Math.floor(shockT * 8) % 4 !== 3) {
        const hx = Math.round(c.x + c.side * 3.8 * c.sc), hy = Math.round(top + bob - 9);
        ctx.fillStyle = '#0d0e18'; ctx.fillRect(hx - 3, hy - 1, 7, 10);
        ctx.fillStyle = '#ffffff'; ctx.fillRect(hx - 2, hy, 5, 8);
        ctx.fillStyle = '#e74c3c'; ctx.fillRect(hx, hy + 1, 1, 4); ctx.fillRect(hx, hy + 6, 1, 1);
      }
      if (aiming) {
        // 독침 대롱 (입에서 팀장님 쪽으로 쭉)
        const p = blowpipe(c);
        for (let i = 0; i <= p.len; i++) { ctx.fillStyle = '#0d0e18'; ctx.fillRect(Math.round(p.mx + p.ux * i) - 1, Math.round(p.my + p.uy * i) - 1, 3, 3); }
        for (let i = 1; i < p.len; i++) { ctx.fillStyle = '#8a5a3c'; ctx.fillRect(Math.round(p.mx + p.ux * i), Math.round(p.my + p.uy * i), 1, 1); }
        if (s.feverPhase === 'aim' && s.feverT > 0.35) {                                                // 후욱!
          const hpos = standPos(c, 8, 0);
          ctx.font = '10px Galmuri9, monospace'; ctx.textAlign = 'center';
          ctx.fillStyle = '#0d0e18'; ctx.fillText('후욱!', Math.round(hpos.x) + 1, Math.round(hpos.y) - 3);
          ctx.fillStyle = '#ffcd75'; ctx.fillText('후욱!', Math.round(hpos.x), Math.round(hpos.y) - 4);
        }
      }
    });
  }
  // 날아가는 독침 (대롱 끝 → 거울 속 팀장님 목)
  function drawDart() {
    if (s.feverPhase !== 'fly') return;
    const p = blowpipe(COWORKERS[s.shooter]);
    const k = Math.min(1, s.feverT / FLY_T);
    const sx = p.mx + p.ux * p.len, sy = p.my + p.uy * p.len;
    const x = Math.round(lerp(sx, DART_TARGET.x, k)), y = Math.round(lerp(sy, DART_TARGET.y, k));
    ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(Math.round(x - p.ux * 8), Math.round(y - p.uy * 8), 2, 2);
    ctx.fillStyle = '#0d0e18'; ctx.fillRect(x - 1, y - 1, 4, 4);
    ctx.fillStyle = '#e74c3c'; ctx.fillRect(x, y, 2, 2);
    ctx.fillStyle = '#ffcd75'; ctx.fillRect(Math.round(x - p.ux * 3), Math.round(y - p.uy * 3), 2, 2);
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
    if (st === 'sleep') return BOSS.sleep;
    if (st === 'turn' || st === 'turnback') return BOSS.side;
    return BOSS.back;
  }
  const facing = () => ['look', 'caught', 'sleep'].includes(s.boss.st); // 의자를 돌려 날 보고 있음 (기절도 날 본 채로)
  const turning = () => ['turn', 'turnback'].includes(s.boss.st);       // 의자를 돌리는 중 (옆모습)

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
    else if (st === 'sleep') dy = Math.floor(s.time * 1.5) % 2; // 고개 숙인 채 축 늘어져 들썩
    const w = 16 * BOSS_SC;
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
    if (s.boss.st === 'sleep') {
      // 목에 꽂힌 독침
      ctx.fillStyle = '#0d0e18'; ctx.fillRect(DART_TARGET.x - 1, DART_TARGET.y + 2, 6, 3);
      ctx.fillStyle = '#e74c3c'; ctx.fillRect(DART_TARGET.x, DART_TARGET.y + 3, 2, 1);
      ctx.fillStyle = '#ffcd75'; ctx.fillRect(DART_TARGET.x + 2, DART_TARGET.y + 3, 2, 1);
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
    if (s.ending) { drawEnding(); return; }
    ctx.save();
    if (s.shake > 0) ctx.translate(Math.round(rand(-2, 2)), Math.round(rand(-2, 2)));
    drawOffice();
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
    const dt = Math.min((t - last) / 1000, 0.05);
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
