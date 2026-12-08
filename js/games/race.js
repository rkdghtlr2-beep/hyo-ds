// 도트 카트: 가로 화면으로 즐기는 3바퀴 카트 레이스 (나 1명 + 컴퓨터 5명)
//  - 왼손 ◀ ▶ 로 방향 조절, 앞으로는 저절로 달림
//  - 오른손: 드리프트 · 부스터 · 아이템
//  - 드리프트: 방향키를 누른 채 드리프트 버튼 → 카트 꼬리가 빠지며 옆으로 미끄러지고 도로에 타이어 자국이 남음
//    미끄러지는 만큼 부스터 게이지가 차고, 가득 차면 부스터 1개 (2개까지). 드리프트가 끝나는 순간 다시 누르면 순간 부스터
//  - 길 위 ? 상자를 지나면 아이템: 믹스커피(부스터) · 빙판(뒤에 깔기) · 선물 폭탄(앞 카트 쫓아가기) · 근육 떡(무적 + 빨라짐)
//  - 바닥은 위에서 내려다본 트랙 그림을 원근으로 눕혀서 그림 (화면 한 줄마다 그 거리의 땅을 옮겨 그림)
//  - 캐릭터 6명은 성능이 모두 같음 (나중에 밸런스 조정 예정)
import { PAL } from '../sprites.js';
import { sfx, buzz, unlockSound } from '../sfx.js';

const W = 320, H = 180;
const HZ = 62;            // 지평선 높이 (화면 위에서부터)
const FOC = 160;          // 원근 배율 (화면 가로 절반 = 좌우 45도)
const CAM_H = 20;         // 카메라 높이
const CAM_D = 32;         // 카메라가 내 카트 뒤로 떨어진 거리
const ART = 0.4;          // 카트 그림 한 칸 = 땅 0.4칸 → 내 카트가 2배 크기로 보임
const WORLD = 1024;       // 트랙 그림 크기 (땅 1칸 = 그림 1칸)
const ROAD = 60;          // 도로 폭
const LAPS = 3;
const VMAX = 120;         // 최고 속도 (땅 칸/초)
const ACC = 48;           // 가속
const TURN = 2.0;         // 보통 회전 속도 (라디안/초)
const DRIFT_TURN = 2.6;   // 드리프트 중 카트 머리가 도는 속도
const MAX_SLIP = 1.0;     // 드리프트 때 카트 머리와 실제 나아가는 방향이 벌어질 수 있는 최대 각도 (약 57도)
const GAUGE_RATE = 0.42;  // 드리프트로 부스터 게이지가 차는 빠르기
const BOOST_SEC = 1.3;    // 부스터 1개 시간
const MAX_BOOSTERS = 2;   // 모아 둘 수 있는 부스터 수
const SKID = 0xff50413f;  // 타이어 자국 색 (#3f4150, 바닥 그림 숫자 형식)
const STEP = 4;           // 트랙 가운데 선의 점 간격
const BOX_RESPAWN = 3;    // 아이템 상자가 다시 생기는 시간
const PLACE_PTS = [1000, 700, 500, 350, 250, 150]; // 순위 점수
const TIME_PAR = 150;     // 이 시간(초)보다 빨리 들어오면 0.1초당 1점

const rand = (a, b) => a + Math.random() * (b - a);
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const TAU = Math.PI * 2;
const angDiff = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
const padRows = (rows) => { const w = Math.max(...rows.map((r) => r.length)); return rows.map((r) => r.padEnd(w, '.')); };
const mirror = (half) => half.map((r) => r + [...r].reverse().join(''));
const fmtTime = (t) => { const m = Math.floor(t / 60), sec = t - m * 60; return `${m}:${sec.toFixed(1).padStart(4, '0')}`; };

