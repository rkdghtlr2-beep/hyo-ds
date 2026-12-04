// 산타 선물 배달: 루돌프 썰매를 타고 밤하늘을 날며 마을 아이들 집 굴뚝에 선물 던지기
//  - 화면을 꾹 누르면 파워 게이지가 오르내림, 손을 떼면 그 세기로 선물을 던짐
//  - 집마다 알맞은 세기가 다름 (게이지에 초록 칸 · 노란 퍼펙트 줄)
//  - 너무 약하면 성층권 바람에 선물이 날아가고, 너무 세면 집이 펑! 날아감 → 10번이면 산타 자격 박탈 (백수 엔딩)
//  - 퍼펙트 5번이면 선글라스 끼고 발칸 미니건으로 선물 연발 (꾹 누르는 동안 발사)
import { PAL } from '../sprites.js';
import { sfx, buzz, unlockSound } from '../sfx.js';
import { bgm } from '../bgm.js';

const W = 180;
const H = 320;
const GROUND = 286;          // 집이 서 있는 땅 높이
const FAILS_MAX = 10;        // 날아간 횟수가 이만큼이면 끝
const PERFECTS_NEED = 5;     // 퍼펙트가 이만큼 쌓이면 미니건
const FEVER_TIME = 7.3;      // 예열 1초 + 가속 0.3초 + 최고 속도 6초
const WIND_TOP = 118, WIND_BOT = 166; // 성층권 바람이 부는 높이
const SACK = { x: 34, y: 66 }; // 선물이 출발하는 곳 (썰매 뒤 선물 자루)

const rand = (a, b) => a + Math.random() * (b - a);
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const pad = (rows) => { const w = Math.max(...rows.map((r) => r.length)); return rows.map((r) => r.padEnd(w, '.')); };

const C = {
  K: PAL.K, W: '#f4f4f4', F: '#f1c9a5', R: '#d03838', r: '#9a2430', Y: '#ffcd75', y: '#e0a040',
  B: '#a8743c', b: '#d9b27a', N: '#6a4a2a', G: '#6e7280', g: '#c7ccd6', S: '#2b2d3a',
};

// ---------- 그림 ----------
// 산타 (옆모습, 오른쪽을 봄, 썰매 위로 보이는 윗몸)
const SANTA = pad([
  '.KK...........',
  'KWWK..KKKK....',
  'KWWKKKRRRRK...',
  '.KKRRRRRRRRK..',
  '...KWWWWWWWWK.',
  '...KFFFFKFFFK.',
  '...KFFFFFFFFFK',
  '..KWWFFFFFFFK.',
  '..KWWWWWWWWWK.',
  '..KWWWWWWWWK..',
  '..KRWWWWWWK...',
  '.KRRRWWWWRK...',
  '.KRRRRRRRRRK..',
  '.KRRRRRRRRRRK.',
  '.KRRRRRRRRRRK.',
]);
// 루돌프 (옆모습, 오른쪽을 봄): 다리 두 장
const DEER = [pad([
  '..............K.K.....',
  '.............KNKNK....',
  '..............KNK.K...',
  '..............KKNKNK..',
  '...............KBBK...',
  '..............KBBBBK..',
  '..............KBKBBBK.',
  '...............KBBBBnK',
  '..KK..........KBBBKK..',
  '.KbBKKKKKKKKKKBBBK....',
  '..KBBBBBBBBBBBBBK.....',
  '...KBBbbbbbbbBBK......',
  '...KBBBBBBBBBBBK......',
  '...KBK.KBK.KBK.KBK....',
  '...KK..KK..KK..KK.....',
]), pad([
  '..............K.K.....',
  '.............KNKNK....',
  '..............KNK.K...',
  '..............KKNKNK..',
  '...............KBBK...',
  '..............KBBBBK..',
  '..............KBKBBBK.',
  '...............KBBBBnK',
  '..KK..........KBBBKK..',
  '.KbBKKKKKKKKKKBBBK....',
  '..KBBBBBBBBBBBBBK.....',
  '...KBBbbbbbbbBBK......',
  '..KBBBBBBBBBBBBBK.....',
  '.KBK...KBK.KBK...KBK..',
  '.KK....KK...KK....KK..',
])];
// 아이 (앞모습 8x12): h 털모자 · c 옷
const KID = pad([
  '..KKKK..',
  '.KhhhhK.',
  'KhhhhhhK',
  'KFFFFFFK',
  'KFKFFKFK',
  'KFFFFFFK',
  '.KFKKFK.',
  '.KccccK.',
  'KccccccK',
  'KccccccK',
  '.KnKKnK.',
  '.KK..KK.',
]);
const KID_LOOKS = [
  { h: '#e04848', c: '#41a6f6', n: '#3a3d55', m: '#e04848' },
  { h: '#38b764', c: '#ef7d57', n: '#3a3d55', m: '#38b764' },
  { h: '#5d6fd6', c: '#ffcd75', n: '#3a3d55', m: '#5d6fd6' },
  { h: '#b55088', c: '#a7f070', n: '#3a3d55', m: '#b55088' },
];
// 선물 받은 아이 (앞모습 12x17): 두 팔을 번쩍 들어 머리 위로 선물 상자를 들고 있음, 입 벌려 활짝 웃음
//  g 상자 · y 리본 · m 벙어리장갑 · c 옷(팔·몸) · h 털모자 · r 입 안. [0] 땅에 선 모습, [1] 공중에서 다리 오므림
const KID_HAPPY = [false, true].map((air) => pad([
  '.KKK....KKK.',   // 상자 위 큼직한 빨간 리본 (양쪽 고리 + 가운데 매듭)
  'KyyyK..KyyyK',
  'KyyyyKKyyyyK',
  '.KKKyyyyKKK.',
  '.KGGGyyGGGK.',   // 초록 상자 뚜껑 (조금 밝게)
  '..KggyyggK..',   // 초록 상자 + 세로 빨간 리본
  '..KggyyggK..',
  '.KKggyyggKK.',
  'KmKKKKKKKKmK',
  'KcK.KKKK.KcK',
  'KcKKhhhhKKcK',
  'KcKhhhhhhKcK',
  '.KKFFFFFFKK.',
  '..KFKFFKFK..',
  '..KFFrrFFK..',
  '..KccccccK..',
  '..KccccccK..',
  '..KccccccK..',
  ...(air ? ['..KnK..KnK..', '..KK....KK..'] : ['..KnK..KnK..', '..KnK..KnK..']),
]));
// 백수 산타 (앞모습, 모자 벗고 초록 츄리닝 차림, 14x16): W 흰 머리·수염 · G 초록 츄리닝 · g 소매 흰 두 줄 · z 지퍼
const JOBLESS = pad([
  '...KKKKKKKK...',
  '..KWFFFFFFWK..',
  '.KWWFFFFFFWWK.',
  '.KWFKKFFKKFWK.',
  '.KWFFFFFFFFWK.',
  '.KWFFFKKFFFWK.',
  '.KWWWWWWWWWWK.',
  '.KWWWKKKKWWWK.',
  '..KWWWWWWWWK..',
  '.KGGGKWWKGGGK.',
  'KgGgGGGzGGgGgK',
  'KgGgGGGzGGgGgK',
  'KgGgGGGzGGgGgK',
  'KgGgGGGzGGgGgK',
  'KGGGGGGzGGGGGK',
  '.KKKKKKKKKKKK.',
]);
const TRACKSUIT = { G: '#2fae5a', g: '#f4f4f4', z: '#f4f4f4' };
// 루돌프 앞모습 (엔딩): 머리(뿔 포함, 고개만 절레절레) + 몸통 따로
const DEER_HEAD = pad([
  'K.K........K.K',
  'KNKNK....KNKNK',
  '.KNKNK..KNKNK.',
  '...KNKKKKNK...',
  '...KBBBBBBK...',
  '..KBBBBBBBBK..',
  '..KBKBBBBKBK..',
  '..KBBBBBBBBK..',
  '...KBbbbbBK...',
  '...KbbnnbbK...',
  '....KbbbbK....',
]);
const DEER_BODY = pad([
  '....KBBBBK....',
  '...KBBBBBBK...',
  '..KBBBBBBBBK..',
  '..KBBbbbbBBK..',
]);

function drawRows(ctx, rows, x, y, sc, cols = {}, flip = false) {
  const w = rows[0].length;
  for (let r = 0; r < rows.length; r++) {
    for (let c = 0; c < w; c++) {
      const ch = rows[r][c];
      if (ch === '.') continue;
      ctx.fillStyle = cols[ch] || C[ch] || PAL[ch] || '#f0f';
      ctx.fillRect(Math.round(x) + (flip ? w - 1 - c : c) * sc, Math.round(y) + r * sc, sc, sc);
    }
  }
}
function disc(ctx, cx, cy, r, col) {
  ctx.fillStyle = col;
  for (let y = -r; y <= r; y++) { const w = Math.round(Math.sqrt(r * r - y * y)); ctx.fillRect(Math.round(cx - w), Math.round(cy + y), w * 2 + 1, 1); }
}

// 선물 상자 (가운데 리본)
function drawGift(ctx, x, y, s, box, ribbon, rot = 0) {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  if (rot) ctx.rotate(rot);
  const h = Math.round(s / 2);
  ctx.fillStyle = C.K; ctx.fillRect(-h - 1, -h - 1, s + 2, s + 2);
  ctx.fillStyle = box; ctx.fillRect(-h, -h, s, s);
  ctx.fillStyle = ribbon; ctx.fillRect(-1, -h, 2, s); ctx.fillRect(-h, -1, s, 2);
  if (s >= 6) { ctx.fillRect(-3, -h - 2, 2, 2); ctx.fillRect(1, -h - 2, 2, 2); }
  ctx.restore();
}
const GIFT_COLS = [['#e04848', '#ffcd75'], ['#38b764', '#f4f4f4'], ['#41a6f6', '#ff77a8'], ['#b55088', '#ffcd75']];

// 선물 없이 그냥 지나친 집 아이가 해탈해서 하는 말
const GIVE_UP = [
  '산타는 역시 없어...',
  '올해도 그냥 가네...',
  '착하게 살았는데...',
  '기대한 내가 바보지',
  '어른들 말은 거짓말',
  '내년엔 기대 안 해',
  '그래, 양말이나 빨자',
];

// ---------- 집 ----------
const HOUSE_TYPES = [
  { w: 34, wallH: 24, roofH: 14 },  // 작은 오두막
  { w: 30, wallH: 38, roofH: 12 },  // 2층집
  { w: 42, wallH: 22, roofH: 10 },  // 넓은 집
];
const WALLS = ['#a8743c', '#c79a6a', '#8a6fd6', '#5a8ac8', '#c86a6a'];
const ROOFS = ['#9a2430', '#2f5d50', '#3a4e7a', '#6a4a2a'];