// ---------- 트랙 ----------
// 굽이치는 한 바퀴 코스 (출발선 → 오른쪽 → 위로 크게 돌아 → 왼쪽 S자 → 출발선)
const TRACK_PTS = [
  [260, 860], [560, 880], [800, 850], [910, 740], [880, 600], [740, 540], [660, 450], [700, 330], [850, 280], [910, 170],
  [820, 90], [620, 100], [480, 170], [400, 290], [430, 420], [360, 530], [210, 560], [120, 660], [140, 790],
];
// 매끄러운 곡선으로 이은 뒤 4칸 간격 점으로 다시 나눔. 점마다 진행 방향(a)과 오른쪽 방향(nx, ny)
function buildTrack() {
  const P = TRACK_PTS, n = P.length, fine = [];
  for (let i = 0; i < n; i++) {
    const p0 = P[(i - 1 + n) % n], p1 = P[i], p2 = P[(i + 1) % n], p3 = P[(i + 2) % n];
    for (let k = 0; k < 40; k++) {
      const t = k / 40, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      fine.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  const pts = [fine[0]];
  let acc = 0;
  for (let i = 1; i <= fine.length; i++) {
    let a = fine[i - 1];
    const b = fine[i % fine.length];
    let d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    while (acc + d >= STEP) {
      const k = (STEP - acc) / d;
      a = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
      pts.push(a);
      d = Math.hypot(b[0] - a[0], b[1] - a[1]);
      acc = 0;
    }
    acc += d;
  }
  if (Math.hypot(pts[pts.length - 1][0] - pts[0][0], pts[pts.length - 1][1] - pts[0][1]) < STEP * 0.5) pts.pop();
  return pts.map((p, i) => {
    const q = pts[(i + 1) % pts.length], o = pts[(i - 1 + pts.length) % pts.length];
    const a = Math.atan2(q[1] - o[1], q[0] - o[0]);
    return { x: p[0], y: p[1], a, nx: -Math.sin(a), ny: Math.cos(a) };
  });
}
const S = buildTrack();
const N = S.length;

// ---------- 그림 ----------
function sprite(rows, pal) {
  rows = padRows(rows);
  const cv = document.createElement('canvas');
  cv.width = rows[0].length; cv.height = rows.length;
  const c = cv.getContext('2d');
  rows.forEach((r, y) => [...r].forEach((ch, x) => {
    if (ch === '.' || !pal[ch]) return;
    c.fillStyle = pal[ch]; c.fillRect(x, y, 1, 1);
  }));
  return cv;
}
function flipped(src) {
  const cv = document.createElement('canvas');
  cv.width = src.width; cv.height = src.height;
  const c = cv.getContext('2d');
  c.scale(-1, 1); c.drawImage(src, -src.width, 0);
  return cv;
}

// 캐릭터 6명: 머리 앞모습·뒷모습 (10칸 너비) + 카트 색
const CHARS = [
  { id: 'mole', name: '두더지', body: '#38b764', bodyD: '#1f7a45',
    pal: { N: '#8a5a3c', n: '#6a4229', P: PAL.P, Y: PAL.Y, W: PAL.W },
    front: ['..KKKKKK..', '.KNNNNNNK.', 'KNNNNNNNNK', 'KNWKNNWKNK', 'KNNNNNNNNK', 'KPNYYYYNPK', 'KNNYKKYNNK', '.KNNYYNNK.', '..KKKKKK..'],
    back: ['..KKKKKK..', '.KNNNNNNK.', 'KNNNNNNNNK', 'KNNNNNNNNK', 'KNNNNNNNNK', 'KnNNNNNNnK', 'KnnNNNNnnK', '.KnnnnnnK.', '..KKKKKK..'] },
  { id: 'fight', name: '격투가', body: '#ef7d57', bodyD: '#b5513a',
    pal: { F: '#e8b796', f: '#c48f6f', H: '#3a2a22', w: PAL.W },
    front: ['..KKKKKK..', '.KHHHHHHK.', 'KHHHHHHHHK', 'KwwwwwwwwK', 'KFFFFFFFFK', 'KFKFFFFKFK', 'KFFFFFFFFK', '.KFFKKFFK.', '..KKKKKK..'],
    back: ['..KKKKKK..', '.KHHHHHHK.', 'KHHHHHHHHK', 'KwwwwwwwwK', 'KHHHHwwHHK', 'KHHHHwHwHK', 'KHHHHHHHHK', '.KffffffK.', '..KKKKKK..'] },
  { id: 'penguin', name: '펭귄', body: '#41a6f6', bodyD: '#2c7cc0',
    pal: { W: PAL.W, O: PAL.O, P: PAL.P, S: '#3a3d55' },
    front: ['..KKKKKK..', '.KKKKKKKK.', 'KKWWKKWWKK', 'KWKKWWKKWK', 'KWWWWWWWWK', 'KPWWOOWWPK', 'KWWWOOWWWK', '.KWWWWWWK.', '..KKKKKK..'],
    back: ['..KKKKKK..', '.KKKSSKKK.', 'KKKSSKKKKK', 'KKKSKKKKKK', 'KKKKKKKKKK', 'KKKKKKKKKK', 'KKKKKKKKKK', '.KKKKKKKK.', '..KKKKKK..'] },
  { id: 'rabbit', name: '토끼', body: '#ff77a8', bodyD: '#c44e7c',
    pal: { W: PAL.W, P: PAL.P, S: '#d8dbe6' },
    front: ['.KK....KK.', 'KWPK..KPWK', 'KWPK..KPWK', 'KWPK..KPWK', '.KWKKKKWK.', 'KWWWWWWWWK', 'KWKWWWWKWK', 'KWWWWWWWWK', 'KPWWKKWWPK', '.KWWWWWWK.', '..KKKKKK..'],
    back: ['.KK....KK.', 'KWWK..KWWK', 'KWWK..KWWK', 'KWSK..KSWK', '.KWKKKKWK.', 'KWWWWWWWWK', 'KWWWWWWWWK', 'KWWWWWWWWK', 'KSWWWWWWSK', '.KSSSSSSK.', '..KKKKKK..'] },
  { id: 'santa', name: '산타', body: '#d03838', bodyD: '#8f2030',
    pal: { R: '#d03838', W: PAL.W, F: '#f1c9a5' },
    front: ['......KK..', '...KKKKWWK', '..KRRRRKWK', '.KRRRRRRKK', 'KWWWWWWWWK', 'KFFFFFFFFK', 'KFKFFFFKFK', 'KWWFFFFWWK', 'KWWWWWWWWK', '.KWWWWWWK.', '..KKKKKK..'],
    back: ['......KK..', '...KKKKWWK', '..KRRRRKWK', '.KRRRRRRKK', 'KWWWWWWWWK', 'KWWWWWWWWK', 'KWWWWWWWWK', 'KWFFFFFFWK', 'KWWFFFFWWK', '.KWWWWWWK.', '..KKKKKK..'] },
  { id: 'boss', name: '팀장님', body: '#3b5dc9', bodyD: '#29366f',
    pal: { F: '#f1c9a5', f: '#d9a888', W: PAL.W, H: '#2b2d3a' },
    front: ['..KKKKKK..', '.KFWWFFFK.', 'KFWFFFFFFK', 'KFFFFFFFFK', 'KHKKFFKKHK', 'KHFKFFKFHK', 'KFFFFFFFFK', '.KFFKKFFK.', '..KKKKKK..'],
    back: ['..KKKKKK..', '.KFFFFWFK.', 'KFFFFFWWFK', 'KFFFFFFFFK', 'KHFFFFFFHK', 'KHHFFFFHHK', 'KHHHHHHHHK', '.KHHHHHHK.', '..KKKKKK..'] },
];

// 카트 (뒤·앞은 왼쪽 절반만 적고 좌우 대칭으로, 옆은 오른쪽을 봄)
const KART_BACK = mirror([
  '....KKKKKKK', '....KxXXXXX', '.KKKKXXXXXX', 'KTTTKXXXXXX', 'KTttKxxxxxx',
  'KTttKKKKKKK', 'KTttKXXXXXX', 'KTttKXLLXMM', 'KTTTKxxxxxx', '.KKKKKKKKKK',
]);
const KART_FRONT = mirror([
  '.......KKKK', '......KMMMM', '.KKKKKKKKKK', 'KTTTKXXXXXX', 'KTttKXWWXXX',
  'KTttKXXXXXX', 'KTttKxxxxxx', 'KTTTKKKKKKK', '.KKKK......',
]);
const KART_SIDE = [
  '..KKK', '..KxK', '.KKxKKKKKKKKKKKKKKKK',
  'KXXXXXXXXXXXXXXXXXXXKKK', 'KxXXXXXXXXXXXXXXXXXXXXXK', '.KxxxxxxxxxxxxxxxxxxxxK',
  '.KTTTTK..........KTTTTK', 'KTTttTTK........KTTttTTK', 'KTTttTTK........KTTttTTK', '.KTTTTK..........KTTTTK',
];
// 비스듬한 뒷모습 (카트 머리가 오른쪽 앞을 향함): 왼쪽은 뒷면, 오른쪽으로 옆면이 멀어지며 이어짐
const KART_Q = [
  '....KKKKKKKK', '....KxxxxxxK', '..KKKKKKKKKKKKKKKKKKK', '.KKXXXXXXXXXKXXXXXXXXKK',
  'KTTKXXXXXXXXKXXXXXXXXXXK', 'KTtKxxxxxxxxKxxxxxxxKTTK', 'KTtKXLLXXLLXKKKKKKKKTttK', 'KTtKxxxxxxxxKTTTTK..KTtK',
  'KTTKKKKKKKKKKTttTK..KKK', '.KK.........KTttTK', '............KKKKKK',
];
const KART_PAL ={ K: PAL.K, T: '#2b2d3a', t: '#5a5f73', L: '#ff5050', M: '#94b0c2', W: PAL.W };

// 아이템 그림 (12칸)
const ITEMS = {
  coffee: { name: '믹스커피', pal: { W: PAL.W, N: '#8a5a3c', S: '#c7ccd6' },
    art: ['..S.S.......', '...S.S......', '.KKKKKKKK...', '.KWWWWWWKKK.', '.KWNNNNWK.K.', '.KWNNNNWK.K.', '.KWWWWWWKKK.', '.KWWWWWWK...', '..KWWWWK....', '...KKKK.....'] },
  ice: { name: '빙판', pal: { W: PAL.W, B: '#9cdcff', b: '#41a6f6' },
    art: ['....KKKK....', '..KKBWWBKK..', '.KBWWBBBWBK.', 'KBBBWBBWBbBK', 'KWBBBBBBBBWK', 'KBbWBBBWBBBK', '.KBBBWBBbBK.', '..KKBBBBKK..', '....KKKK....'] },
  gift: { name: '선물 폭탄', pal: { G: '#38b764', g: '#1f7a45', Y: PAL.Y },
    art: ['...KK..KK...', '..KYYKKYYK..', '...KKYYKK...', '.KKKKYYKKKK.', '.KGGGYYGGGK.', '.KYYYYYYYYK.', '.KGGGYYGGGK.', '.KGGGYYGGGK.', '.KggGYYGggK.', '.KKKKKKKKKK.'] },
  rice: { name: '근육 떡', pal: { W: PAL.W, P: PAL.P, S: '#d8dbe6' },
    art: ['............', '....KKKK....', '..KKWWWWKK..', '.KWWWWWWWWK.', '.KWPWWWWWWK.', 'KWWWWWWWPWWK', 'KWWWWWWWWWWK', 'KSWWWWWWWWSK', '.KSSSSSSSSK.', '..KKKKKKKK..'] },
};
const ITEM_KEYS = Object.keys(ITEMS);
// 순위별 아이템 확률 (앞쪽은 견제용, 뒤쪽은 따라잡기용)
function rollItem(rank) {
  const t = rank === 1 ? { ice: 45, gift: 40, coffee: 15 }
    : rank <= 3 ? { ice: 25, gift: 35, coffee: 30, rice: 10 }
    : rank <= 5 ? { ice: 10, gift: 30, coffee: 40, rice: 20 }
    : { gift: 25, coffee: 40, rice: 35 };
  let r = Math.random() * Object.values(t).reduce((a, b) => a + b, 0);
  for (const [k, v] of Object.entries(t)) { r -= v; if (r <= 0) return k; }
  return 'coffee';
}

const BOX_ART = ['KKKKKKKKKKKK', 'KOOOOOOOOOOK', 'KOYYYYYYYYOK', 'KOYYKKKKYYOK', 'KOYKKYYKKYOK', 'KOYYYYYKKYOK', 'KOYYYYKKYYOK', 'KOYYYKKYYYOK', 'KOYYYYYYYYOK', 'KOYYYKKYYYOK', 'KOOOOOOOOOOK', 'KKKKKKKKKKKK'];
const TREE_ART = ['....KKKK....', '..KKEEEEKK..', '.KEEGEEEEEK.', '.KEGGEEEEEK.', 'KEEGEEEEEEEK', 'KEEEEEEEEEnK', 'KEEEEEEEEnnK', '.KEEEEEEnnK.', '.KnEEEEnnnK.', '..KKnnnnKK..', '....KNNK....', '....KNNK....', '....KNNK....', '...KKKKKK...'];
const ICE_FLAT = ['...KKKKKK...', '.KKBWWBBBKK.', 'KBWBBBWWBBBK', '.KKBBWBBBKK.', '...KKKKKK...'];

let ASSETS = null;
function assets() {
  if (ASSETS) return ASSETS;
  const karts = CHARS.map((c) => {
    const make = (gold) => {
      const pal = { ...KART_PAL, ...c.pal, X: gold ? '#ffcd75' : c.body, x: gold ? '#e0a040' : c.bodyD, K: PAL.K };
      // 머리를 먼저 그리고 카트를 겹쳐 그림 (뒤에서 보면 의자 등받이가 목을 가림)
      const build = (head, kart, hx, overlap) => {
        const kp = padRows(kart), hh = head.length;
        const grid = Array.from({ length: hh + kp.length - overlap }, () => Array(Math.max(kp[0].length, hx + 10)).fill('.'));
        head.forEach((r, y) => [...r].forEach((ch, x) => { if (ch !== '.') grid[y][hx + x] = ch; }));
        kp.forEach((r, y) => [...r].forEach((ch, x) => { if (ch !== '.') grid[hh - overlap + y][x] = ch; }));
        return sprite(grid.map((r) => r.join('')), pal);
      };
      const side = build(c.front, KART_SIDE, 6, 3);
      const q = build(c.back, KART_Q, 3, 2);
      return { back: build(c.back, KART_BACK, 6, 2), front: build(c.front, KART_FRONT, 6, 2), sideR: side, sideL: flipped(side), qR: q, qL: flipped(q) };
    };
    return { normal: make(false), gold: make(true), head: sprite(c.front, { ...c.pal, K: PAL.K }) };
  });
  const items = {};
  for (const k of ITEM_KEYS) items[k] = sprite(ITEMS[k].art, { ...ITEMS[k].pal, K: PAL.K });
  ASSETS = {
    karts, items,
    box: sprite(BOX_ART, { K: PAL.K, O: PAL.O, Y: PAL.Y }),
    tree: sprite(TREE_ART, { K: PAL.K, E: '#38b764', G: '#a7f070', n: '#1f6b3a', N: '#8a5a3c' }),
    ice: sprite(ICE_FLAT, { K: '#2c7cc0', B: '#9cdcff', W: PAL.W }),
    ...buildTrackArt(),
    sky: buildSky(),
  };
  return ASSETS;
}

// 위에서 내려다본 트랙 그림 + 도로 여부 (잔디·모래면 느려짐)
function buildTrackArt() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = WORLD;
  const c = cv.getContext('2d', { willReadFrequently: true });
  for (let y = 0; y < WORLD; y += 32) for (let x = 0; x < WORLD; x += 32) {
    c.fillStyle = ((x + y) / 32) % 2 ? '#4f9e4c' : '#47944a';
    c.fillRect(x, y, 32, 32);
  }
  for (let i = 0; i < 5000; i++) { c.fillStyle = Math.random() < 0.5 ? '#3c7f3e' : '#5cae57'; c.fillRect(rand(0, WORLD) | 0, rand(0, WORLD) | 0, 2, 2); }
  const path = new Path2D();
  S.forEach((p, i) => (i ? path.lineTo(p.x, p.y) : path.moveTo(p.x, p.y)));
  path.closePath();
  c.lineJoin = 'round';
  c.lineCap = 'butt';
  c.strokeStyle = '#d9b27a'; c.lineWidth = ROAD + 28; c.stroke(path);            // 길가 모래밭
  c.strokeStyle = PAL.W; c.lineWidth = ROAD + 8; c.stroke(path);                  // 연석 (하양 · 빨강 번갈아)
  c.setLineDash([10, 10]); c.strokeStyle = '#d03838'; c.stroke(path); c.setLineDash([]);
  c.strokeStyle = '#5d6070'; c.lineWidth = ROAD; c.stroke(path);                  // 도로
  c.setLineDash([14, 18]); c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 2; c.stroke(path); c.setLineDash([]); // 가운데 점선
  // 출발선 (체크무늬)
  const p0 = S[0];
  c.save(); c.translate(p0.x, p0.y); c.rotate(p0.a);
  for (let row = 0; row < 2; row++) for (let i = -ROAD / 2; i < ROAD / 2; i += 4) {
    c.fillStyle = ((i / 4 + row) & 1) ? PAL.K : PAL.W;
    c.fillRect(-4 + row * 4, i, 4, 4);
  }
  c.restore();
  // 바닥 그림은 색 숫자 묶음으로 (한 칸 = 숫자 하나라 빨리 옮겨 그림)
  const tex = new Uint32Array(c.getImageData(0, 0, WORLD, WORLD).data.buffer.slice(0));
  // 도로(연석 포함) 여부
  const m = document.createElement('canvas');
  m.width = m.height = WORLD;
  const mc = m.getContext('2d', { willReadFrequently: true });
  mc.lineJoin = 'round'; mc.strokeStyle = '#fff'; mc.lineWidth = ROAD + 8; mc.stroke(path);
  const md = mc.getImageData(0, 0, WORLD, WORLD).data;
  const mask = new Uint8Array(WORLD * WORLD);
  for (let i = 0; i < mask.length; i++) mask[i] = md[i * 4 + 3] > 128 ? 1 : 0;
  // 작은 지도
  const xs = S.map((p) => p.x), ys = S.map((p) => p.y);
  const minX = Math.min(...xs), minY = Math.min(...ys), span = Math.max(Math.max(...xs) - minX, Math.max(...ys) - minY);
  const MAP = 50, msc = (MAP - 4) / span;
  const map = document.createElement('canvas');
  map.width = map.height = MAP;
  const mp = map.getContext('2d');
  const toMap = (x, y) => [2 + (x - minX) * msc, 2 + (y - minY) * msc];
  mp.lineJoin = 'round';
  mp.beginPath(); S.forEach((p, i) => { const [x, y] = toMap(p.x, p.y); i ? mp.lineTo(x, y) : mp.moveTo(x, y); }); mp.closePath();
  mp.strokeStyle = 'rgba(13,14,24,.75)'; mp.lineWidth = 5; mp.stroke();
  mp.strokeStyle = 'rgba(244,244,244,.85)'; mp.lineWidth = 2; mp.stroke();
  return { tex, mask, map, toMap };
}

// 하늘: 파란 하늘 + 먼 산 + 가까운 언덕 + 구름 (가로 640칸이 이어지게 반복)
function buildSky() {
  const SW = 640, cv = document.createElement('canvas');
  cv.width = SW; cv.height = HZ + 1;
  const c = cv.getContext('2d');
  const g = c.createLinearGradient(0, 0, 0, HZ);
  g.addColorStop(0, '#3b8fe0'); g.addColorStop(1, '#a8e0ff');
  c.fillStyle = g; c.fillRect(0, 0, SW, HZ + 1);
  const wave = (x, parts) => parts.reduce((s, [k, amp, ph]) => s + Math.sin((x / SW) * TAU * k + ph) * amp, 0);
  for (let x = 0; x < SW; x++) {
    const far = Math.round(HZ - 22 - wave(x, [[3, 7, 0.4], [7, 4, 1.3], [13, 2, 2.1]]));
    c.fillStyle = '#7d9cc2'; c.fillRect(x, far, 1, HZ + 1 - far);
    c.fillStyle = '#e8f0ff'; if (far < HZ - 26) c.fillRect(x, far, 1, 2); // 눈 덮인 봉우리
    const near = Math.round(HZ - 8 - wave(x, [[5, 4, 2.2], [11, 2, 0.7]]));
    c.fillStyle = '#2f7a3f'; c.fillRect(x, near, 1, HZ + 1 - near);
  }
  c.fillStyle = PAL.W;
  for (const [x, y, w] of [[40, 10, 26], [190, 18, 34], [330, 8, 22], [470, 15, 30], [590, 6, 18]]) {
    c.fillRect(x, y, w, 4); c.fillRect(x + 4, y - 3, w - 10, 3); c.fillRect(x + 8, y - 5, w - 18, 2);
  }
  return cv;
}

// 길가 나무 (트랙에서 충분히 떨어진 곳에만)
function placeTrees() {
  const trees = [];
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < N; i += 9) {
    for (const side of [-1, 1]) {
      if (rnd() < 0.35) continue;
      const p = S[i], d = ROAD / 2 + 26 + rnd() * 60;
      const x = p.x + p.nx * side * d, y = p.y + p.ny * side * d;
      if (x < 10 || y < 10 || x > WORLD - 10 || y > WORLD - 10) continue;
      let near = Infinity;
      for (const q of S) near = Math.min(near, (q.x - x) ** 2 + (q.y - y) ** 2);
      if (near < (ROAD / 2 + 22) ** 2) continue;
      trees.push({ x, y, s: 0.9 + rnd() * 0.5 });
    }
  }
  return trees;
}