export function createSanta(canvas, { onScore, onGameOver }) {
  const ctx = canvas.getContext('2d');
  const stars = Array.from({ length: 50 }, () => ({ x: rand(0, W), y: rand(0, 200), ph: rand(0, 6), s: Math.random() < 0.15 ? 2 : 1 }));
  const snow = Array.from({ length: 40 }, () => ({ x: rand(0, W), y: rand(0, H), v: rand(10, 24) }));
  let s, raf, last;

  function reset() {
    s = {
      time: 0, score: 0, fails: 0, perfects: 0, combo: 0, maxCombo: 0,
      power: 0, dir: 1, holding: false, firing: false, shotT: 0, aim: { x: 124, y: GROUND - 20 }, // aim: 손가락이 누르고 있는 곳
      scroll: 0, houses: [], gifts: [], debris: [], fx: [], winds: [],
      fever: 0, banner: null, shake: 0, endDelay: 0, ending: null, over: false,
      count: { perfect: 0, good: 0, weak: 0, strong: 0, gun: 0, skip: 0 },
    };
    // 처음 집 몇 채
    let x = 120;
    for (let i = 0; i < 3; i++) { addHouse(x); x += rand(70, 95); }
  }
  const level = () => clamp(s.time / 60, 0, 1); // 60초 동안 점점 어려워짐 (집 속도 · 포물선 속도 · 판정 폭)
  const baseSpeed = () => lerp(36, 108, level()); // 60초 동안 3배까지 빨라짐
  // 미니건 피버: 처음 1.5초는 예열 (총열이 돌기 시작, 집은 평소 속도) → 그다음 1초 동안 1배 → 7배로 점점 빨라짐
  const WARM_UP = 1.0, SPIN_UP = 0.3; // 1초 예열 뒤 곧바로 최고 속도로
  const feverAge = () => FEVER_TIME - s.fever;
  const spool = () => (s.fever > 0 ? clamp(feverAge() / WARM_UP, 0, 1) : 0);                 // 총열 회전 (0 → 1)
  const feverRamp = () => (s.fever > 0 ? clamp((feverAge() - WARM_UP) / SPIN_UP, 0, 1) : 0); // 속도 올리기 (0 → 1)
  // 피버 최고 속도는 평소의 7배 (단, 너무 빨라서 집이 안 보일 정도가 되지 않게 441 에서 멈춤)
  const feverTop = () => Math.max(baseSpeed() * 1.5, Math.min(baseSpeed() * 7, 441));
  const speed = () => (s.fever > 0 ? lerp(baseSpeed(), feverTop(), feverRamp() ** 2) : baseSpeed());

  function addHouse(x) {
    const t = pick(HOUSE_TYPES);
    const lv = level();
    s.houses.push({
      x, ...t, wall: pick(WALLS), roof: pick(ROOFS), kid: pick(KID_LOOKS),
      chim: Math.round(t.w * rand(0.6, 0.75)),
      band: { c: rand(0.32, 0.8), perf: lerp(0.05, 0.032, lv), good: lerp(0.14, 0.085, lv) },
      st: 'wait', t: 0, pending: false,
    });
  }
  const cx = (h) => h.x + h.w / 2;
  const roofTop = (h) => GROUND - h.wallH - h.roofH;
  const chimTop = (h) => GROUND - h.wallH - Math.round(h.roofH * 0.55) - 7;
  // 화면 안에서 선물을 기다리는 집들
  const waiting = () => s.houses.filter((h) => h.st === 'wait' && !h.pending && h.x < W - 4 && h.x + h.w > 4);
  // 손가락이 가리키는 쪽에 있는 집 (선물 자루 → 손가락 방향 선에 굴뚝이 가장 가까운 집, 너무 멀면 없음)
  function target() {
    const a = s.aim;
    let ux = a.x - SACK.x, uy = a.y - SACK.y;
    const l = Math.hypot(ux, uy) || 1; ux /= l; uy /= l;
    let best = null, bd = Infinity;
    for (const h of waiting()) {
      const t = { x: h.x + h.chim + 3, y: chimTop(h) };
      const vx = t.x - SACK.x, vy = t.y - SACK.y;
      if (vx * ux + vy * uy <= 10) continue;            // 손가락 반대쪽
      const perp = Math.abs(vx * uy - vy * ux);         // 선에서 떨어진 거리
      if (perp < 28 && perp < bd) { bd = perp; best = h; }
    }
    return best;
  }

  // ---------- 효과 ----------
  const text = (x, y, str, col, big = false) => s.fx.push({ type: 'text', x, y, str, col, big, t: 0.9 });
  function sparkle(x, y, n, cols) {
    for (let i = 0; i < n; i++) { const a = rand(0, Math.PI * 2), v = rand(25, 70); s.fx.push({ type: 'bit', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, t: rand(0.4, 0.7), col: pick(cols) }); }
  }

  // ---------- 조작 ----------
  function pointAt(e) {
    const r = canvas.getBoundingClientRect();
    return { x: clamp(((e.clientX - r.left) / r.width) * W, 0, W), y: clamp(((e.clientY - r.top) / r.height) * H, 0, H) };
  }
  function onDown(e) {
    e.preventDefault?.();
    unlockSound();
    if (s.over) return;
    if (s.ending) { if (s.ending.t > 1.2) finish(); return; }
    if (e.clientX !== undefined) s.aim = pointAt(e);    // 누른 쪽으로 조준
    if (s.fever > 0) { s.firing = true; return; } // 누르고 있는 동안 계속 발사
    if (s.endDelay > 0) return;
    s.holding = true; s.power = 0; s.dir = 1;
  }
  // 누른 채로 손가락을 움직이면 조준 방향도 따라감
  function onMove(e) { if (s.holding || s.firing) s.aim = pointAt(e); }
  function onUp() {
    s.firing = false;
    if (s.holding) { s.holding = false; release(); }
  }
  function onKey(e) {
    if (e.key !== ' ' && e.key !== 'Enter') return;
    e.preventDefault();
    if (e.type === 'keydown' && !e.repeat) onDown(e); else if (e.type === 'keyup') onUp();
  }

  // 손을 뗌: 지금 세기로 선물 던지기
  function release() {
    const h = target();
    const col = pick(GIFT_COLS);
    sfx.dart();
    if (!h) {
      // 가리킨 쪽에 집이 없음: 포물선 끝으로 날아가 눈밭에 떨어짐 (감점 없음)
      const e = aimEnd(null);
      s.gifts.push({ kind: 'drop', x0: SACK.x, y0: SACK.y, x1: clamp(e.x, 4, W - 4), y1: GROUND + 6, t: 0, dur: 0.6, col });
      return;
    }
    h.pending = true;
    const kind = judge(h);
    const dur = kind === 'strong' ? 0.32 : kind === 'weak' ? 0.42 : 0.62;
    const tx = h.x + h.chim + 3 - speed() * dur; // 날아가는 동안 집이 움직인 만큼 앞으로
    const g = { kind, h, x0: SACK.x, y0: SACK.y, x1: tx, y1: kind === 'strong' ? roofTop(h) + 4 : chimTop(h), t: 0, dur, col, rot: 0 };
    if (kind === 'weak') { const e = aimEnd(h); g.x1 = e.x; g.y1 = e.y; } // 포물선이 짧았던 곳에서 바람에 휩쓸림
    s.gifts.push(g);
  }

  // ---------- 포물선 조준 ----------
  // 누르는 동안 산타(선물 자루)에서 집 굴뚝 쪽으로 점선 포물선이 길어졌다 짧아졌다 함.
  // 포물선 끝이 굴뚝에 딱 닿을 때(reach = 1) 손을 떼면 퍼펙트, 짧으면 바람에 날아가고 길면 집이 펑
  const REACH_MIN = 0.25, REACH_MAX = 1.6;
  const reach = () => lerp(REACH_MIN, REACH_MAX, s.power);
  // 가리킨 집이 있으면 그 굴뚝 쪽으로(살짝 자석처럼), 없으면 손가락 쪽으로
  const aimAt = (h) => (h ? { x: h.x + h.chim + 3, y: chimTop(h) } : s.aim);
  function aimEnd(h) {
    const t = aimAt(h), f = reach();
    return { x: SACK.x + (t.x - SACK.x) * f, y: SACK.y + (t.y - SACK.y) * f };
  }
  function judge(h) {
    const d = reach() - 1, span = REACH_MAX - REACH_MIN;
    if (Math.abs(d) <= h.band.perf * span) return 'perfect';
    if (Math.abs(d) <= h.band.good * span) return 'good';
    return d < 0 ? 'weak' : 'strong';
  }

  function arrive(g) {
    const h = g.h;
    if (g.kind === 'drop') { sparkle(g.x1, g.y1 - 2, 6, [C.W]); return; }
    if (g.kind === 'gun') {
      // 쏠 때 누른 곳에 집이 있었으면 배달 성공, 없었으면 눈밭이나 허공에서 퍽
      if (!h) { sparkle(g.x1, Math.min(g.y1, GROUND - 2), 5, [C.W]); return; }
      h.st = 'happy'; h.t = 0; s.count.gun++;
      s.score += 30; onScore(s.score);
      text(cx(h), roofTop(h) - 8, '+30', C.Y);
      sparkle(h.x + h.chim + 3, chimTop(h), 6, [C.Y, C.W, '#ff77a8']);
      return;
    }
    if (g.kind === 'perfect' || g.kind === 'good') {
      const perfect = g.kind === 'perfect';
      h.st = 'happy'; h.t = 0;
      s.combo++; s.maxCombo = Math.max(s.maxCombo, s.combo);
      const gain = (perfect ? 100 : 50) + Math.min(s.combo - 1, 5) * 10;
      s.score += gain; onScore(s.score);
      s.count[g.kind]++;
      text(cx(h), roofTop(h) - 10, perfect ? `퍼펙트! +${gain}` : `+${gain}`, perfect ? C.Y : C.W, perfect);
      sparkle(h.x + h.chim + 3, chimTop(h), perfect ? 14 : 8, perfect ? [C.Y, C.W, '#ff77a8', '#a7f070'] : [C.Y, C.W]);
      if (perfect) {
        s.perfects++;
        sfx.perfect();
        buzz(25);
        if (s.perfects >= PERFECTS_NEED) startFever();
      } else { sfx.carrot(); buzz(12); }
      return;
    }
    if (g.kind === 'weak') {
      // 성층권 바람에 휩쓸려 날아감
      g.blown = { vx: -rand(150, 200), vy: -rand(30, 70), vr: rand(-10, -6), t: 0, x: g.x1, y: g.y1 };
      h.st = 'sad'; h.t = 0;
      s.count.weak++;
      text(g.x1, g.y1 - 10, '휘이잉~', '#9fd0ff', true);
      for (let i = 0; i < 6; i++) s.winds.push({ x: g.x1 + rand(-20, 40), y: g.y1 + rand(-12, 12), t: 0.6, len: rand(14, 26) });
      sfx.whoosh();
      fail();
      return;
    }
    if (g.kind === 'strong') {
      // 너무 세서 집이 펑!
      h.st = 'boom'; h.t = 0;
      s.count.strong++;
      s.shake = 0.45;
      const x0 = h.x, top = roofTop(h);
      const parts = [[h.roof, 12, 6], [h.roof, 10, 5], [h.wall, 9, 8], [h.wall, 8, 7], [h.wall, 7, 6], ['#8a5a3c', 4, 7], [C.Y, 4, 4], [h.roof, 8, 4]];
      for (const [col, w, hh] of parts) s.debris.push({ x: x0 + rand(0, h.w), y: top + rand(0, h.wallH), vx: rand(-90, 90), vy: rand(-200, -120), rot: 0, vr: rand(-12, 12), w, h: hh, col, t: 0 });
      s.fx.push({ type: 'boom', x: cx(h), y: GROUND - h.wallH / 2, t: 0.5 });
      text(cx(h), top - 12, '쾅!', '#ff6b4a', true);
      sfx.explode();
      buzz([60, 30, 120]);
      fail();
    }
  }

  function fail() {
    s.combo = 0;
    s.fails++;
    if (s.fails >= FAILS_MAX && !s.endDelay) { s.endDelay = 1.1; s.holding = false; }
  }

  // ---------- 미니건 피버 ----------
  function startFever() {
    s.perfects = 0;
    s.fever = FEVER_TIME;
    // 던지려고 누르고 있던 중에 피버가 되면, 손을 다시 떼고 누를 필요 없이 그대로 미니건 발사
    if (s.holding) { s.holding = false; s.firing = true; }
    s.banner = { str: '미니건 타임!', t: 1.6 };
    // 피버가 시작되자마자 7배 속도로 화면 밖으로 빠질 왼쪽 집들은 손쓸 틈이 없으니 실패로 치지 않음
    for (const h of s.houses) if (h.st === 'wait' && !h.pending && cx(h) < 60) h.noFail = true;
    sfx.powerUp();
    sfx.spinUp();
    bgm.play('santafever');
    buzz([60, 40, 60, 40, 120]);
  }
  function endFever() {
    s.fever = 0; s.firing = false; s.burst = 0;
    bgm.play('santa');
  }
  // 미니건: 늘 같은 방향(아래 오른쪽 한 곳)으로만 쏨. 그 자리를 지나가는 집에 맞으면 배달 성공
  // 미니건: 손가락이 누르고 있는 곳을 겨눠 그쪽으로 곧게 쏨
  const GUN_PIVOT = { x: 34, y: 63 };              // 산타가 총을 쥔 곳
  const gunAngle = () => Math.atan2(s.aim.y - GUN_PIVOT.y, s.aim.x - GUN_PIVOT.x);
  const muzzle = () => { const a = gunAngle(); return { x: GUN_PIVOT.x + Math.cos(a) * 26, y: GUN_PIVOT.y + Math.sin(a) * 26 }; };
  function fireGun() {
    const col = pick(GIFT_COLS);
    const m = muzzle();
    const dist = Math.hypot(s.aim.x - m.x, s.aim.y - m.y);
    const dur = Math.max(0.05, dist / 1400);
    // 쏘는 순간 누른 곳에 있는 집이 맞음 (7배 속도라 날아가는 동안 집이 지나가 버리지 않게).
    // 선물은 언제나 조준선을 따라 손가락이 누른 곳으로 곧게 날아감
    const h = s.houses.find((hh) => hh.st === 'wait' && !hh.pending && hh.x - 4 <= s.aim.x && s.aim.x <= hh.x + hh.w + 4 && s.aim.y >= roofTop(hh) - 12);
    if (h) h.pending = true;
    s.gifts.push({ kind: 'gun', h, x0: m.x, y0: m.y, x1: s.aim.x, y1: s.aim.y, t: 0, dur, col });
    s.fx.push({ type: 'flash', t: 0.04 });
    // 탄피가 툭툭 튀어나옴
    s.fx.push({ type: 'bit', x: GUN_PIVOT.x + 2, y: GUN_PIVOT.y - 2, vx: rand(-60, -20), vy: rand(-90, -50), t: 0.6, col: C.Y });
    s.recoil = 0.05; // 쏠 때마다 화면이 살짝 덜컥
    sfx.gun();
  }

  // ---------- 진행 ----------
  function update(dt) {
    s.time += dt;
    if (s.shake > 0) s.shake -= dt;
    if (s.recoil > 0) s.recoil -= dt;
    if (s.banner && (s.banner.t -= dt) <= 0) s.banner = null;
    s.gunSnd -= dt;

    if (s.ending) { s.ending.t += dt; if (s.ending.t > 6) finish(); return; }
    if (s.endDelay > 0) { s.endDelay -= dt; if (s.endDelay <= 0) startEnding(); }

    // 파워 게이지: 누르고 있는 동안 위아래로 오르내림 (점점 빨라짐)
    if (s.holding) {
      const sp = lerp(0.95, 2.85, level()); // 60초 동안 3배까지 빨라짐
      s.power += s.dir * sp * dt;
      if (s.power >= 1) { s.power = 1; s.dir = -1; }
      if (s.power <= 0) { s.power = 0; s.dir = 1; }
    }

    // 미니건
    if (s.fever > 0) {
      s.fever -= dt;
      s.shotT -= dt;
      // 예열 중에는 총열이 덜 돌아서 띄엄띄엄, 다 돌면 촘촘히 연발
      if (s.firing && s.shotT <= 0) { s.shotT = lerp(0.16, 0.035, spool() ** 1.5); fireGun(); }
      if (s.fever <= 0) endFever();
    }

    // 마을이 왼쪽으로 지나감
    const v = speed();
    s.scroll += v * dt;
    for (const h of s.houses) {
      h.x -= v * dt; h.t += dt;
      // 못 던지고 지나감: 아이가 시무룩, 실패 1번 (미니건 피버 때도 똑같이)
      if (h.st === 'wait' && !h.pending && cx(h) < 16) { // 화면 왼쪽 끝으로 빠져나가는 중
        h.st = 'sad'; h.t = 0;
        if (h.noFail) continue;
        s.count.skip++;
        h.say = pick(GIVE_UP);
        fail();
      }
    }
    s.houses = s.houses.filter((h) => h.x + h.w > -40);
    const lastX = s.houses.length ? Math.max(...s.houses.map((h) => h.x + h.w)) : 0;
    if (lastX < W + 10) addHouse(lastX + (s.fever > 0 ? rand(22, 36) : rand(38, 62)));

    // 선물
    for (const g of s.gifts) {
      if (g.blown) {
        const b = g.blown;
        b.t += dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vy -= 10 * dt; g.rot += b.vr * dt;
        if (b.x < -20 || b.t > 2) g.done = true;
        continue;
      }
      g.t += dt;
      g.rot += dt * (g.kind === 'strong' ? 18 : 8);
      if (g.t >= g.dur) { g.t = g.dur; if (!g.arrived) { g.arrived = true; arrive(g); } if (!g.blown) g.done = true; }
    }
    s.gifts = s.gifts.filter((g) => !g.done);

    for (const d of s.debris) { d.t += dt; d.x += d.vx * dt - v * dt; d.y += d.vy * dt; d.vy += 420 * dt; d.rot += d.vr * dt; }
    s.debris = s.debris.filter((d) => d.y < H + 20 && d.t < 2.5);
    for (const w of s.winds) { w.t -= dt; w.x -= 220 * dt; }
    s.winds = s.winds.filter((w) => w.t > 0);
    for (const f of s.fx) {
      f.t -= dt;
      if (f.type === 'bit') { f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 160 * dt; }
      else if (f.type === 'text') f.y -= 18 * dt;
    }
    s.fx = s.fx.filter((f) => f.t > 0);
  }

  // ---------- 엔딩: 산타 자격 박탈 → 백수 ----------
  function startEnding() {
    s.ending = { t: 0 };
    s.holding = false; s.firing = false; s.fever = 0;
    bgm.fadeOut(1.5);
  }

  // ---------- 그리기 ----------
  function drawSky() {
    ctx.fillStyle = '#0b1026'; ctx.fillRect(0, 0, W, 90);
    ctx.fillStyle = '#121a3a'; ctx.fillRect(0, 90, W, 70);
    ctx.fillStyle = '#1a2650'; ctx.fillRect(0, 160, W, 80);
    ctx.fillStyle = '#22305e'; ctx.fillRect(0, 240, W, 60);
    for (const st of stars) {
      if (Math.floor(s.time * 2 + st.ph) % 5 === 0) continue;
      ctx.fillStyle = st.s > 1 ? '#fff6c4' : '#c7d4ff';
      ctx.fillRect(Math.round(st.x), Math.round(st.y), st.s, st.s);
    }
    // 큰 보름달
    disc(ctx, 140, 34, 15, '#3a3d55'); disc(ctx, 140, 34, 14, '#fff6c4');
    disc(ctx, 135, 30, 3, '#f0e2a8'); disc(ctx, 146, 39, 2, '#f0e2a8'); disc(ctx, 144, 27, 1, '#f0e2a8');
    // 멀리 산 (천천히 지나감)
    for (let x = 0; x < W; x++) {
      const wx = x + s.scroll * 0.15;
      const top = 238 - 18 - Math.sin(wx * 0.04) * 12 - Math.sin(wx * 0.11) * 4;
      ctx.fillStyle = '#2e3d72'; ctx.fillRect(x, Math.round(top), 1, GROUND - Math.round(top));
      ctx.fillStyle = '#c7d4ff'; ctx.fillRect(x, Math.round(top), 1, 2);
    }
    // 소나무 줄 (조금 더 빨리)
    for (let i = -1; i < 12; i++) {
      const tx = Math.round(i * 18 - ((s.scroll * 0.4) % 18)), base = GROUND - 2;
      for (let y = 0; y < 18; y++) { const w = Math.round((y / 18) * 5); ctx.fillStyle = '#1d3a3a'; ctx.fillRect(tx - w, base - 18 + y, w * 2 + 1, 1); }
      ctx.fillStyle = '#c7d4ff'; ctx.fillRect(tx - 1, base - 16, 3, 1); ctx.fillRect(tx - 3, base - 9, 3, 1);
    }
  }

  // 성층권 바람 띠 (늘 흐르는 줄무늬)
  function drawWindBand() {
    for (let i = 0; i < 14; i++) {
      const y = WIND_TOP + 4 + ((i * 37) % (WIND_BOT - WIND_TOP - 8));
      const x = W - ((s.time * (90 + (i % 4) * 25) + i * 53) % (W + 60));
      ctx.fillStyle = 'rgba(159, 208, 255, 0.35)';
      ctx.fillRect(Math.round(x), y, 12 + (i % 3) * 6, 1);
    }
    for (const w of s.winds) { ctx.fillStyle = '#c7e6ff'; ctx.fillRect(Math.round(w.x), Math.round(w.y), Math.round(w.len), 1); }
  }

  function drawHouse(h) {
    const x = Math.round(h.x), wallTop = GROUND - h.wallH;
    if (h.st === 'boom') {
      // 날아간 집: 그을린 바닥 + 연기 + 얼굴 까매진 아이
      ctx.fillStyle = C.K; ctx.fillRect(x - 1, GROUND - 6, h.w + 2, 7);
      ctx.fillStyle = '#3a3030'; ctx.fillRect(x, GROUND - 5, h.w, 5);
      ctx.fillStyle = '#5a4a40'; for (let i = 0; i < h.w; i += 5) ctx.fillRect(x + i, GROUND - 7 - ((i * 7) % 3), 3, 3);
      for (let i = 0; i < 3; i++) {
        const k = (h.t * 0.6 + i / 3) % 1;
        disc(ctx, x + h.w / 2 + Math.sin(k * 6 + i) * 4, GROUND - 10 - k * 40, Math.round(3 + k * 5), `rgba(90,90,100,${0.6 * (1 - k)})`);
      }
      const kx = x + h.w / 2 - 8;
      drawRows(ctx, KID, kx, GROUND - 24 - 4, 2, { ...h.kid, F: '#5a4a48', h: '#3a3030', c: '#4a4040' });
      ctx.fillStyle = C.W; ctx.fillRect(kx + 4, GROUND - 28 + 8, 2, 2); ctx.fillRect(kx + 10, GROUND - 28 + 8, 2, 2);
      if (h.t < 1.4) { ctx.font = '9px Galmuri9, monospace'; ctx.textAlign = 'center'; ctx.fillStyle = C.K; ctx.fillText('으앙', x + h.w / 2 + 1, GROUND - 31); ctx.fillStyle = C.W; ctx.fillText('으앙', x + h.w / 2, GROUND - 32); }
      return;
    }
    // 벽
    ctx.fillStyle = C.K; ctx.fillRect(x - 1, wallTop - 1, h.w + 2, h.wallH + 1);
    ctx.fillStyle = h.wall; ctx.fillRect(x, wallTop, h.w, h.wallH);
    ctx.fillStyle = 'rgba(0,0,0,0.18)'; for (let yy = wallTop + 4; yy < GROUND; yy += 5) ctx.fillRect(x, yy, h.w, 1);
    // 지붕 (세모) + 지붕 눈
    const rt = roofTop(h);
    for (let i = 0; i <= h.roofH; i++) {
      const w = Math.round(((i + 1) / (h.roofH + 1)) * (h.w / 2 + 4));
      ctx.fillStyle = C.K; ctx.fillRect(x + h.w / 2 - w - 1, rt + i, w * 2 + 2, 1);
      ctx.fillStyle = i < 3 ? C.W : h.roof; ctx.fillRect(x + h.w / 2 - w, rt + i, w * 2, 1);
    }
    // 굴뚝
    const chx = x + h.chim, cht = chimTop(h);
    ctx.fillStyle = C.K; ctx.fillRect(chx - 1, cht - 1, 8, wallTop - cht);
    ctx.fillStyle = '#8a4a3a'; ctx.fillRect(chx, cht, 6, wallTop - cht - 1);
    ctx.fillStyle = C.W; ctx.fillRect(chx - 1, cht - 2, 8, 2);
    if (h.st === 'happy') { // 선물 받은 집 굴뚝 반짝
      ctx.fillStyle = Math.floor(s.time * 8) % 2 ? C.Y : C.W; ctx.fillRect(chx + 2, cht - 5, 2, 2);
    }
    // 창문 (불 켜짐) · 문
    const win = (wx, wy) => { ctx.fillStyle = C.K; ctx.fillRect(wx - 1, wy - 1, 10, 10); ctx.fillStyle = h.st === 'happy' ? '#fff0a0' : '#ffcd75'; ctx.fillRect(wx, wy, 8, 8); ctx.fillStyle = '#c48a3a'; ctx.fillRect(wx + 3, wy, 2, 8); ctx.fillRect(wx, wy + 3, 8, 2); };
    win(x + 4, wallTop + 5);
    if (h.wallH > 30) win(x + h.w - 12, wallTop + 5);
    if (h.wallH > 30) win(x + 4, wallTop + 19);
    const dx = x + h.w - 12, dh = 13;
    ctx.fillStyle = C.K; ctx.fillRect(dx - 1, GROUND - dh - 1, 9, dh + 1); ctx.fillStyle = '#6a3a2a'; ctx.fillRect(dx, GROUND - dh, 7, dh); ctx.fillStyle = C.Y; ctx.fillRect(dx + 5, GROUND - 7, 1, 1);
    // 문 앞 아이: 선물 받으면 폴짝폴짝 만세, 못 받으면 시무룩
    if (h.st === 'happy' || h.st === 'sad') {
      const kx = dx - 11, ky = GROUND - 24;
      if (h.st === 'happy') {
        // 두 팔로 선물 상자를 머리 위로 번쩍 들고 폴짝폴짝 (공중에선 다리를 오므림)
        const ph = Math.abs(Math.sin(h.t * 8));
        const hop = Math.round(ph * 7), air = hop > 2;
        const hx = kx - 4, hy = GROUND - KID_HAPPY[0].length * 2 - hop;
        if (!air) { ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(hx + 4, GROUND - 1, 16, 2); }
        drawRows(ctx, KID_HAPPY[air ? 1 : 0], hx, hy, 2, { ...h.kid, g: '#2f9e4a', G: '#4fc06a', y: '#d83838' });
      } else {
        drawRows(ctx, KID, kx, ky, 2, h.kid);
        ctx.fillStyle = '#7fc8ff'; ctx.fillRect(kx + 4, ky + 12, 1, 3 + (Math.floor(h.t * 4) % 2)); ctx.fillRect(kx + 11, ky + 12, 1, 3 + (Math.floor(h.t * 4 + 1) % 2));
      }
      // 그냥 지나친 집: 아이가 해탈한 한마디 (말풍선, 화면 밖으로 안 나가게)
      if (h.say && h.st === 'sad') {
        ctx.font = '9px Galmuri9, monospace'; ctx.textAlign = 'center';
        const tw = Math.ceil(ctx.measureText(h.say).width) + 8;
        const bx = clamp(Math.round(kx + 8 - tw / 2), 2, W - tw - 2), by = Math.min(ky - 20, roofTop(h) - 16);
        ctx.fillStyle = C.K; ctx.fillRect(bx - 1, by - 1, tw + 2, 15);
        ctx.fillStyle = C.W; ctx.fillRect(bx, by, tw, 13);
        ctx.fillStyle = C.K; ctx.fillRect(clamp(kx + 6, bx + 3, bx + tw - 6), by + 13, 3, 3);
        ctx.fillStyle = C.W; ctx.fillRect(clamp(kx + 7, bx + 4, bx + tw - 5), by + 13, 1, 2);
        ctx.fillStyle = '#3a4e7a'; ctx.fillText(h.say, bx + tw / 2, by + 10);
      }
    }
  }

  function drawSleigh() {
    const bob = Math.round(Math.sin(s.time * 3) * 2);
    const cool = s.fever > 0;
    const frame = Math.floor(s.time * 8) % 2;
    // 루돌프 두 마리 (앞이 빨간 코)
    for (const [dx, nose] of [[54, '#8a5a3c'], [86, '#ff3a3a']]) {
      const by = 52 + bob + (frame && dx === 54 ? 1 : 0);
      drawRows(ctx, DEER[(frame + (dx === 54 ? 1 : 0)) % 2], dx, by, 1, { n: nose });
      if (cool) { ctx.fillStyle = C.K; ctx.fillRect(dx + 14, by + 5, 6, 2); ctx.fillStyle = '#6a7ab0'; ctx.fillRect(dx + 17, by + 5, 1, 1); }
      if (nose === '#ff3a3a' && Math.floor(s.time * 4) % 2) { ctx.fillStyle = 'rgba(255,80,80,0.35)'; ctx.fillRect(dx + 20, by + 5, 4, 4); }
    }
    // 고삐
    ctx.fillStyle = '#ffcd75';
    for (let i = 0; i < 34; i++) ctx.fillRect(44 + i, 70 + bob - Math.round(i * 0.18), 1, 1);
    // 썰매: 빨간 몸통 + 금색 테두리 + 금색 썰매날
    const sx = 6, sy = 62 + bob;
    ctx.fillStyle = C.K; ctx.fillRect(sx, sy + 2, 38, 16);
    ctx.fillStyle = C.R; ctx.fillRect(sx + 1, sy + 3, 36, 14);
    ctx.fillStyle = C.r; ctx.fillRect(sx + 1, sy + 13, 36, 4);
    ctx.fillStyle = C.Y; ctx.fillRect(sx + 1, sy + 3, 36, 2); ctx.fillRect(sx + 6, sy + 8, 2, 2); ctx.fillRect(sx + 14, sy + 8, 2, 2);
    ctx.fillStyle = C.K; ctx.fillRect(sx - 2, sy + 20, 46, 3);
    ctx.fillStyle = C.Y; ctx.fillRect(sx - 1, sy + 21, 44, 1); ctx.fillRect(sx + 42, sy + 16, 2, 5); ctx.fillRect(sx + 41, sy + 15, 1, 1);
    ctx.fillStyle = C.K; ctx.fillRect(sx + 6, sy + 17, 2, 4); ctx.fillRect(sx + 30, sy + 17, 2, 4);
    // 선물 자루 (뒤)
    disc(ctx, sx + 7, sy - 2, 8, C.K); disc(ctx, sx + 7, sy - 2, 7, '#8a5a3c'); disc(ctx, sx + 5, sy - 4, 2, '#a8743c');
    drawGift(ctx, sx + 4, sy - 9, 5, '#41a6f6', C.W); drawGift(ctx, sx + 10, sy - 8, 5, '#38b764', C.Y);
    // 산타
    const px = sx + 16, py = sy - 12;
    drawRows(ctx, SANTA, px, py, 1);
    if (cool) { // 선글라스
      ctx.fillStyle = C.K; ctx.fillRect(px + 4, py + 5, 9, 2); ctx.fillRect(px + 3, py + 5, 1, 1);
      ctx.fillStyle = '#6a7ab0'; ctx.fillRect(px + 10, py + 5, 1, 1);
    }
    if (cool) {
      // 발칸 미니건: 총열 여러 개가 빙글빙글 (아래 오른쪽을 겨눔)
      ctx.save();
      ctx.translate(px + 12, py + 13);
      ctx.rotate(gunAngle()); // 손가락이 누른 곳을 겨눔
      ctx.fillStyle = C.K; ctx.fillRect(-4, -4, 26, 9);
      ctx.fillStyle = '#4a4e60'; ctx.fillRect(-3, -3, 10, 7);
      const spin = Math.floor(s.time * lerp(3, 40, spool())) % 2; // 예열하며 총열이 점점 빨리 돎
      for (let i = 0; i < 3; i++) { ctx.fillStyle = (i + spin) % 2 ? '#c7ccd6' : '#8a90a0'; ctx.fillRect(7, -3 + i * 2 + (i > 0 ? 1 : 0), 14, 2); }
      ctx.fillStyle = '#ffcd75'; ctx.fillRect(-1, 3, 4, 3);
      if (s.firing && s.fx.some((f) => f.type === 'flash')) { ctx.fillStyle = '#fff0a0'; ctx.fillRect(21, -4, 5, 9); ctx.fillStyle = '#ff9a3a'; ctx.fillRect(25, -2, 3, 5); }
      ctx.restore();
    } else {
      // 고삐 잡은 팔
      ctx.fillStyle = C.K; ctx.fillRect(px + 9, py + 10, 7, 4); ctx.fillStyle = C.R; ctx.fillRect(px + 10, py + 11, 4, 2);
      ctx.fillStyle = '#2f5d50'; ctx.fillRect(px + 14, py + 10, 3, 3);
    }
  }

  function drawGifts() {
    for (const g of s.gifts) {
      if (g.blown) { drawGift(ctx, g.blown.x, g.blown.y, 7, g.col[0], g.col[1], g.rot); continue; }
      const t = g.t / g.dur;
      let x, y;
      if (g.kind === 'gun') { x = lerp(g.x0, g.x1, t); y = lerp(g.y0, g.y1, t); } // 총알처럼 곧게
      else if (g.kind === 'strong') { x = lerp(g.x0, g.x1, t); y = lerp(g.y0, g.y1, t * t * 0.6 + t * 0.4); }
      else { x = lerp(g.x0, g.x1, t); y = lerp(g.y0, g.y1, t) - Math.sin(t * Math.PI) * (g.kind === 'weak' ? 14 : 26); }
      if (g.kind === 'strong') { // 불꽃 꼬리
        for (let i = 1; i < 5; i++) { const k = Math.max(0, t - i * 0.05); ctx.fillStyle = i < 3 ? '#ffcd75' : '#ef7d57'; ctx.fillRect(Math.round(lerp(g.x0, g.x1, k)), Math.round(lerp(g.y0, g.y1, k * k * 0.6 + k * 0.4)), 3, 3); }
      }
      drawGift(ctx, x, y, g.kind === 'gun' ? 5 : 7, g.col[0], g.col[1], g.rot);
    }
  }

  // 조준: 던질 집 굴뚝 위 깜빡 화살표 + 누르는 동안 점선 포물선 (끝 색: 노랑 퍼펙트 · 초록 성공 · 하늘색 짧음 · 빨강 셈)
  function drawAim() {
    if (s.fever > 0 || s.ending) return;
    if (!s.holding) {
      // 선물을 기다리는 집마다 굴뚝 위 노란 화살표 깜빡
      if (Math.floor(s.time * 4) % 2) for (const hh of waiting()) {
        const a = aimAt(hh);
        ctx.fillStyle = C.K; ctx.fillRect(a.x - 4, a.y - 16, 9, 4); ctx.fillRect(a.x - 2, a.y - 12, 5, 3);
        ctx.fillStyle = C.Y; ctx.fillRect(a.x - 3, a.y - 15, 7, 2); ctx.fillRect(a.x - 1, a.y - 13, 3, 2); ctx.fillRect(a.x, a.y - 11, 1, 1);
      }
      return;
    }
    const h = target();
    if (h) { // 가리킨 집 굴뚝 과녁 모서리
      const a = aimAt(h);
      ctx.fillStyle = C.Y;
      for (const [dx, dy] of [[-5, -5], [4, -5], [-5, 4], [4, 4]]) ctx.fillRect(a.x + dx, a.y + dy, 2, 2);
    }
    const e = aimEnd(h);
    let col = C.W;
    if (h) { const k = judge(h); col = k === 'perfect' ? C.Y : k === 'good' ? '#a7f070' : k === 'weak' ? '#9fd0ff' : '#ff6b4a'; }
    // 포물선: 출발점과 끝점 사이 위로 볼록한 2차 곡선
    const S = SACK, len = Math.hypot(e.x - S.x, e.y - S.y);
    const cp = { x: (S.x + e.x) / 2, y: Math.min(S.y, e.y) - 18 - len * 0.12 };
    const at = (t) => ({ x: (1 - t) ** 2 * S.x + 2 * (1 - t) * t * cp.x + t * t * e.x, y: (1 - t) ** 2 * S.y + 2 * (1 - t) * t * cp.y + t * t * e.y });
    const n = Math.max(6, Math.round(len / 7));
    const march = (s.time * 3) % 1; // 점선이 앞으로 흘러가듯
    for (let i = 0; i < n; i++) {
      const p = at((i + march) / n);
      ctx.fillStyle = C.K; ctx.fillRect(Math.round(p.x) - 1, Math.round(p.y) - 1, 4, 4);
      ctx.fillStyle = i > n - 3 ? col : C.W; ctx.fillRect(Math.round(p.x), Math.round(p.y), 2, 2);
    }
    // 끝점 표시 (선물이 떨어질 곳)
    ctx.fillStyle = C.K; ctx.fillRect(Math.round(e.x) - 4, Math.round(e.y) - 4, 9, 9);
    ctx.fillStyle = col; ctx.fillRect(Math.round(e.x) - 3, Math.round(e.y) - 3, 7, 7);
    ctx.fillStyle = C.K; ctx.fillRect(Math.round(e.x) - 1, Math.round(e.y) - 1, 3, 3);
  }

  function drawHud() {
    // 날아간 횟수 (선물·집 10칸)
    for (let i = 0; i < FAILS_MAX; i++) {
      const x = 4 + i * 9, y = 4, used = i < s.fails;
      ctx.fillStyle = C.K; ctx.fillRect(x, y, 8, 8);
      ctx.fillStyle = used ? '#4a3a3a' : '#e04848'; ctx.fillRect(x + 1, y + 1, 6, 6);
      ctx.fillStyle = used ? '#6e6060' : C.Y; ctx.fillRect(x + 3, y + 1, 2, 6); ctx.fillRect(x + 1, y + 3, 6, 2);
      if (used) { ctx.fillStyle = '#ff6b4a'; for (let k = 0; k < 6; k++) { ctx.fillRect(x + 1 + k, y + 1 + k, 1, 1); ctx.fillRect(x + 6 - k, y + 1 + k, 1, 1); } }
    }
    // 퍼펙트 별 5칸
    for (let i = 0; i < PERFECTS_NEED; i++) {
      const x = W - 10 - (PERFECTS_NEED - 1 - i) * 10, y = 8, on = s.fever > 0 || i < s.perfects;
      const col = on ? C.Y : '#3a3d55';
      ctx.fillStyle = C.K; ctx.fillRect(x - 4, y - 1, 9, 3); ctx.fillRect(x - 1, y - 4, 3, 9);
      ctx.fillStyle = col; ctx.fillRect(x - 3, y, 7, 1); ctx.fillRect(x, y - 3, 1, 7); ctx.fillRect(x - 1, y - 1, 3, 3);
    }
    if (s.fever > 0) {
      ctx.fillStyle = C.K; ctx.fillRect(W - 54, 16, 50, 5);
      ctx.fillStyle = C.Y; ctx.fillRect(W - 53, 17, Math.round(48 * (s.fever / FEVER_TIME)), 3);
    }
    ctx.font = '10px Galmuri9, monospace'; ctx.textAlign = 'left';
    if (s.combo >= 2 && s.fever <= 0) { ctx.fillStyle = C.K; ctx.fillText(`${s.combo}연속!`, 5, 25); ctx.fillStyle = C.Y; ctx.fillText(`${s.combo}연속!`, 4, 24); }
    ctx.textAlign = 'center';
    const hint = s.fever > 0 ? (s.firing ? '' : '집 쪽을 꾹 누르면 연발!') : !s.holding && waiting().length ? '집 쪽을 꾹 눌렀다 떼서 던지기' : '';
    if (hint && Math.floor(s.time * 2.5) % 2) { ctx.fillStyle = C.K; ctx.fillText(hint, W / 2 + 1, 105); ctx.fillStyle = s.fever > 0 ? C.Y : '#c7d4ff'; ctx.fillText(hint, W / 2, 104); }
  }

  function drawFx() {
    ctx.textAlign = 'center';
    for (const f of s.fx) {
      if (f.type === 'bit') { ctx.fillStyle = f.col; ctx.fillRect(Math.round(f.x), Math.round(f.y), 2, 2); }
      else if (f.type === 'boom') {
        const k = 1 - f.t / 0.5;
        disc(ctx, f.x, f.y, Math.round(6 + k * 22), k < 0.5 ? '#fff0a0' : '#ef7d57');
        disc(ctx, f.x, f.y, Math.round(3 + k * 14), k < 0.5 ? '#ffffff' : '#ffcd75');
      } else if (f.type === 'text') {
        ctx.font = (f.big ? '13px' : '11px') + ' Galmuri11, monospace';
        ctx.fillStyle = C.K; ctx.fillText(f.str, f.x + 1, f.y + 1);
        ctx.fillStyle = f.col; ctx.fillText(f.str, f.x, f.y);
      }
    }
    for (const d of s.debris) {
      ctx.save(); ctx.translate(Math.round(d.x), Math.round(d.y)); ctx.rotate(d.rot);
      ctx.fillStyle = C.K; ctx.fillRect(-d.w / 2 - 1, -d.h / 2 - 1, d.w + 2, d.h + 2);
      ctx.fillStyle = d.col; ctx.fillRect(-d.w / 2, -d.h / 2, d.w, d.h);
      ctx.restore();
    }
  }

  function drawBanner() {
    if (!s.banner) return;
    const y = 150;
    ctx.fillStyle = C.K; ctx.fillRect(0, y - 14, W, 24);
    ctx.fillStyle = Math.floor(s.time * 8) % 2 ? '#d03838' : '#9a2430'; ctx.fillRect(0, y - 12, W, 20);
    ctx.font = '16px Galmuri11, monospace'; ctx.textAlign = 'center';
    ctx.fillStyle = C.K; ctx.fillText(s.banner.str, W / 2 + 1, y + 4);
    ctx.fillStyle = C.Y; ctx.fillText(s.banner.str, W / 2, y + 3);
  }

  // 엔딩 장면: 공원 벤치에 츄리닝 입은 백수 산타 + 컵라면, 양옆 루돌프가 절레절레
  function drawEnding() {
    const t = s.ending.t;
    ctx.fillStyle = '#0b1026'; ctx.fillRect(0, 0, W, H);
    for (const st of stars) { ctx.fillStyle = '#4a5a8a'; ctx.fillRect(Math.round(st.x), Math.round(st.y), 1, 1); }
    // 땅 · 가로등 불빛
    ctx.fillStyle = '#1d2448'; ctx.fillRect(0, 230, W, 90);
    ctx.fillStyle = 'rgba(255, 220, 140, 0.12)';
    for (let y = 70; y < 260; y++) { const w = Math.round((y - 70) * 0.45); ctx.fillRect(140 - w, y, w * 2, 1); }
    ctx.fillStyle = C.K; ctx.fillRect(138, 60, 4, 200); ctx.fillStyle = '#3a3d55'; ctx.fillRect(139, 60, 2, 199);
    ctx.fillStyle = C.K; ctx.fillRect(132, 56, 16, 8); ctx.fillStyle = '#fff0a0'; ctx.fillRect(134, 60, 12, 3);
    // 벤치: 등받이 (산타 뒤)
    const SEAT = 206; // 앉는 판 윗면 높이
    ctx.fillStyle = C.K; ctx.fillRect(34, 182, 112, 7); ctx.fillRect(40, 188, 4, 18); ctx.fillRect(136, 188, 4, 18);
    ctx.fillStyle = '#8a5a3c'; ctx.fillRect(35, 183, 110, 5);
    ctx.fillStyle = '#6a4a2a'; ctx.fillRect(41, 188, 2, 18); ctx.fillRect(137, 188, 2, 18);
    // 백수 산타 윗몸 (세 배 크기, 초록 츄리닝, 고개 푹) — 엉덩이가 앉는 판에 닿게
    const sx = 62, bob = Math.floor(t * 1.5) % 2;
    drawRows(ctx, JOBLESS, sx, SEAT - 46 + bob, 3, TRACKSUIT);
    // 앉는 판 (윗면 + 앞 모서리) + 다리
    ctx.fillStyle = C.K; ctx.fillRect(30, SEAT - 1, 120, 10); ctx.fillRect(38, SEAT + 9, 5, 24); ctx.fillRect(137, SEAT + 9, 5, 24);
    ctx.fillStyle = '#a8743c'; ctx.fillRect(31, SEAT, 118, 3);
    ctx.fillStyle = '#8a5a3c'; ctx.fillRect(31, SEAT + 3, 118, 5);
    ctx.fillStyle = '#6a4a2a'; ctx.fillRect(39, SEAT + 9, 3, 23); ctx.fillRect(138, SEAT + 9, 3, 23);
    // 앉은 다리: 허벅지가 앞으로 나와 무릎이 판 앞에 걸치고, 정강이가 아래로 (무릎을 살짝 벌림)
    for (const [kx, out] of [[sx + 2, -1], [sx + 24, 1]]) {
      // 허벅지 · 무릎 (판 위에 얹힘)
      ctx.fillStyle = C.K; ctx.fillRect(kx - 1, SEAT - 6, 18, 14);
      ctx.fillStyle = TRACKSUIT.G; ctx.fillRect(kx, SEAT - 5, 16, 12);
      ctx.fillStyle = '#6fd090'; ctx.fillRect(kx + 2, SEAT - 5, 12, 2);          // 무릎 위 밝은 면
      // 무릎에 올린 손
      ctx.fillStyle = C.K; ctx.fillRect(kx + 4, SEAT - 8, 9, 6); ctx.fillStyle = C.F; ctx.fillRect(kx + 5, SEAT - 7, 7, 4);
      // 정강이 (살짝 바깥으로 벌어짐)
      const shx = kx + 2 + out * 2;
      ctx.fillStyle = C.K; ctx.fillRect(shx - 1, SEAT + 7, 14, 22);
      ctx.fillStyle = TRACKSUIT.G; ctx.fillRect(shx, SEAT + 7, 12, 21);
      ctx.fillStyle = C.W; ctx.fillRect(out < 0 ? shx : shx + 11, SEAT + 8, 1, 19);     // 바깥쪽 흰 줄
      // 삼선 슬리퍼
      ctx.fillStyle = C.K; ctx.fillRect(shx - 2, SEAT + 28, 16, 5);
      ctx.fillStyle = '#2b2d3a'; ctx.fillRect(shx - 1, SEAT + 29, 14, 3);
      ctx.fillStyle = C.W; for (let k = 0; k < 3; k++) ctx.fillRect(shx + 1 + k * 4, SEAT + 29, 2, 2);
    }
    // 앉은 자리 옆 초록 소주병 + 작은 잔 (앉는 판 위)
    const bx = 112, by = SEAT - 24;
    ctx.fillStyle = C.K; ctx.fillRect(bx + 2, by - 1, 6, 9); ctx.fillRect(bx - 1, by + 7, 12, 17);
    ctx.fillStyle = '#1f7a45'; ctx.fillRect(bx + 3, by, 4, 2);                 // 뚜껑
    ctx.fillStyle = '#3aa06a'; ctx.fillRect(bx + 3, by + 2, 4, 6); ctx.fillRect(bx, by + 8, 10, 15);
    ctx.fillStyle = '#8fe0b0'; ctx.fillRect(bx + 1, by + 9, 1, 12);            // 유리 반짝
    ctx.fillStyle = C.W; ctx.fillRect(bx, by + 12, 10, 6);                       // 흰 상표
    ctx.fillStyle = '#2fae5a'; ctx.fillRect(bx + 2, by + 14, 6, 1); ctx.fillRect(bx + 3, by + 16, 4, 1);
    ctx.fillStyle = C.K; ctx.fillRect(bx + 14, SEAT - 8, 7, 8); ctx.fillStyle = '#d4e6f6'; ctx.fillRect(bx + 15, SEAT - 7, 5, 7); ctx.fillStyle = '#e8f4ff'; ctx.fillRect(bx + 15, SEAT - 7, 5, 1);
    // 떨어진 산타 모자 (땅바닥)
    ctx.fillStyle = C.K; ctx.fillRect(104, 240, 16, 8); ctx.fillStyle = C.R; ctx.fillRect(105, 241, 14, 4); ctx.fillStyle = C.W; ctx.fillRect(105, 245, 14, 2); ctx.fillRect(118, 239, 3, 3);
    // 양옆 루돌프: 몸은 가만히, 얼굴만 좌우로 절레절레
    const shakeX = Math.sin(t * 12) > 0 ? 3 : -3;
    for (const [dx, nose, ph] of [[6, '#8a5a3c', 1], [146, '#ff3a3a', -1]]) {
      ctx.fillStyle = C.K; ctx.fillRect(dx + 6, 214, 4, 18); ctx.fillRect(dx + 18, 214, 4, 18);
      ctx.fillStyle = '#a8743c'; ctx.fillRect(dx + 7, 214, 2, 17); ctx.fillRect(dx + 19, 214, 2, 17);
      drawRows(ctx, DEER_BODY, dx, 206, 2);
      drawRows(ctx, DEER_HEAD, dx + shakeX * ph, 186, 2, { n: nose });
      if (Math.floor(t * 2) % 2) { ctx.font = '9px Galmuri9, monospace'; ctx.textAlign = 'center'; ctx.fillStyle = '#c7d4ff'; ctx.fillText('쯧쯧', dx + 14, 180); }
    }
    // 글씨
    ctx.textAlign = 'center';
    ctx.font = '15px Galmuri11, monospace';
    ctx.fillStyle = C.K; ctx.fillText('산타 자격 박탈…', W / 2 + 1, 101);
    ctx.fillStyle = '#ff6b6b'; ctx.fillText('산타 자격 박탈…', W / 2, 100);
    if (t > 0.8) {
      ctx.font = '11px Galmuri11, monospace';
      ctx.fillStyle = C.K; ctx.fillText('오늘부터 백수 산타', W / 2 + 1, 124);
      ctx.fillStyle = '#c7d4ff'; ctx.fillText('오늘부터 백수 산타', W / 2, 123);
    }
    if (t > 1.5 && Math.floor(t * 2) % 2) { ctx.font = '9px Galmuri9, monospace'; ctx.fillStyle = '#6e7aa0'; ctx.fillText('화면을 누르면 결과 보기', W / 2, 300); }
  }

  function draw() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    if (s.ending) { drawEnding(); return; }
    ctx.save();
    if (s.shake > 0) ctx.translate(Math.round(rand(-3, 3)), Math.round(rand(-3, 3)));
    else if (s.recoil > 0) ctx.translate(Math.round(rand(-1, 1)), Math.round(rand(0, 1)));
    drawSky();
    drawWindBand();
    // 땅
    ctx.fillStyle = '#e8f0fa'; ctx.fillRect(-4, GROUND, W + 8, H - GROUND);
    ctx.fillStyle = '#c7d4ef'; for (let x = -((s.scroll) % 14); x < W; x += 14) ctx.fillRect(Math.round(x), GROUND + 8, 6, 1);
    ctx.fillStyle = C.K; ctx.fillRect(-4, GROUND, W + 8, 1);
    for (const h of s.houses) drawHouse(h);
    // 던질 수 있는 구역 표시 (땅 위 점선)
    if (s.fever > 0 && s.firing) {
      // 미니건 조준선 (점선) + 누른 곳 과녁
      const m = muzzle();
      ctx.fillStyle = 'rgba(255,107,74,0.55)';
      for (let k = 0.12; k < 1; k += 0.06) ctx.fillRect(Math.round(lerp(m.x, s.aim.x, k)), Math.round(lerp(m.y, s.aim.y, k)), 2, 2);
      const ax = Math.round(s.aim.x), ay = Math.round(s.aim.y);
      ctx.fillStyle = '#ff6b4a';
      ctx.fillRect(ax - 6, ay, 4, 1); ctx.fillRect(ax + 3, ay, 4, 1); ctx.fillRect(ax, ay - 6, 1, 4); ctx.fillRect(ax, ay + 3, 1, 4);
    }
    drawGifts();
    drawFx();
    drawSleigh();
    // 내리는 눈
    ctx.fillStyle = '#e8f0fa';
    for (const f of snow) ctx.fillRect(Math.round(f.x), Math.round(f.y), 1, 1);
    if (s.fx.some((f) => f.type === 'flash')) { ctx.fillStyle = 'rgba(255,240,160,0.12)'; ctx.fillRect(0, 0, W, H); }
    ctx.restore();
    drawAim();
    drawHud();
    drawBanner();
  }

  function loop(t) {
    const dt = Math.max(0, Math.min((t - last) / 1000, 0.05));
    last = t;
    if (!s.over) {
      update(dt);
      for (const f of snow) { f.y += f.v * dt; f.x -= (s.ending ? 0 : speed() * 0.3) * dt; if (f.y > H) { f.y = -2; f.x = rand(0, W); } if (f.x < 0) f.x += W; }
    }
    draw();
    if (!s.over) raf = requestAnimationFrame(loop);
  }

  function finish() {
    if (s.over) return;
    s.over = true;
    const c = s.count;
    onGameOver(s.score, {
      title: '백수 산타…',
      quiet: false,
      rows: [
        ['퍼펙트', `${c.perfect}번`],
        ['선물 배달 성공', `${c.perfect + c.good}번`],
        ['미니건으로 배달', `${c.gun}번`],
        ['최대 연속', `${s.maxCombo}번`],
        ['바람에 날아간 선물', `${c.weak}번`],
        ['날아간 집', `${c.strong}채`],
        ['그냥 지나친 집', `${c.skip}채`],
      ],
    });
  }

  const bind = (on) => {
    const f = on ? 'addEventListener' : 'removeEventListener';
    canvas[f]('pointerdown', onDown);
    window[f]('pointermove', onMove);
    window[f]('pointerup', onUp);
    window[f]('pointercancel', onUp);
    window[f]('keydown', onKey);
    window[f]('keyup', onKey);
  };

  reset();
  draw();

  return {
    start() {
      unlockSound();
      reset();
      onScore(0);
      bind(false); bind(true);
      cancelAnimationFrame(raf);
      last = performance.now();
      raf = requestAnimationFrame(loop);
    },
    stop() { cancelAnimationFrame(raf); bind(false); },
  };
}