// ---------- 조작부 (화면에 겹쳐 놓는 버튼) ----------
function buildControls() {
  const app = document.getElementById('app');
  const wrap = document.createElement('div');
  wrap.className = 'race-ctl';
  wrap.innerHTML = `
    <div class="rc-side rc-left"><button class="rc-btn" data-k="left">◀</button><button class="rc-btn" data-k="right">▶</button></div>
    <div class="rc-side rc-right"><button class="rc-btn rc-item" data-k="item">아이템</button><button class="rc-btn rc-boost" data-k="boost">부스터</button><button class="rc-btn rc-drift" data-k="drift">드리프트</button></div>`;
  app.appendChild(wrap);
  // itemHit · boostHit: 이번에 새로 눌림 (게임이 한 번 읽으면 지움)
  const ctl = { left: false, right: false, drift: false, item: false, boost: false, itemHit: false, boostHit: false };
  const count = { left: 0, right: 0, drift: 0, item: 0, boost: 0 };
  const keyHeld = { left: false, right: false, drift: false, item: false, boost: false };
  const btn = (k) => wrap.querySelector(`[data-k="${k}"]`);
  const refresh = () => {
    for (const k in count) {
      const on = count[k] > 0 || keyHeld[k];
      if (on && !ctl[k] && (k === 'item' || k === 'boost')) ctl[k + 'Hit'] = true;
      ctl[k] = on;
      btn(k).classList.toggle('on', on);
    }
  };
  // 손가락마다 지금 누르고 있는 버튼. 왼쪽(◀ ▶)은 손가락을 밀어 옆 버튼으로 옮길 수 있음
  const fingers = new Map();
  const setFinger = (id, k) => {
    const old = fingers.get(id);
    if (old === k) return;
    if (old) count[old]--;
    if (k) { count[k]++; buzz(6); fingers.set(id, k); } else fingers.delete(id);
    refresh();
  };
  const keyAt = (e) => document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.rc-btn')?.dataset.k;
  wrap.querySelectorAll('.rc-side').forEach((side) => {
    const slide = side.classList.contains('rc-left');
    side.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      unlockSound();
      const k = keyAt(e);
      if (!k) return;
      side.setPointerCapture(e.pointerId);
      setFinger(e.pointerId, k);
    });
    side.addEventListener('pointermove', (e) => {
      if (!slide || !fingers.has(e.pointerId)) return;
      const k = keyAt(e);
      if (k === 'left' || k === 'right') setFinger(e.pointerId, k);
    });
    const up = (e) => setFinger(e.pointerId, null);
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((ev) => side.addEventListener(ev, up));
    side.addEventListener('contextmenu', (e) => e.preventDefault());
  });
  // PC 키보드: ← → 방향, Shift·스페이스·X 드리프트, Ctrl·Z 아이템, ↑·C 부스터
  const KEYS = { ArrowLeft: 'left', ArrowRight: 'right', a: 'left', d: 'right', ' ': 'drift', x: 'drift', Shift: 'drift', z: 'item', Control: 'item', ArrowUp: 'boost', c: 'boost' };
  const keyOf = (e) => KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key];
  const kd = (e) => { const k = keyOf(e); if (!k) return; e.preventDefault(); keyHeld[k] = true; refresh(); };
  const ku = (e) => { const k = keyOf(e); if (!k) return; keyHeld[k] = false; refresh(); };
  const clear = () => { fingers.clear(); for (const k in count) { count[k] = 0; keyHeld[k] = false; } refresh(); };
  window.addEventListener('keydown', kd);
  window.addEventListener('keyup', ku);
  window.addEventListener('blur', clear);
  return {
    ctl, clear,
    show(on) { wrap.classList.toggle('hidden', !on); if (!on) clear(); },
    remove() { window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); window.removeEventListener('blur', clear); wrap.remove(); },
  };
}

// 캐릭터 고르기 창
function buildPicker(onPick) {
  const app = document.getElementById('app');
  const box = document.createElement('div');
  box.className = 'race-pick pixel-box hidden';
  box.innerHTML = '<p class="ov-title">캐릭터 고르기</p><div class="race-pick-grid"></div><p class="race-pick-note">모든 캐릭터의 성능은 같아요</p>';
  const grid = box.querySelector('.race-pick-grid');
  const { karts } = assets();
  CHARS.forEach((c, i) => {
    const b = document.createElement('button');
    const cv = document.createElement('canvas');
    const img = karts[i].normal.front;
    cv.width = img.width; cv.height = img.height;
    cv.getContext('2d').drawImage(img, 0, 0);
    b.append(cv, Object.assign(document.createElement('span'), { textContent: c.name }));
    b.onclick = () => { unlockSound(); sfx.ready(); onPick(i); };
    grid.appendChild(b);
  });
  app.appendChild(box);
  return {
    show(sel) { grid.querySelectorAll('button').forEach((b, i) => b.classList.toggle('sel', i === sel)); box.classList.remove('hidden'); },
    hide() { box.classList.add('hidden'); },
    remove() { box.remove(); },
  };
}

// ---------- 게임 ----------
export function createRace(canvas, { onGameOver }) {
  const ctx = canvas.getContext('2d');
  const A = assets();
  const trees = placeTrees();
  const img = ctx.createImageData(W, H);
  const buf = new Uint32Array(img.data.buffer);
  const OUTSIDE = A.tex[0];
  const tex = A.tex.slice(); // 이번 판 바닥 그림 (드리프트 타이어 자국이 그려짐, 판마다 처음 그림으로 되돌림)
  const controls = buildControls();
  const ctl = controls.ctl;
  let myChar = 0;
  try { myChar = clamp(+localStorage.getItem('raceChar') || 0, 0, CHARS.length - 1); } catch {}
  const picker = buildPicker((i) => {
    myChar = i;
    try { localStorage.setItem('raceChar', String(i)); } catch {}
    picker.hide();
    begin();
  });
  let s, raf, last;

  const onRoad = (x, y) => {
    const ix = x | 0, iy = y | 0;
    return ix >= 0 && iy >= 0 && ix < WORLD && iy < WORLD && A.mask[iy * WORLD + ix] === 1;
  };

  function makeKart(ch, slot, isPlayer, skill) {
    // 출발선 뒤 두 줄로 (지그재그)
    const row = Math.floor(slot / 2), col = slot % 2 ? 1 : -1;
    const back = 14 + row * 16 + (slot % 2) * 7;
    const i0 = (N - Math.round(back / STEP)) % N;
    const p = S[i0];
    return {
      ch, isPlayer, skill, mul: 1,
      x: p.x + p.nx * col * 13, y: p.y + p.ny * col * 13, z: 0, a: p.a, mv: p.a, v: 0,
      idx: i0, prog: i0 - N, lapDone: -1, lapStart: 0, best: Infinity, finished: false, finishT: 0,
      // st: 부드럽게 따라가는 방향키 값, gauge: 부스터 게이지(0~1), boosters: 모아 둔 부스터, ibT: 순간 부스터를 쓸 수 있는 남은 시간
      st: 0, gauge: 0, boosters: 0, ibT: 0, skid: null,
      drift: null, prevDrift: false, hopT: 0, boostT: 0, bulkT: 0, spinT: 0,
      item: null, rollT: 0, itemWait: 0, lane: rand(-14, 14), laneT: rand(1, 3), backT: 0, offT: 0,
    };
  }

  function reset() {
    const others = CHARS.map((_, i) => i).filter((i) => i !== myChar).sort(() => Math.random() - 0.5);
    const skills = [0.99, 0.975, 0.96, 0.945, 0.93].sort(() => Math.random() - 0.5);
    const karts = others.map((ch, i) => makeKart(ch, i, false, skills[i]));
    const me = makeKart(myChar, 5, true, 1);
    karts.push(me);
    s = {
      phase: 'pick', t: 0, count: 0, raceT: 0, endT: 0,
      karts, me, order: [...karts],
      boxes: [0.22, 0.52, 0.8].flatMap((f) => {
        const p = S[Math.round(f * N) % N];
        return [-21, -7, 7, 21].map((o) => ({ x: p.x + p.nx * o, y: p.y + p.ny * o, alive: true, t: 0 }));
      }),
      ices: [], gifts: [], parts: [], banner: null,
      cam: { x: 0, y: 0, a: me.a },
      stat: { boosts: 0, hits: 0, items: 0 },
    };
    s.cam.a = me.a;
    tex.set(A.tex);
  }

  // 캐릭터를 고르면 카운트다운 시작
  function begin() {
    reset();
    s.phase = 'count';
    s.count = 3.6;
    controls.show(true);
    sfx.ready();
  }

  function banner(text, col = PAL.Y, t = 1.4) { s.banner = { text, col, t, max: t }; }

  // ---------- 순위 ----------
  function updateOrder() {
    s.order = [...s.karts].sort((a, b) => (a.finished || b.finished
      ? (a.finished ? a.finishT : Infinity) - (b.finished ? b.finishT : Infinity) || b.prog - a.prog
      : b.prog - a.prog));
    s.order.forEach((k, i) => { k.rank = i + 1; });
  }

  // 트랙에서 가장 가까운 점 찾기 (지난번 자리 근처만 살핌) → 얼마나 나아갔는지
  function track(k) {
    let best = k.idx, bd = Infinity;
    for (let o = -24; o <= 24; o++) {
      const i = (k.idx + o + N) % N, p = S[i];
      const d = (p.x - k.x) ** 2 + (p.y - k.y) ** 2;
      if (d < bd) { bd = d; best = i; }
    }
    let d = best - k.idx;
    if (d > N / 2) d -= N;
    if (d < -N / 2) d += N;
    k.idx = best;
    k.prog += d;
    return d;
  }

  // ---------- 효과 ----------
  function part(x, y, z, col, opts = {}) {
    if (s.parts.length > 220) s.parts.shift();
    s.parts.push({ x, y, z, vx: opts.vx || 0, vy: opts.vy || 0, vz: opts.vz || 0, col, life: opts.life || 0.4, max: opts.life || 0.4, size: opts.size || 1, g: opts.g ?? 60 });
  }
  function burst(x, y, cols, n = 18, spd = 40) {
    for (let i = 0; i < n; i++) {
      const a = rand(0, TAU), v = rand(spd * 0.3, spd);
      part(x, y, rand(1, 4), pick(cols), { vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: rand(20, 60), life: rand(0.4, 0.8), size: rand(1, 2.2) });
    }
  }

  function boost(k, sec) {
    k.boostT = Math.max(k.boostT, sec);
    k.v = Math.max(k.v, VMAX * 1.05);
    if (k.isPlayer) { sfx.kartBoost(); s.stat.boosts++; }
  }
  // 부스터 게이지: 가득 차면 부스터 1개 (최대 2개까지 모아 둠)
  function fillGauge(k, amt) {
    if (k.boosters >= MAX_BOOSTERS) { k.gauge = Math.min(1, k.gauge + amt); return; }
    k.gauge += amt;
    if (k.gauge >= 1) {
      k.gauge -= 1;
      k.boosters++;
      if (k.isPlayer) { sfx.kartSpark(2); buzz(20); }
    }
  }
  function useBooster(k) {
    if (k.boosters <= 0 || k.spinT > 0) return;
    k.boosters--;
    boost(k, BOOST_SEC);
    if (k.boosters < MAX_BOOSTERS && k.gauge >= 1) fillGauge(k, 0);
  }
  // 드리프트 하는 동안 뒷바퀴 두 개가 도로에 검은 자국을 남김 (지난 장면 자리에서 이어 그림)
  function stamp(x, y) {
    const ix = x | 0, iy = y | 0;
    for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) {
      const i = (iy + dy) * WORLD + ix + dx;
      if (A.mask[i] === 1) tex[i] = SKID;
    }
  }
  function skidMarks(k) {
    const fx = Math.cos(k.a), fy = Math.sin(k.a);
    const pts = [-1, 1].map((sd) => [k.x - fx * 3.5 - fy * 3.2 * sd, k.y - fy * 3.5 + fx * 3.2 * sd]);
    if (k.skid) {
      for (let i = 0; i < 2; i++) {
        const [ax, ay] = k.skid[i], [bx, by] = pts[i];
        const n = Math.min(12, Math.ceil(Math.hypot(bx - ax, by - ay)));
        for (let j = 1; j <= n; j++) stamp(lerp(ax, bx, j / n), lerp(ay, by, j / n));
      }
    }
    k.skid = pts;
  }
  function spin(k) {
    if (k.bulkT > 0 || k.spinT > 0) return;
    k.spinT = 1.1;
    k.drift = null;
    k.v *= 0.5;
    if (k.isPlayer) { sfx.kartSpin(); buzz([60, 40, 60]); s.stat.hits++; }
    else if (dist(k, s.me) < 160) sfx.kartSpin(true);
  }
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  function useItem(k) {
    const it = k.item;
    k.item = null;
    if (k.isPlayer) s.stat.items++;
    const fx = Math.cos(k.a), fy = Math.sin(k.a);
    if (it === 'coffee') boost(k, 1.5);
    else if (it === 'rice') { k.bulkT = 4.5; if (k.isPlayer) sfx.powerUp(); }
    else if (it === 'ice') { s.ices.push({ x: k.x - fx * 11, y: k.y - fy * 11, life: 30 }); if (k.isPlayer) sfx.kartDrop(); }
    else if (it === 'gift') {
      // 바로 앞 순위 카트를 쫓아감 (너무 멀면 트랙을 따라 날아감)
      const ahead = s.order[k.rank - 2];
      const target = ahead && !ahead.finished && (ahead.prog - k.prog) * STEP < 520 ? ahead : null;
      s.gifts.push({ x: k.x + fx * 9, y: k.y + fy * 9, a: k.a, owner: k, target, life: 4, idx: k.idx, prog: 0, safe: 0.3 });
      if (k.isPlayer || dist(k, s.me) < 160) sfx.whoosh();
    }
  }

  // ---------- 운전 ----------
  const NO_INPUT = { steer: 0, drift: false, item: false, boost: false };
  function playerInput() {
    const item = ctl.itemHit, boost = ctl.boostHit;
    ctl.itemHit = ctl.boostHit = false;
    return { steer: (ctl.right ? 1 : 0) - (ctl.left ? 1 : 0), drift: ctl.drift, item, boost };
  }
  function cpuInput(k, dt) {
    k.laneT -= dt;
    if (k.laneT <= 0) { k.lane = rand(-17, 17); k.laneT = rand(1.2, 3.5); }
    const look = 9 + Math.round(k.v / 18);
    const p = S[(k.idx + look) % N];
    // 앞길에 빙판이 있으면 반대쪽으로 비켜 감
    for (const ic of s.ices) {
      if ((ic.x - p.x) ** 2 + (ic.y - p.y) ** 2 < 26 ** 2) {
        k.lane = (ic.x - p.x) * p.nx + (ic.y - p.y) * p.ny > 0 ? -18 : 18;
        k.laneT = 1;
      }
    }
    const tx = p.x + p.nx * k.lane, ty = p.y + p.ny * k.lane;
    const steer = clamp(angDiff(Math.atan2(ty - k.y, tx - k.x), k.a) * 3, -1, 1);
    let item = false;
    if (k.item && k.rollT <= 0) {
      k.itemWait -= dt;
      if (k.itemWait <= 0) {
        const near = (dir, range) => s.karts.some((o) => o !== k && dir * (o.prog - k.prog) > 0 && dir * (o.prog - k.prog) * STEP < range);
        if (k.item === 'coffee' || k.item === 'rice') item = onRoad(k.x, k.y) && k.spinT <= 0;
        else if (k.item === 'gift') item = near(1, 360) || k.itemWait < -6;
        else item = near(-1, 140) || k.itemWait < -8;
      }
    }
    // 컴퓨터는 드리프트를 안 하는 대신 게이지가 시간에 따라 저절로 차고, 곧은 길에서 부스터를 씀
    fillGauge(k, (dt / 11) * k.skill);
    const boost = k.boosters > 0 && Math.abs(steer) < 0.25 && onRoad(k.x, k.y) && Math.random() < dt * 0.8;
    return { steer, drift: false, item, boost };
  }

  function drive(k, inp, dt) {
    if (k.spinT > 0) { k.spinT -= dt; inp = NO_INPUT; }
    const road = onRoad(k.x, k.y);
    // 방향키 값은 바로 1이 되지 않고 부드럽게 올라감 (끝까지 0.25초, 놓으면 0.12초 만에 0)
    const want = inp.steer;
    const rate = want !== 0 && (k.st === 0 || Math.sign(want) === Math.sign(k.st)) && Math.abs(want) > Math.abs(k.st) ? 4 : 8;
    k.st += clamp(want - k.st, -rate * dt, rate * dt);
    const steer = k.st;

    let top = VMAX * k.mul;
    if (k.bulkT > 0) { k.bulkT -= dt; top *= 1.18; }
    if (k.boostT > 0) { k.boostT -= dt; top *= 1.35; }
    else if (!road && k.bulkT <= 0) top *= 0.5;
    if (k.drift) top *= 0.97;
    if (k.spinT > 0) top = 0;
    if (k.v < top) k.v = Math.min(top, k.v + (k.boostT > 0 ? 220 : ACC) * dt);
    else k.v = Math.max(top, k.v - (k.spinT > 0 ? 160 : road ? 60 : 170) * dt);

    // 드리프트 시작: 방향키를 누른 채 드리프트 버튼 → 꼬리를 툭 털며 옆으로 미끄러지기 시작
    // 드리프트가 끝나는 순간(카트가 똑바로 선 직후) 드리프트 버튼을 짧게 누르면 순간 부스터
    const pressed = inp.drift && !k.prevDrift;
    k.prevDrift = inp.drift;
    if (k.ibT > 0) k.ibT -= dt;
    if (pressed && k.spinT <= 0) {
      if (Math.abs(inp.steer) > 0 && k.v > 40) {
        k.drift = { dir: Math.sign(inp.steer), t: 0, sT: 0 };
        k.a += k.drift.dir * 0.2;
        k.hopT = 0.16;
        k.ibT = 0;
        if (k.isPlayer) sfx.kartSkid();
      } else if (k.ibT > 0) {
        k.ibT = 0;
        boost(k, 0.55);
        if (k.isPlayer) banner('순간 부스터!', '#41a6f6', 0.8);
      }
    }

    if (k.drift) {
      const d = k.drift;
      d.t += dt;
      const same = Math.sign(steer) === d.dir ? Math.abs(steer) : 0;
      const counter = Math.sign(steer) === -d.dir && Math.abs(steer) > 0.2;
      // 카트 머리가 도는 속도: 같은 쪽 방향키를 누를수록 크게, 드리프트 버튼을 계속 누르면 더 크게, 반대 방향키면 되돌아옴
      let rot = counter ? -d.dir * 1.8 : d.dir * DRIFT_TURN * (same > 0 ? 0.5 + 0.5 * same : inp.drift ? 0.25 : 0) * (inp.drift ? 1.15 : 1);
      rot *= clamp(k.v / 45, 0, 1);
      k.a += rot * dt;
      // 접지력이 약해서 실제로 나아가는 방향은 카트 머리를 천천히 따라감 → 옆으로 미끄러짐
      const grip = counter ? 6 : inp.drift ? 2.2 : same > 0 ? 3 : 5;
      k.mv += angDiff(k.a, k.mv) * Math.min(1, grip * dt);
      const sl = angDiff(k.a, k.mv);
      if (Math.abs(sl) > MAX_SLIP) k.a = k.mv + Math.sign(sl) * MAX_SLIP;
      k.v -= k.v * 0.12 * Math.abs(sl) * dt; // 옆으로 미끄러지는 만큼 조금씩 느려짐
      if (road) fillGauge(k, Math.abs(sl) * (k.v / VMAX) * GAUGE_RATE * dt);
      skidMarks(k);
      // 타이어 연기
      if (Math.random() < 0.5) part(k.x - Math.cos(k.a) * 4, k.y - Math.sin(k.a) * 4, 0.5, pick(['#c7ccd6', '#e8ecf2']), { vx: rand(-10, 10), vy: rand(-10, 10), vz: rand(8, 20), life: 0.45, size: 1.6, g: 0 });
      if (k.isPlayer && (d.sT -= dt) <= 0) { d.sT = 0.28; sfx.kartSkid(); }
      // 끝: 방향키를 놓고 카트가 거의 똑바로 섰을 때 · 너무 느려졌을 때 · 부딪혀 돌 때
      if ((same === 0 && !inp.drift && Math.abs(sl) < 0.1) || k.v < 30 || k.spinT > 0) {
        if (d.t > 0.35 && k.spinT <= 0 && k.v >= 30) k.ibT = 0.45;
        k.drift = null;
        k.skid = null;
      }
    } else {
      // 보통 운전 (컴퓨터는 드리프트를 안 하는 대신 조금 더 잘 돎)
      const turn = k.isPlayer ? TURN : TURN * 1.2;
      k.a += steer * turn * clamp(k.v / 45, 0, 1) * dt;
      k.mv += angDiff(k.a, k.mv) * Math.min(1, 9 * dt);
    }
    k.x = clamp(k.x + Math.cos(k.mv) * k.v * dt, 6, WORLD - 6);
    k.y = clamp(k.y + Math.sin(k.mv) * k.v * dt, 6, WORLD - 6);

    if (k.hopT > 0) { k.hopT -= dt; k.z = Math.sin(clamp(1 - k.hopT / 0.2, 0, 1) * Math.PI) * 3; } else k.z = 0;
    // 풀밭 흙먼지
    if (!road && k.v > 30 && Math.random() < 0.5) part(k.x - Math.cos(k.a) * 4, k.y - Math.sin(k.a) * 4, 0.5, pick(['#a8743c', '#d9b27a']), { vz: rand(15, 30), life: 0.35, size: 1.3 });
    // 부스터 불꽃
    if (k.boostT > 0 && Math.random() < 0.7) part(k.x - Math.cos(k.a) * 5, k.y - Math.sin(k.a) * 5, 1.5, pick([PAL.Y, '#ef7d57', PAL.W]), { vx: -Math.cos(k.a) * 30, vy: -Math.sin(k.a) * 30, vz: 5, life: 0.2, size: 1.5, g: 0 });

    if (inp.item && k.item && k.rollT <= 0 && k.spinT <= 0) useItem(k);
    if (inp.boost) useBooster(k);
    if (k.rollT > 0) { k.rollT -= dt; if (k.rollT <= 0 && k.isPlayer) { sfx.kartItem(); banner(ITEMS[k.item].name, PAL.W, 1); } }

    // 바퀴 · 골인
    const moved = track(k);
    k.backT = moved < 0 && k.spinT <= 0 ? k.backT + dt : Math.max(0, k.backT - dt * 2);
    const lap = Math.floor(k.prog / N);
    if (lap > k.lapDone) {
      if (k.lapDone >= 0) k.best = Math.min(k.best, s.raceT - k.lapStart);
      k.lapStart = k.lapDone < 0 ? 0 : s.raceT;
      k.lapDone = lap;
      if (lap >= LAPS && !k.finished) {
        k.finished = true;
        k.finishT = s.raceT;
        if (k.isPlayer) finishPlayer();
      } else if (k.isPlayer && lap >= 1) {
        sfx.kartLap(lap === LAPS - 1);
        banner(lap === LAPS - 1 ? '마지막 바퀴!' : `${lap + 1}바퀴째`, lap === LAPS - 1 ? '#ff5050' : PAL.Y, 1.6);
      }
    }
  }

  function finishPlayer() {
    updateOrder();
    s.phase = 'finish';
    s.endT = 3.4;
    s.place = s.me.rank;
    sfx.kartFinish(s.place <= 3);
    buzz([80, 60, 80]);
    banner(`골인! ${s.place}등`, s.place === 1 ? PAL.Y : PAL.W, 3.4);
  }

  function endRace() {
    s.phase = 'done';
    controls.show(false);
    const me = s.me, place = s.place;
    const time = me.finishT;
    const timePts = Math.max(0, Math.round((TIME_PAR - time) * 10));
    const score = PLACE_PTS[place - 1] + timePts;
    // 아직 못 들어온 카트는 남은 거리로 시간을 어림해서 순서 정리
    const eta = (k) => (k.finished ? k.finishT : s.raceT + ((LAPS * N - k.prog) * STEP) / (VMAX * 0.95));
    const final = [...s.karts].sort((a, b) => eta(a) - eta(b));
    const podium = final.slice(0, 3).map((k, i) => `${i + 1}등 ${k.isPlayer ? '나' : CHARS[k.ch].name}`).join(' · ');
    onGameOver(score, {
      title: place === 1 ? '우승!' : `${place}등`,
      quiet: true,
      detail: podium,
      rows: [
        ['순위', `${place}등 / ${s.karts.length}명`],
        ['기록', fmtTime(time)],
        ['가장 빠른 바퀴', fmtTime(me.best)],
        ['점수', `순위 ${PLACE_PTS[place - 1]} + 기록 ${timePts}`],
      ],
    });
  }

  // ---------- 한 장면 진행 ----------
  function update(dt) {
    s.t += dt;
    if (s.banner && (s.banner.t -= dt) <= 0) s.banner = null;
    if (s.phase === 'count') {
      const before = Math.ceil(s.count - 0.6);
      s.count -= dt;
      const now = Math.ceil(s.count - 0.6);
      if (now !== before && now >= 1 && now <= 3) sfx.ready();
      if (s.count <= 0.6 && before > 0) { sfx.go(); banner('출발!', PAL.Y, 1); }
      if (s.count <= 0.6) s.phase = 'race';
    }
    const racing = s.phase === 'race' || s.phase === 'finish';
    if (racing) {
      s.raceT += dt;
      updateOrder();
      const me = s.me;
      for (const k of s.karts) {
        // 컴퓨터는 나와 너무 벌어지지 않게 살짝 조절 (앞서면 조금 느리게, 뒤처지면 조금 빠르게)
        if (!k.isPlayer) {
          const gap = (k.prog - me.prog) * STEP;
          k.mul = me.finished ? k.skill : k.skill * (gap > 0 ? lerp(1, 0.9, clamp(gap / 700, 0, 1)) : lerp(1, 1.07, clamp(-gap / 700, 0, 1)));
        }
        drive(k, k.isPlayer && !k.finished ? playerInput() : cpuInput(k, dt), dt);
      }
      collide();
      updateItems(dt);
      if (s.phase === 'finish' && (s.endT -= dt) <= 0) endRace();
    }
    for (const b of s.boxes) if (!b.alive && (b.t -= dt) <= 0) b.alive = true;
    for (const p of s.parts) {
      p.x += p.vx * dt; p.y += p.vy * dt; p.z = Math.max(0, p.z + p.vz * dt); p.vz -= p.g * dt;
      p.life -= dt;
    }
    s.parts = s.parts.filter((p) => p.life > 0);
    updateCamera(dt);
  }

  // 카트끼리 부딪히면 밀어냄 (근육 떡 상태면 상대가 튕겨 나가며 빙글)
  function collide() {
    const ks = s.karts;
    for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) {
      const a = ks[i], b = ks[j];
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
      if (d >= 7 || d === 0) continue;
      const push = (7 - d) / 2, nx = dx / d, ny = dy / d;
      a.x -= nx * push; a.y -= ny * push;
      b.x += nx * push; b.y += ny * push;
      if (a.bulkT > 0 && b.bulkT <= 0) spin(b);
      else if (b.bulkT > 0 && a.bulkT <= 0) spin(a);
      else if (a.isPlayer || b.isPlayer) { if (!s.bumpT || s.t - s.bumpT > 0.3) { s.bumpT = s.t; sfx.block(); buzz(15); } }
    }
  }

  function updateItems(dt) {
    // ? 상자
    for (const b of s.boxes) {
      if (!b.alive) continue;
      for (const k of s.karts) {
        if ((k.x - b.x) ** 2 + (k.y - b.y) ** 2 > 8 * 8) continue;
        b.alive = false;
        b.t = BOX_RESPAWN;
        burst(b.x, b.y, [PAL.Y, PAL.O, PAL.W], 10, 30);
        if (!k.item && k.rollT <= 0) {
          k.item = rollItem(k.rank);
          k.rollT = k.isPlayer ? 1 : 0.5;
          k.itemWait = rand(0.8, 2.5);
          if (k.isPlayer) sfx.kartBox();
        }
        break;
      }
    }
    // 빙판
    for (const ic of s.ices) {
      ic.life -= dt;
      for (const k of s.karts) {
        if ((k.x - ic.x) ** 2 + (k.y - ic.y) ** 2 > 6 * 6) continue;
        ic.life = 0;
        burst(ic.x, ic.y, ['#9cdcff', PAL.W], 12, 30);
        if (k.bulkT > 0) sfx.crack(); else spin(k);
        break;
      }
    }
    s.ices = s.ices.filter((ic) => ic.life > 0);
    // 선물 폭탄
    for (const g of s.gifts) {
      g.life -= dt; g.safe -= dt;
      let tx, ty;
      if (g.target && !g.target.finished && g.target.spinT <= 0) { tx = g.target.x; ty = g.target.y; }
      else { const p = S[(g.idx + 10) % N]; tx = p.x; ty = p.y; }
      g.a += clamp(angDiff(Math.atan2(ty - g.y, tx - g.x), g.a), -5 * dt, 5 * dt);
      g.x += Math.cos(g.a) * 210 * dt;
      g.y += Math.sin(g.a) * 210 * dt;
      track(g);
      if (Math.random() < 0.5) part(g.x, g.y, 3, pick([PAL.Y, PAL.W]), { life: 0.25, vz: 5 });
      for (const k of s.karts) {
        if ((k !== g.owner || g.safe <= 0) && (k.x - g.x) ** 2 + (k.y - g.y) ** 2 < 7 * 7) {
          g.life = 0;
          burst(g.x, g.y, ['#38b764', PAL.Y, PAL.W, '#ef7d57'], 22, 50);
          if (k.isPlayer || dist(k, s.me) < 200) sfx.explode();
          spin(k);
          break;
        }
      }
      if (g.life <= 0 && g.life > -1) burst(g.x, g.y, [PAL.W, PAL.Y], 6, 20);
    }
    s.gifts = s.gifts.filter((g) => g.life > 0);
  }

  function updateCamera(dt) {
    const c = s.cam;
    if (s.phase === 'pick' || s.phase === 'idle') {
      // 고르는 동안: 출발선 둘레를 천천히 돌며 보여 줌
      c.a = S[0].a + Math.PI * 0.85 + Math.sin(s.t * 0.3) * 0.5;
      const p = S[N - 8];
      c.x = p.x - Math.cos(c.a) * 70;
      c.y = p.y - Math.sin(c.a) * 70;
      return;
    }
    const me = s.me;
    // 카메라는 카트 머리가 아니라 실제로 나아가는 방향을 따라감 → 드리프트하면 카트가 비스듬히 틀어진 게 보임
    c.a += angDiff(me.mv, c.a) * Math.min(1, 3.5 * dt);
    c.x = me.x - Math.cos(c.a) * CAM_D;
    c.y = me.y - Math.sin(c.a) * CAM_D;
  }

  // ---------- 그리기 ----------
  function drawGround() {
    const c = s.cam, fx = Math.cos(c.a), fy = Math.sin(c.a), rx = -fy, ry = fx;
    let o = (HZ + 1) * W;
    for (let y = HZ + 1; y < H; y++) {
      const dz = (CAM_H * FOC) / (y - HZ), k = dz / FOC;
      let wx = c.x + fx * dz - rx * k * (W / 2), wy = c.y + fy * dz - ry * k * (W / 2);
      const sx = rx * k, sy = ry * k;
      for (let x = 0; x < W; x++) {
        const ix = wx | 0, iy = wy | 0;
        buf[o++] = ix >= 0 && iy >= 0 && ix < WORLD && iy < WORLD ? tex[iy * WORLD + ix] : OUTSIDE;
        wx += sx; wy += sy;
      }
    }
    ctx.putImageData(img, 0, 0);
    // 하늘 (도는 방향에 따라 옆으로 흐름)
    const off = ((((c.a / TAU) * 1280) % 640) + 640) % 640;
    ctx.drawImage(A.sky, -off, 0);
    ctx.drawImage(A.sky, 640 - off, 0);
    // 지평선 근처 아지랑이
    const g = ctx.createLinearGradient(0, HZ, 0, HZ + 16);
    g.addColorStop(0, 'rgba(168,224,255,.95)'); g.addColorStop(1, 'rgba(168,224,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, HZ, W, 16);
  }

  // 땅 위 한 점 → 화면 위치 (안 보이면 null)
  function project(x, y) {
    const c = s.cam, fx = Math.cos(c.a), fy = Math.sin(c.a);
    const dx = x - c.x, dy = y - c.y;
    const fwd = dx * fx + dy * fy;
    if (fwd < 7) return null;
    const side = -dx * fy + dy * fx, sc = FOC / fwd;
    const sx = W / 2 + side * sc;
    if (sx < -80 || sx > W + 80) return null;
    return { x: sx, y: HZ + CAM_H * sc, sc, d: fwd };
  }

  function blit(im, p, unit, lift = 0, alpha = 1) {
    const w = im.width * unit * p.sc, h = im.height * unit * p.sc;
    if (w < 1) return;
    ctx.globalAlpha = alpha;
    ctx.drawImage(im, Math.round(p.x - w / 2), Math.round(p.y - h - lift * p.sc), Math.round(w), Math.round(h));
    ctx.globalAlpha = 1;
  }

  function drawKart(k, p) {
    const c = s.cam;
    const spinA = k.spinT > 0 ? (1 - k.spinT / 1.1) * TAU * 2 : 0;
    const rel = angDiff(k.a + spinA, Math.atan2(k.y - c.y, k.x - c.x));
    const set = A.karts[k.ch][k.bulkT > 0 && Math.floor(s.t * 10) % 2 ? 'gold' : 'normal'];
    // 보는 각도에 따라 뒷모습 · 비스듬한 뒷모습 · 옆모습 · 앞모습
    const ar = Math.abs(rel);
    const view = ar < 0.22 ? set.back : ar < 1.2 ? (rel > 0 ? set.qR : set.qL) : ar > 2.6 ? set.front : rel > 0 ? set.sideR : set.sideL;
    // 그림자
    const sw = 18 * ART * p.sc;
    ctx.fillStyle = 'rgba(0,0,0,.3)';
    ctx.fillRect(Math.round(p.x - sw / 2), Math.round(p.y - 1.2 * ART * p.sc), Math.round(sw), Math.max(1, Math.round(2 * ART * p.sc)));
    const bob = k.v > 20 && !k.z && Math.floor(s.t * 14 + k.ch) % 2 ? 0.4 : 0;
    const scale = k.bulkT > 0 ? ART * 1.25 : ART;
    blit(view, p, scale, k.z + bob);
    // 부스터: 배기구 불꽃
    if (k.boostT > 0 && (view === set.back || view === set.qR || view === set.qL)) {
      const u = ART * p.sc, fl = Math.floor(s.t * 20) % 2;
      const ox = view === set.qR ? -5 : view === set.qL ? 5 : 0; // 비스듬할 땐 뒷면 쪽으로
      ctx.fillStyle = fl ? PAL.Y : '#ef7d57';
      ctx.fillRect(Math.round(p.x + (ox - 3) * u), Math.round(p.y - (k.z + 1) * p.sc - u), Math.round(6 * u), Math.round((3 + fl) * u));
    }
  }

  function drawWorld() {
    const list = [];
    const add = (x, y, fn) => { const p = project(x, y); if (p) list.push({ p, fn }); };
    for (const t of trees) add(t.x, t.y, (p) => blit(A.tree, p, 1.1 * t.s));
    for (const b of s.boxes) if (b.alive) add(b.x, b.y, (p) => blit(A.box, p, 0.55, 2 + Math.sin(s.t * 4 + b.x) * 0.8));
    for (const ic of s.ices) add(ic.x, ic.y, (p) => blit(A.ice, p, 0.6, 0, ic.life < 2 ? ic.life / 2 : 1));
    for (const g of s.gifts) add(g.x, g.y, (p) => blit(A.items.gift, p, 0.5, 2));
    for (const k of s.karts) add(k.x, k.y, (p) => drawKart(k, p));
    for (const q of s.parts) add(q.x, q.y, (p) => {
      const sz = Math.max(1, Math.round(q.size * p.sc * 0.35));
      ctx.fillStyle = q.col;
      ctx.fillRect(Math.round(p.x - sz / 2), Math.round(p.y - q.z * p.sc - sz), sz, sz);
    });
    // 출발선 문 (양쪽 기둥 + 현수막)
    const p0 = S[0], half = ROAD / 2 + 6;
    const L = project(p0.x - p0.nx * half, p0.y - p0.ny * half), R = project(p0.x + p0.nx * half, p0.y + p0.ny * half);
    if (L && R) list.push({ p: { d: (L.d + R.d) / 2 }, fn: () => drawArch(L, R) });
    list.sort((a, b) => b.p.d - a.p.d);
    for (const it of list) it.fn(it.p);
  }

  function drawArch(L, R) {
    const post = (p) => {
      const w = Math.max(1, Math.round(2.5 * p.sc)), h = Math.round(26 * p.sc);
      ctx.fillStyle = PAL.K; ctx.fillRect(Math.round(p.x - w / 2) - 1, Math.round(p.y - h), w + 2, h);
      ctx.fillStyle = '#c7ccd6'; ctx.fillRect(Math.round(p.x - w / 2), Math.round(p.y - h), w, h);
      return p.y - h;
    };
    const ly = post(L), ry = post(R);
    const bh = Math.max(2, Math.round(7 * (L.sc + R.sc) / 2));
    const x0 = Math.round(Math.min(L.x, R.x)), x1 = Math.round(Math.max(L.x, R.x)), y0 = Math.round(Math.min(ly, ry));
    ctx.fillStyle = PAL.K; ctx.fillRect(x0, y0 - 1, x1 - x0, bh + 2);
    ctx.fillStyle = '#b13e53'; ctx.fillRect(x0 + 1, y0, x1 - x0 - 2, bh);
    if (bh >= 8) {
      ctx.font = `${Math.min(16, bh - 2)}px Galmuri11, monospace`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = PAL.Y;
      ctx.fillText('HyoDS 카트', (x0 + x1) / 2, y0 + bh / 2 + 1);
    }
  }

  function text(str, x, y, col, size = 10, align = 'left') {
    ctx.font = `${size}px Galmuri11, Galmuri9, monospace`;
    ctx.textAlign = align;
    ctx.textBaseline = 'top';
    ctx.fillStyle = PAL.K;
    for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1]]) ctx.fillText(str, x + ox, y + oy);
    ctx.fillStyle = col;
    ctx.fillText(str, x, y);
  }

  // 부스터 칸 그림 (작은 불꽃 11x12)
  function drawFlame(x, y) {
    const art = ['....K......', '...KYK.....', '...KYYK....', '..KYOYK.K..', '..KYOOYKYK.', '.KYOOROYOK.', '.KYORRROYK.', 'KYOORRROOYK', 'KYORRWRROYK', 'KYORWWWROYK', '.KYOWWWOYK.', '..KKKKKKK..'];
    const pal = { K: PAL.K, Y: PAL.Y, O: '#ef7d57', R: '#d03838', W: PAL.W };
    art.forEach((r, j) => [...r].forEach((c, i) => { if (c !== '.') { ctx.fillStyle = pal[c]; ctx.fillRect(x + i, y + j, 1, 1); } }));
  }

  function drawHud() {
    const me = s.me;
    if (s.phase === 'pick' || s.phase === 'idle') return;
    // 위 가운데: 바퀴 · 시간 | 아이템 칸 | 부스터 2칸, 그 아래 부스터 게이지
    const lap = clamp(Math.floor(me.prog / N) + 1, 1, LAPS);
    text(`${lap}/${LAPS}바퀴`, W / 2 - 18, 3, lap === LAPS ? '#ff7070' : PAL.W, 10, 'right');
    text(fmtTime(me.finished ? me.finishT : s.raceT), W / 2 - 18, 15, PAL.W, 9, 'right');
    ctx.fillStyle = PAL.K; ctx.fillRect(W / 2 - 13, 2, 26, 26);
    ctx.fillStyle = 'rgba(41,54,111,.85)'; ctx.fillRect(W / 2 - 11, 4, 22, 22);
    const shown = me.rollT > 0 ? ITEM_KEYS[Math.floor(s.t * 14) % ITEM_KEYS.length] : me.item;
    if (shown) { const im = A.items[shown]; ctx.drawImage(im, W / 2 - 6, 4 + Math.floor((22 - im.height) / 2)); }
    for (let i = 0; i < MAX_BOOSTERS; i++) {
      const bx = W / 2 + 17 + i * 19;
      ctx.fillStyle = PAL.K; ctx.fillRect(bx, 6, 17, 18);
      ctx.fillStyle = 'rgba(41,54,111,.85)'; ctx.fillRect(bx + 1, 7, 15, 16);
      if (i < me.boosters) drawFlame(bx + 3, 9);
    }
    // 게이지 (가득 차서 더 못 모으면 깜빡임)
    const gw = 100, gx = W / 2 - gw / 2, gy = 31;
    ctx.fillStyle = PAL.K; ctx.fillRect(gx - 1, gy - 1, gw + 2, 6);
    ctx.fillStyle = 'rgba(41,54,111,.85)'; ctx.fillRect(gx, gy, gw, 4);
    const full = me.boosters >= MAX_BOOSTERS && me.gauge >= 1;
    ctx.fillStyle = full && Math.floor(s.t * 6) % 2 ? PAL.W : '#ef7d57';
    ctx.fillRect(gx, gy, Math.round(gw * clamp(me.gauge, 0, 1)), 4);
    ctx.fillStyle = PAL.Y;
    ctx.fillRect(gx, gy, Math.round(gw * clamp(me.gauge, 0, 1)), 1);
    // 순간 부스터 쓸 수 있는 순간
    if (me.ibT > 0) text('지금 드리프트 버튼!', W / 2, H - 72, '#41a6f6', 10, 'center');
    // 오른쪽: 내 순위
    const r = me.rank || 6;
    text(String(r), W - 26, 30, r === 1 ? PAL.Y : r <= 3 ? PAL.W : '#c7ccd6', 26, 'right');
    text('등', W - 8, 44, PAL.W, 11, 'right');
    // 왼쪽: 순위표 (얼굴)
    s.order.forEach((k, i) => {
      const y = 34 + i * 13;
      if (k.isPlayer) { ctx.fillStyle = 'rgba(255,205,117,.55)'; ctx.fillRect(4, y - 2, 28, 13); }
      text(String(i + 1), 7, y, k.isPlayer ? PAL.Y : PAL.W, 9);
      const hd = A.karts[k.ch].head;
      ctx.drawImage(hd, 18, y + 9 - hd.height);
    });
    // 오른쪽: 작은 지도 (순위 아래)
    const mx = W - 56, my = 62;
    ctx.drawImage(A.map, mx, my);
    for (const k of [...s.karts].reverse()) {
      const [x, y] = A.toMap(k.x, k.y);
      ctx.fillStyle = k.isPlayer ? PAL.W : CHARS[k.ch].body;
      const sz = k.isPlayer ? 4 : 3;
      ctx.fillRect(Math.round(mx + x - sz / 2), Math.round(my + y - sz / 2), sz, sz);
      if (k.isPlayer && Math.floor(s.t * 4) % 2) { ctx.fillStyle = PAL.K; ctx.fillRect(Math.round(mx + x - 1), Math.round(my + y - 1), 2, 2); }
    }
    // 반대로 달릴 때
    if (me.backT > 1 && !me.finished && Math.floor(s.t * 3) % 2) text('반대 방향이에요!', W / 2, 80, '#ff5050', 14, 'center');
    // 카운트다운
    if (s.phase === 'count' && s.count > 0.6) {
      const n = Math.ceil(s.count - 0.6);
      const f = (s.count - 0.6) % 1;
      text(String(n), W / 2, 74 - Math.round((1 - f) * 4), n === 1 ? PAL.Y : PAL.W, 40, 'center');
    }
    if (s.banner) {
      const b = s.banner, age = b.max - b.t;
      const size = b.text.length > 6 ? 18 : 22;
      text(b.text, W / 2, 62 - Math.round(Math.max(0, 0.15 - age) * 60), b.col, size, 'center');
    }
  }

  function draw() {
    ctx.imageSmoothingEnabled = false;
    drawGround();
    drawWorld();
    drawHud();
  }

  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000 || 0);
    last = now;
    update(dt);
    draw();
    raf = requestAnimationFrame(loop);
  }

  // 처음 안내창이 떠 있는 동안에도 뒤에서 트랙을 보여 줌
  reset();
  s.phase = 'idle';
  controls.show(false);
  last = performance.now();
  raf = requestAnimationFrame(loop);

  return {
    start() {
      reset();
      s.phase = 'pick';
      controls.show(false);
      picker.show(myChar);
    },
    stop() {
      cancelAnimationFrame(raf);
      controls.remove();
      picker.remove();
    },
  };
}
