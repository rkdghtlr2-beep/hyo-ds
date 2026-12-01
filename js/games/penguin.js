// 펭귄 얼음 점프: 터치하면 펭귄이 위쪽 얼음으로 폴짝! 바다에 빠지면 끝
//  - 위쪽 얼음은 좌우로 움직이고, 착지한 얼음은 멈춤
//  - 얼음 한가운데 착지 = 퍼펙트 (연속이면 보너스가 커짐)
//  - 한 얼음에 오래 서 있으면 갈라지며 녹아서 가라앉음
//  - 올라갈수록 얼음이 작아지고 빨라짐, 생선(보너스)·물개(밟으면 실패)·살얼음(빨리 녹음) 등장
import { drawSprite, pixelEllipse, PAL, SPRITES } from '../sprites.js';
import { sfx, buzz, unlockSound } from '../sfx.js';

const W = 180;
const H = 320;
const GAP = 62;          // 얼음 줄 사이 간격
const BASE_Y = 252;      // 지금 서 있는 얼음의 화면 높이
const JUMP_T = 0.3;      // 점프에 걸리는 시간
const FLOE_RY = 7;       // 얼음 세로 반지름
const PERFECT = 3;       // 한가운데에서 이만큼 안쪽이면 퍼펙트
const FEVER_FILL = 0.25; // 퍼펙트 한 번에 차는 피버 게이지 (4번이면 가득)
const FEVER_TIME = 5;    // 무지개 질주 시간(초)
const FEVER_JUMP = 0.18; // 질주 중 점프 시간

// 아기 펭귄 (까만 머리, 하트 모양 하얀 얼굴, 반짝이는 눈, 작은 부리)
const TOP = [
  '....KKKKKKKK....',
  '...KKKKKKKKKK...',
  '..KKKKKKKKKKKK..',
  '.KKKKWWKKWWKKKK.',
  '.KKWWWWWWWWWWKK.',
];
const EYES = [
  '.KWWWKKWWKKWWWK.',
  '.KWWWKKWWKKWWWK.',
  '.KWWWKKWWKKWWWK.',
];
// 눈 깜빡임
const BLINK = [
  '.KWWWWWWWWWWWWK.',
  '.KWWKKKWWKKKWWK.',
  '.KWWWWWWWWWWWWK.',
];
// 퍼펙트: 하트 눈
const HEART = [
  '.KWWRWRWWRWRWWK.',
  '.KWWRRRWWRRRWWK.',
  '.KWWWRWWWWRWWWK.',
];
// 물에 빠짐: X X 눈
const DEAD = [
  '.KWWKWKWWKWKWWK.',
  '.KWWWKWWWWKWWWK.',
  '.KWWKWKWWKWKWWK.',
];
// 무지개 질주: 선글라스
const SHADES = [
  '.KDDDDDDDDDDDDK.',
  '.KWDWDDWWDWDDWK.',
  '.KWWDDWWWWDDWWK.',
];
const BEAK = [
  '.KWPWWWOOWWWPWK.',
  '.KKKSWWWWWWSKKK.',
];
const BODY = [
  '.KKWWWWWWWWWWKK.',
  'KKKWWWWWWWWWWKKK',
  'KOKWWWWWWWWWWKOK',
  '..KKWWWWWWWWKK..',
  '...KKKKKKKKKK...',
  '...OOO....OOO...',
];
// 점프할 때 (날개를 쫙 펼침)
const BODY_JUMP = [
  'KKKWWWWWWWWWWKKK',
  'OKKWWWWWWWWWWKKO',
  '..KWWWWWWWWWWK..',
  '..KKWWWWWWWWKK..',
  '...KKKKKKKKKK...',
  '..OOO......OOO..',
];
SPRITES.penguin = [...TOP, ...EYES, ...BEAK, ...BODY];
SPRITES.penguinBlink = [...TOP, ...BLINK, ...BEAK, ...BODY];
SPRITES.penguinJump = [...TOP, ...EYES, ...BEAK, ...BODY_JUMP];
SPRITES.penguinHappy = [...TOP, ...HEART, ...BEAK, ...BODY];
SPRITES.penguinCool = [...TOP, ...SHADES, ...BEAK, ...BODY];
SPRITES.penguinCoolJump = [...TOP, ...SHADES, ...BEAK, ...BODY_JUMP];
SPRITES.penguinDead = [...TOP, ...DEAD, ...BEAK, ...BODY_JUMP];
// 질주 중 물속에서 상반신만 내밀고 응원하는 펭귄: 감격에 겨워 눈을 질끈 감고(> <) 입을 쩍 벌려 절규
//  (눈물 줄기, 날개, 응원봉은 그릴 때 따로)
const FAN_EYES = [
  '.KWKWWWWWWWWKWK.',
  '.KWWKKWWWWKKWWK.',
  '.KWKWWWWWWWWKWK.',
];
const FAN_MOUTH = [
  '.KWPWOOOOOOWPWK.',
  '.KKWWORRRROWWKK.',
  '.KKKWWORROWWKKK.',
];
SPRITES.penguinFan = [...TOP, ...FAN_EYES, ...FAN_MOUTH, '.KKWWWWWWWWWWKK.', '.KKWWWWWWWWWWKK.', '.KKWWWWWWWWWWKK.'];
const FAN_SHOUTS = ['최고다!', '펭귄 짱!', '사랑해~!', '평생 응원해!', '흐어엉!'];

// 펭귄을 작은 그림판에 먼저 그린 뒤 통째로 늘려 붙임
// (도트를 하나씩 늘리면 점프할 때 칸 사이가 벌어져 몸이 갈라져 보임)
const spriteCanvas = document.createElement('canvas');
function drawSpriteScaled(ctx, name, x, y, w, h, swap) {
  const rows = SPRITES[name];
  spriteCanvas.width = rows[0].length;
  spriteCanvas.height = rows.length;
  const sc = spriteCanvas.getContext('2d');
  sc.clearRect(0, 0, spriteCanvas.width, spriteCanvas.height);
  drawSprite(sc, name, 0, 0, 1, swap);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(spriteCanvas, x, y, w, h);
}
// 물개 (30x16 칸, 1칸 = 1px). 둥근 머리 + 길게 누운 몸 + 꼬리지느러미를 모양으로 찍고 얼굴을 덮어 그림
//  글자: S 몸, H 밝은 배, D 코, P 볼, T 혀
//  face: 머리 안쪽(가로 13칸, 4~11번째 줄)에 덮을 얼굴. '.' 은 그대로 둠
function makeSeal(face) {
  const GW = 30, GH = 16;
  const g = Array.from({ length: GH }, () => Array(GW).fill('.'));
  const tail = [[25.5, 10], [29.6, 6.6], [29.6, 8.6], [28, 10.6], [29.6, 12.6], [29.6, 14.4], [25.5, 12.4]];
  const inPoly = (pts, X, Y) => {
    let c = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i], [xj, yj] = pts[j];
      if ((yi > Y) !== (yj > Y) && X < ((xj - xi) * (Y - yi)) / (yj - yi) + xi) c = !c;
    }
    return c;
  };
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
    const X = x + 0.5, Y = y + 0.5;
    const head = (X - 8.5) ** 2 + (Y - 7.6) ** 2 <= 7 * 7;
    const body = ((X - 16) / 12) ** 2 + ((Y - 10.4) / 4.6) ** 2 <= 1;
    if (head || body) g[y][x] = Y > 12.5 && X > 6 && X < 25 ? 'H' : 'S';
    else if (inPoly(tail, X, Y)) g[y][x] = 'S';
  }
  // 앞지느러미
  for (const [x, y] of [[13, 14], [14, 14], [15, 14], [14, 13]]) g[y][x] = 'S';
  // 테두리 2px (다른 그림들이 칸당 2px 라 테두리도 2px): 바깥 한 칸 + 몸 가장자리 안쪽 한 칸
  const out = g.map((row) => row.slice());
  const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const filled = (x, y) => g[y]?.[x] !== undefined && g[y][x] !== '.';
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
    if (!filled(x, y)) { if (N4.some(([dx, dy]) => filled(x + dx, y + dy))) out[y][x] = 'K'; }
    else if (N4.some(([dx, dy]) => !filled(x + dx, y + dy))) out[y][x] = 'K';
  }
  // 앞지느러미 윤곽
  out[14][12] = 'K'; out[13][13] = 'K'; out[13][15] = 'K'; out[14][16] = 'K';
  face.forEach((row, i) => [...row].forEach((c, j) => { if (c !== '.') out[4 + i][2 + j] = c; }));
  return out.map((row) => row.join(''));
}
// 평소: 동그란 눈, 분홍 볼, 살짝 웃는 입
SPRITES.seal = makeSeal([
  '.............',
  '...KK...KK...',
  '.PPKK...KKPP.',
  '.....DDD.....',
  '....K.D.K....',
  '.....KKK.....',
  '.............',
  '.............',
]);
// 무지개 질주에 퉁 맞아 날아갈 때: X X 눈, 동그랗게 벌린 입
SPRITES.sealHit = makeSeal([
  '..K.K...K.K..',
  '...K.....K...',
  '.PK.K...K.KP.',
  '......D......',
  '.....KKK.....',
  '.....KTK.....',
  '.....KKK.....',
  '.............',
]);
// 펭귄이 빠지면: ^^ 눈웃음 치며 혀를 쏙 내밀고 메롱
SPRITES.sealTease = makeSeal([
  '...KK...KK...',
  '..K..K.K..K..',
  '.PP..DDD..PP.',
  '...K..D..K...',
  '....KKKKK....',
  '....KTTTK....',
  '.....KTK.....',
  '......K......',
]);
// 무지개 질주 때 물 위로 튀어 오르는 무지개 물고기 (옆모습, 선글라스, 웃는 입)
//  몸통은 타원·꼬리·지느러미 모양으로 찍고, 무지개 줄무늬는 비스듬히. 얼굴은 손으로 찍어 덮음
//  글자: C 머리색, r o y g b u 무지개, v 연보라 지느러미, M 입 안, T 혀, P 볼, W 반짝임
//  (질주 중에는 C·무지개·지느러미 색을 시간에 따라 돌려 무지개처럼 계속 바뀌게 함 — drawDancers)
const FISH_COLS = {
  K: '#0d0e18', W: '#ffffff', P: '#ff9ab8', M: '#7a1f2b', T: '#ff7aa0',
  r: '#ff4a3d', o: '#ff9a2e', y: '#ffe14a', g: '#5fd35a', b: '#3aa0f0', u: '#9a6cf0', v: '#c9a6ff',
};
SPRITES.fishUp = (() => {
  const GW = 27, GH = 17;
  const g = Array.from({ length: GH }, () => Array(GW).fill('.'));
  const inPoly = (pts, X, Y) => {
    let c = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i], [xj, yj] = pts[j];
      if ((yi > Y) !== (yj > Y) && X < ((xj - xi) * (Y - yi)) / (yj - yi) + xi) c = !c;
    }
    return c;
  };
  const tail = [[17.5, 9], [26, 2.2], [23.6, 9], [26, 15.8]];      // 갈라진 꼬리
  const dorsal = [[6.5, 3.6], [9.5, 0.6], [12.5, 1.2], [14, 3.6]];  // 등지느러미
  const RAINBOW = ['r', 'o', 'y', 'g', 'b', 'u'];
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
    const X = x + 0.5, Y = y + 0.5;
    const body = ((X - 10.5) / 9.5) ** 2 + ((Y - 9) / 6.6) ** 2 <= 1;
    if (body) {
      // 머리(앞쪽 아래)는 머리색, 나머지는 비스듬한 무지개 줄
      const k = (X - 8.5 + (9 - Y) * 0.8) / 2.6;
      g[y][x] = k < 0 ? 'C' : RAINBOW[Math.min(5, Math.floor(k))];
    } else if (inPoly(tail, X, Y)) g[y][x] = (X > 21.5 && (y === 4 || y === 13)) || (X > 23 && y % 3 === 0) ? 'v' : 'u';
    else if (inPoly(dorsal, X, Y)) g[y][x] = X > 11 ? 'r' : 'o';
  }
  // 가슴지느러미
  for (const [x, y] of [[12, 12], [13, 12], [13, 13], [14, 13], [12, 11]]) g[y][x] = 'v';
  // 테두리
  const out = g.map((row) => row.slice());
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
    if (g[y][x] !== '.') continue;
    if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => g[y + dy]?.[x + dx] && g[y + dy][x + dx] !== '.')) out[y][x] = 'K';
  }
  // 얼굴: 선글라스 (두 알 + 가운데 다리), 반짝임, 웃는 입, 볼
  const put = (x, y, c) => { out[y][x] = c; };
  for (let x = 0; x <= 10; x++) put(x, 6, 'K');
  for (const x of [0, 1, 2, 3, 4, 6, 7, 8, 9, 10]) put(x, 7, 'K');
  for (const x of [1, 2, 3, 7, 8, 9]) put(x, 8, 'K');
  put(1, 7, 'W'); put(7, 7, 'W');
  put(3, 10, 'K'); put(4, 10, 'M'); put(5, 10, 'T'); put(6, 10, 'K');
  put(4, 11, 'K'); put(5, 11, 'K');
  put(2, 10, 'P'); put(7, 10, 'P');
  return out.map((row) => row.join(''));
})();
// 생선
SPRITES.fishie = [
  '..KKKKK.KK',
  '.KOOOOOKOK',
  'KOKOOOOOOK',
  'KOOOOOOOOK',
  '.KOOOOOKOK',
  '..KKKKK.KK',
];

const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function createPenguin(canvas, { onScore, onGameOver }) {
  const ctx = canvas.getContext('2d');
  let s, raf, last;

  // ---------- 얼음 만들기 (n번째 줄, 올라갈수록 어려움) ----------
  // 난이도는 '걸어서 건넌 얼음' 기준 (무지개 질주로 건넌 얼음은 20%만 셈)
  function makeFloe(n) {
    const d = Math.max(0, n - (s ? s.skip : 0));
    const w = n === 0 ? 70 : clamp(62 - d * 0.6 + rand(-4, 4), 34, 64);
    const thin = d >= 20 && Math.random() < 0.15;          // 살얼음: 빨리 녹음
    const seal = d >= 14 && !thin && w > 38 && Math.random() < 0.2;
    const fish = n >= 4 && !seal && Math.random() < 0.25;
    return {
      n, w,
      x: n === 0 ? W / 2 : rand(w / 2 + 6, W - w / 2 - 6),
      dir: Math.random() < 0.5 ? -1 : 1,
      speed: Math.min(95, 32 + d * 1.6) * rand(0.85, 1.15), // 갈수록 빨라짐
      d,
      thin,
      // 물개·생선은 얼음 가운데에서 떨어진 위치(왼쪽 또는 오른쪽)
      seal: seal ? (Math.random() < 0.5 ? -1 : 1) * (w / 2 - 10) : null,
      fish: fish ? rand(-w / 2 + 9, w / 2 - 9) : null,
      sink: 0, // 가라앉는 정도 (0~1)
    };
  }

  // 한 얼음에 서 있을 수 있는 시간 (올라갈수록 짧아짐)
  const standLimit = (f) => (f.thin ? 2.6 : Math.max(2.8, 4.6 - f.d * 0.03));

  function reset() {
    const floes = [];
    s = null;
    for (let i = 0; i < 7; i++) floes.push(makeFloe(i));
    s = {
      floes, cur: 0,                 // 지금 서 있는 얼음 번호
      px: W / 2, state: 'stand',     // stand | jump | fall | over
      t: 0, stand: 0, cracked: 0,
      camY: 0, score: 0, perfect: 0, perfects: 0, fishes: 0,
      fx: [], shake: 0, time: 0, started: false, landSquash: 0, tease: 0,
      jumpT: JUMP_T, skip: 0, gauge: 0, fever: 0, feverJump: false, queued: false, feverRuns: 0,
    };
  }

  const floeAt = (n) => s.floes.find((f) => f.n === n);
  // 펭귄의 지금 화면 높이 (무지개 꼬리 위치)
  const penguinY = () => (s.state === 'jump' ? screenY(s.cur) - GAP * (s.t / s.jumpT) : screenY(s.cur));
  const screenY = (n) => BASE_Y - (n * GAP - s.camY);

  // ---------- 조작 ----------
  function onDown(e) {
    e.preventDefault();
    unlockSound();
    // 질주 중에는 점프 중에 눌러도 다음 점프로 이어짐
    if (s.state === 'jump' && s.fever > 0) { s.queued = true; return; }
    if (s.state !== 'stand') return;
    jump();
  }

  function jump() {
    s.state = 'jump';
    s.t = 0;
    s.started = true;
    s.queued = false;
    s.feverJump = s.fever > 0;
    s.jumpT = s.feverJump ? FEVER_JUMP : JUMP_T;
    s.jumpFrom = s.px;
    sfx.hop();
  }

  function land() {
    const f = floeAt(s.cur + 1);
    if (s.feverJump) return feverLand(f);
    const off = s.px - f.x;
    const onFloe = Math.abs(off) <= f.w / 2 - 2;
    // 물개를 밟으면 미끄러져 빠짐
    const onSeal = f.seal !== null && Math.abs(off - f.seal) < 9;
    if (!onFloe || onSeal) return fall(onSeal ? '물개한테 밀렸어요!' : null, f);

    s.cur++;
    s.state = 'stand';
    s.stand = 0;
    s.cracked = 0;
    s.landSquash = 0.12;
    const y = screenY(s.cur);
    let gain = 10;
    if (Math.abs(off) <= PERFECT) {
      s.perfect++;
      s.perfects++;
      const bonus = 10 * Math.min(s.perfect, 5);
      gain += bonus;
      pop(s.px, y - 34, s.perfect > 1 ? `퍼펙트 x${s.perfect}!` : '퍼펙트!', PAL.Y);
      s.tease = 0.6; // 퍼펙트면 활짝 웃음
      addGauge();
      sfx.perfect();
      for (let i = 0; i < 10; i++) {
        const a = (Math.PI * 2 * i) / 10;
        s.fx.push({ type: 'star', x: s.px, y: y - 6, vx: Math.cos(a) * 70, vy: Math.sin(a) * 40 - 20, t: 0.4 });
      }
      buzz(15);
    } else {
      s.perfect = 0;
      sfx.plop();
      buzz(8);
    }
    // 생선 먹기
    if (f.fish !== null && Math.abs(s.px - (f.x + f.fish)) < 11) {
      gain += 30;
      s.fishes++;
      pop(f.x + f.fish, y - 20, '생선 +30', PAL.O);
      f.fish = null;
      sfx.pyong(true);
    }
    s.score += gain;
    onScore(s.score);
    s.fx.push({ type: 'ring', x: s.px, y, t: 0.25 });
    // 다음 줄 준비
    s.floes = s.floes.filter((fl) => fl.n >= s.cur - 1);
    while (s.floes.length < 7) s.floes.push(makeFloe(s.floes[s.floes.length - 1].n + 1));
  }

  // 피버 게이지 채우기 (가득 차면 무지개 질주 시작)
  function addGauge() {
    if (s.fever > 0) return;
    s.gauge = Math.min(1, s.gauge + FEVER_FILL);
    if (s.gauge >= 1) {
      s.fever = FEVER_TIME;
      s.feverRuns++;
      pop(W / 2, 110, '무지개 질주!', '#ff9df0');
      sfx.level();
      buzz([30, 30, 30]);
    }
  }

  // 질주 중 착지: 무조건 얼음 한가운데로 (물개도 튕겨 냄)
  function feverLand(f) {
    s.cur++;
    s.skip += 0.8;
    s.state = 'stand';
    s.stand = 0;
    s.cracked = 0;
    s.landSquash = 0.08;
    s.px = f.x;
    const y = screenY(s.cur);
    let gain = 20;
    if (f.seal !== null) {
      // 물개가 빙글빙글 돌며 바깥쪽으로 포물선을 그리며 날아감
      const dir = f.seal < 0 ? -1 : 1;
      const sx = f.x + f.seal;
      s.fx.push({ type: 'flySeal', x: sx, y: y - 8, vx: dir * rand(90, 130), vy: -rand(200, 250), rot: 0, vr: dir * rand(9, 13), flip: dir < 0, t: 1.4 });
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI * 2 * i) / 8;
        s.fx.push({ type: 'star', x: sx, y: y - 8, vx: Math.cos(a) * 80, vy: Math.sin(a) * 50 - 30, t: 0.35 });
      }
      pop(f.x, y - 22, '물개 퉁!', '#ff9df0');
      f.seal = null;
      gain += 20;
    }
    if (f.fish !== null) { gain += 30; s.fishes++; pop(f.x, y - 34, '생선 +30', PAL.O); f.fish = null; }
    s.score += gain;
    onScore(s.score);
    sfx.plop();
    buzz(6);
    for (let i = 0; i < 6; i++) {
      s.fx.push({ type: 'star', x: s.px, y: y - 6, vx: rand(-70, 70), vy: rand(-90, -20), t: 0.4, rainbow: true });
    }
    s.floes = s.floes.filter((fl) => fl.n >= s.cur - 1);
    while (s.floes.length < 7) s.floes.push(makeFloe(s.floes[s.floes.length - 1].n + 1));
    if (s.queued && s.fever > 0) jump();
  }

  // 바다에 빠짐 (msg: 빠진 이유, f: 빠진 곳의 얼음)
  function fall(msg, f) {
    // 물개한테 밀렸든, 얼음을 못 밟았든, 얼음이 녹았든 — 화면에 나와 있는 물개는 모두 ^^ 눈웃음 치며 메롱
    for (let n = s.cur - 1; n <= s.cur + 4; n++) {
      const g = floeAt(n);
      if (g && g.seal !== null) g.sealTease = true;
    }
    s.state = 'fall';
    s.t = 0;
    s.fallY = f ? screenY(f.n) : screenY(s.cur);
    s.perfect = 0;
    s.shake = 0.3;
    sfx.splash();
    buzz([40, 30, 60]);
    for (let i = 0; i < 14; i++) {
      s.fx.push({ type: 'drop', x: s.px, y: s.fallY, vx: rand(-60, 60), vy: rand(-140, -60), t: rand(0.4, 0.7) });
    }
    s.fx.push({ type: 'wave', x: s.px, y: s.fallY + 4, t: 0.6 });
    pop(s.px, s.fallY - 30, msg || '퐁당!', '#9fd8ff');
  }

  const pop = (x, y, text, color) => s.fx.push({ type: 'text', x: clamp(x, 34, W - 34), y, text, color, t: 0.8 });

  // ---------- 진행 ----------
  function update(dt) {
    s.time += dt;
    if (s.shake > 0) s.shake -= dt;
    if (s.landSquash > 0) s.landSquash -= dt;
    if (s.tease > 0) s.tease -= dt;
    if (s.fever > 0) {
      s.fever -= dt;
      s.gauge = Math.max(0, s.fever / FEVER_TIME);
      // 무지개 꼬리
      if (s.state !== 'fall') s.fx.push({ type: 'trail', x: s.px + rand(-4, 4), y: penguinY() - 10, hue: (s.time * 600) % 360, t: 0.35 });
      // 바다에서 물고기들이 고개를 내밀고 몸을 흔듦
      s.leapT = (s.leapT || 0) - dt;
      const fish = s.fx.filter((e) => e.type === 'dance');
      if (s.leapT <= 0 && fish.length < 6) { // 한 번에 최대 6마리
        s.leapT = rand(0.3, 0.5);
        // 다른 물고기와 겹치지 않는 자리를 몇 번 찾아봄 (화면 기준으로 고정)
        for (let i = 0; i < 6; i++) {
          const x = Math.round(rand(16, W - 16)), y = Math.round(rand(56, H - 16));
          if (fish.some((f) => Math.abs(f.x - x) < 46 && Math.abs(f.y - y) < 36)) continue; // 응원봉까지 겹치지 않게
          const life = rand(1.4, 2.2);
          s.fx.push({
            type: 'dance', x, y, t: life, life, ph: rand(0, 6), sp: rand(14, 20),
            hue: Math.floor(rand(0, 360)), flip: Math.random() < 0.5, // 시작 색, 바라보는 방향
          });
          break;
        }
      }
      if (s.fever <= 0) { s.fever = 0; s.gauge = 0; s.stand = 0; s.cracked = 0; }
    }

    // 다음 얼음은 좌우로 왔다 갔다
    const next = floeAt(s.cur + 1);
    if (next && s.state !== 'fall') {
      // 살얼음 위에 있으면 다음 얼음이 1.5배 빨리 움직임 (빨리 녹는 만큼 빨리 옴)
      const cur = floeAt(s.cur);
      next.x += next.dir * next.speed * (cur && cur.thin ? 1.5 : 1) * dt;
      const lo = next.w / 2 + 4, hi = W - next.w / 2 - 4;
      if (next.x < lo) { next.x = lo; next.dir = 1; }
      if (next.x > hi) { next.x = hi; next.dir = -1; }
    }

    if (s.state === 'jump') {
      s.t += dt;
      // 질주 중에는 다음 얼음 한가운데로 날아감
      if (s.feverJump) { const f = floeAt(s.cur + 1); s.px = s.jumpFrom + (f.x - s.jumpFrom) * Math.min(1, s.t / s.jumpT); }
      if (s.t >= s.jumpT) land();
    } else if (s.state === 'stand' && s.started && s.fever <= 0) {
      // 오래 서 있으면 얼음이 갈라지고 녹음
      const cur = floeAt(s.cur);
      const lim = standLimit(cur);
      s.stand += dt;
      const stage = s.stand > lim * 0.85 ? 3 : s.stand > lim * 0.65 ? 2 : s.stand > lim * 0.4 ? 1 : 0;
      if (stage > s.cracked) { s.cracked = stage; sfx.crack(); buzz(6); }
      if (s.stand >= lim) {
        cur.sinking = true;
        fall('얼음이 녹았어요!', cur);
      }
    } else if (s.state === 'fall') {
      s.t += dt;
      const cur = floeAt(s.cur);
      if (cur && cur.sinking) cur.sink = Math.min(1, cur.sink + dt * 2);
      if (s.t > 1.2) return finish();
    }

    // 화면이 펭귄을 따라 올라감
    const target = (s.cur + (s.state === 'jump' ? s.t / s.jumpT : 0)) * GAP;
    s.camY += (target - s.camY) * Math.min(1, dt * 8);

    for (const e of s.fx) {
      e.t -= dt;
      if (e.type === 'star' || e.type === 'drop') { e.x += e.vx * dt; e.y += e.vy * dt; e.vy += 380 * dt; }
      else if (e.type === 'flySeal') { e.x += e.vx * dt; e.y += e.vy * dt; e.vy += 420 * dt; e.rot += e.vr * dt; }
      else if (e.type === 'text') e.y -= 22 * dt;
    }
    s.fx = s.fx.filter((e) => e.t > 0);
  }

  function finish() {
    s.state = 'over';
    onGameOver(s.score, {
      rows: [
        ['건넌 얼음', `${s.cur}개`],
        ['퍼펙트', `${s.perfects}번`],
        ['무지개 질주', `${s.feverRuns}번`],
        ['생선', `${s.fishes}마리`],
      ],
    });
  }

  // ---------- 그리기 ----------
  function drawSea() {
    ctx.fillStyle = '#1d5fa3';
    ctx.fillRect(-6, -6, W + 12, H + 12);
    // 물결 (화면이 올라가면 함께 흐름)
    const off = s.camY * 0.5;
    for (let y = -10; y < H + 10; y += 14) {
      const wy = Math.round(y + (off % 14));
      for (let x = ((y / 14) % 2 ? 0 : 9); x < W; x += 18) {
        const dx = Math.round(Math.sin(s.time * 1.6 + y * 0.3 + x) * 2);
        ctx.fillStyle = '#3d86cc';
        ctx.fillRect(x + dx, wy, 6, 1);
        ctx.fillStyle = '#2a71ba';
        ctx.fillRect(x + dx + 2, wy + 1, 4, 1);
      }
    }
    // 위쪽은 어둡게 (먼 바다 느낌)
    const g = ctx.createLinearGradient(0, 0, 0, 90);
    g.addColorStop(0, 'rgba(10,25,60,.55)');
    g.addColorStop(1, 'rgba(10,25,60,0)');
    ctx.fillStyle = g;
    ctx.fillRect(-6, -6, W + 12, 96);
  }

  function drawFloe(f) {
    const y = Math.round(screenY(f.n) + f.sink * 10);
    if (y < -30 || y > H + 30) return;
    const x = Math.round(f.x), rx = Math.round(f.w / 2);
    const fade = 1 - f.sink;
    ctx.globalAlpha = Math.max(0, fade);
    // 그림자, 옆면, 윗면, 반짝임
    pixelEllipse(ctx, x, y + 4, rx + 1, FLOE_RY, '#103e70');
    pixelEllipse(ctx, x, y + 2, rx, FLOE_RY, f.thin ? '#7fb8de' : '#9cc8ec');
    pixelEllipse(ctx, x, y, rx, FLOE_RY - 1, f.thin ? '#cdeeff' : '#eef8ff');
    pixelEllipse(ctx, x - Math.round(rx * 0.25), y - 2, Math.round(rx * 0.45), 2, '#ffffff');
    if (f.thin) { ctx.fillStyle = '#9fd3f3'; ctx.fillRect(x - 6, y - 1, 3, 1); ctx.fillRect(x + 4, y + 1, 4, 1); }

    // 지금 서 있는 얼음의 금 (녹는 단계)
    if (f.n === s.cur && s.cracked) {
      ctx.fillStyle = '#4a7fb0';
      const c = s.cracked;
      ctx.fillRect(x - 3, y - 3, 1, 3); ctx.fillRect(x - 2, y, 3, 1); ctx.fillRect(x + 1, y + 1, 1, 3);
      if (c >= 2) { ctx.fillRect(x - rx + 6, y - 1, 6, 1); ctx.fillRect(x - rx + 11, y, 1, 3); ctx.fillRect(x + rx - 10, y - 2, 5, 1); }
      if (c >= 3) { ctx.fillRect(x + rx - 7, y + 1, 1, 4); ctx.fillRect(x - 8, y + 3, 6, 1); }
    }
    // 생선, 물개
    if (f.fish !== null) drawSprite(ctx, 'fishie', x + f.fish - 10, y - 11 + Math.round(Math.sin(s.time * 6 + f.n) * 1), 2);
    if (f.seal !== null) {
      // 물개는 얼음 바깥쪽을 보고 누워 있음
      ctx.save();
      const sx = Math.round(x + f.seal); // 소수점 위치에서 좌우를 뒤집으면 도트가 깨짐
      if (f.seal < 0) { ctx.translate(sx, 0); ctx.scale(-1, 1); ctx.translate(-sx, 0); }
      const laugh = f.sealTease ? Math.round(Math.abs(Math.sin(s.time * 18)) * 2) : 0; // 낄낄 들썩임
      drawSprite(ctx, f.sealTease ? 'sealTease' : 'seal', sx - 15, y - 15 - laugh, 1, { S: '#aab8c6', H: '#d6e0ea', D: '#2b2d3a', P: '#ff9fb8', T: '#ff6f91' });
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  function drawPenguin() {
    if (s.state === 'over') return;
    const fromY = screenY(s.cur);
    let y = fromY, lift = 0, name = 'penguin', sx = 1, sy = 1, alpha = 1;
    if (s.state === 'jump') {
      const k = s.t / s.jumpT;
      y = fromY - GAP * k;
      lift = Math.sin(k * Math.PI) * (s.feverJump ? 14 : 26); // 위로 뜨는 높이
      name = s.feverJump ? 'penguinCoolJump' : 'penguinJump';
      sx = 1 + Math.sin(k * Math.PI) * 0.15; sy = sx;
      // 그림자 (물이나 얼음 위)
      ctx.fillStyle = 'rgba(5,20,50,.4)';
      ctx.fillRect(Math.round(s.px - 8 + lift * 0.1), Math.round(y - 1), 16 - Math.round(lift * 0.2), 3);
    } else if (s.state === 'fall') {
      // X X 눈으로 잠깐 멈췄다가 물속으로 가라앉음
      y = s.fallY;
      const k = Math.max(0, s.t - 0.3);
      lift = -Math.min(1, k / 0.5) * 22;
      alpha = Math.max(0, 1 - k / 0.6);
      name = 'penguinDead';
      if (s.t < 0.3) y += Math.round(Math.sin(s.time * 50)); // 부르르 떪
    } else if (s.state === 'stand') {
      // 착지하면 살짝 찌그러짐, 얼음이 녹을 때는 덜덜 떪
      if (s.landSquash > 0) { const q = s.landSquash / 0.12; sx = 1 + 0.2 * q; sy = 1 - 0.2 * q; }
      if (s.cracked >= 3) y += Math.round(Math.sin(s.time * 40));
      if (s.fever > 0) name = 'penguinCool';            // 질주 중에는 선글라스
      else if (s.tease > 0) name = 'penguinHappy';      // 퍼펙트면 하트 눈
      else if (s.time % 3 < 0.12) name = 'penguinBlink';      // 가끔 눈 깜빡임
    }
    const feetY = Math.round(y - lift + 2);
    const w = Math.round(32 * sx), h = Math.round(32 * sy);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(Math.round(s.px), feetY);
    // 빠질 때는 물 위로 보이는 부분만 그림 (물속으로 쏙 들어가는 느낌)
    if (s.state === 'fall') { ctx.beginPath(); ctx.rect(-24, -40, 48, Math.max(0, 40 + lift - 2)); ctx.clip(); }
    // 질주 중에는 몸 색이 무지개로 바뀜
    const swap = s.fever > 0 ? { K: `hsl(${(s.time * 500) % 360},85%,45%)`, D: '#0d0e18' } : null;
    drawSpriteScaled(ctx, name, -Math.round(w / 2), -h, w, h, swap);
    ctx.restore();
  }

  // 굵기 w 인 도트 선 (응원봉·날개용)
  function dotLine(x1, y1, x2, y2, w, color) {
    const n = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1)));
    ctx.fillStyle = color;
    for (let i = 0; i <= n; i++) {
      const x = x1 + ((x2 - x1) * i) / n, y = y1 + ((y2 - y1) * i) / n;
      ctx.fillRect(Math.round(x - w / 2), Math.round(y - w / 2), w, w);
    }
  }
  // 질주 중 응원단: 물속에서 상반신만 내민 펭귄들이 무지개 응원봉을 양손에 들고 흔듦 (얼음과 펭귄 아래쪽에 먼저 그림)
  function drawDancers() {
    for (const e of s.fx) {
      if (e.type !== 'dance') continue;
      // 물 위로 쏙 올라와 신나게 흔들고 다시 쏙 들어감 (화면 자리 고정)
      const k = Math.min(1, (e.life - e.t) / 0.2, e.t / 0.2);
      const y = e.y;
      const tt = s.time * e.sp * 0.6 + e.ph;
      const bob = Math.round((1 - k) * 26 - Math.abs(Math.sin(tt * 2)) * 3);   // 박자 맞춰 들썩
      ctx.save();
      ctx.beginPath(); ctx.rect(e.x - 34, y - 60, 68, 60); ctx.clip();      // 물 위만 보임
      const top = y + bob - 24;                                            // 어깨까지 쑥 내밀고
      const cx = e.x + (Math.floor(s.time * 28 + e.ph * 7) % 2);           // 감격에 겨워 부들부들
      drawSpriteScaled(ctx, 'penguinFan', cx - 12, top, 24, 21);
      // 질끈 감은 눈꼬리에서 눈물이 폭포처럼 주르륵 + 양옆으로 튀는 눈물방울
      for (const side of [-1, 1]) {
        const ox = cx + side * 8, oy = top + 11;
        ctx.fillStyle = '#7fd4ff';
        ctx.fillRect(Math.round(ox) - 1, Math.round(oy), 2, Math.max(0, Math.round(y - oy)));
        ctx.fillStyle = '#e8f8ff';                                          // 흘러내리는 물빛
        for (let i = 0; i < 3; i++) ctx.fillRect(Math.round(ox) - 1, Math.round(oy + ((s.time * 40 + i * 7 + e.ph * 9) % Math.max(1, y - oy))), 1, 2);
        for (let i = 0; i < 2; i++) {
          const p = (s.time * 1.6 + i / 2 + e.ph) % 1;
          ctx.fillStyle = '#9fe0ff';
          ctx.fillRect(Math.round(ox + side * p * 12), Math.round(oy - p * 6 + p * p * 18), 2, 2);
        }
      }
      // 양 날개를 번쩍 들고 응원봉을 좌우로 휙휙 (두 개가 같은 방향으로)
      const swing = Math.sin(tt) * 0.75;
      for (const side of [-1, 1]) {
        const sx = cx + side * 10, sy = top + 15;
        const a1 = side * 0.5 + swing * 0.5, a2 = side * 0.25 + swing;      // 날개 각도, 응원봉 각도
        const ex = sx + Math.sin(a1) * 7, ey = sy - Math.cos(a1) * 7;
        dotLine(sx, sy, ex, ey, 3, '#0d0e18');                               // 날개
        const gx = ex + Math.sin(a2) * 3, gy = ey - Math.cos(a2) * 3;
        dotLine(ex, ey, gx, gy, 2, '#d6dbe4');                               // 손잡이
        const tx = gx + Math.sin(a2) * 11, ty = gy - Math.cos(a2) * 11;
        const hue = (e.hue + side * 40 + s.time * 420) % 360;                // 빛이 무지개로 계속 바뀜
        ctx.globalAlpha = 0.35;
        dotLine(gx, gy, tx, ty, 6, `hsl(${hue},100%,65%)`);                  // 번지는 빛
        ctx.globalAlpha = 1;
        dotLine(gx, gy, tx, ty, 3, `hsl(${hue},100%,58%)`);
        dotLine(gx, gy, tx, ty, 1, `hsl(${hue},100%,88%)`);                  // 가운데 밝은 심지
      }
      ctx.restore();
      // 목이 터져라 외치는 응원 (잠깐씩 번갈아)
      const say = Math.floor(s.time * 1.3 + e.ph);
      if (k >= 1 && say % 2 === 0) {
        const text = FAN_SHOUTS[(say + Math.floor(e.hue)) % FAN_SHOUTS.length];
        ctx.font = '8px Galmuri9, monospace'; ctx.textAlign = 'center';
        const tx = Math.round(Math.min(W - 24, Math.max(24, e.x))), ty = Math.round(top - 3);
        ctx.fillStyle = '#0d0e18';
        for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) ctx.fillText(text, tx + dx, ty + dy);
        ctx.fillStyle = '#fff3a0'; ctx.fillText(text, tx, ty);
      }
      // 물결
      ctx.fillStyle = '#bfe6ff';
      ctx.fillRect(e.x - 12, y, 7, 1); ctx.fillRect(e.x + 6, y, 7, 1);
      ctx.fillRect(e.x - 8, y + 2, 16, 1);
    }
  }

  function drawFx() {
    ctx.textAlign = 'center';
    for (const e of s.fx) {
      if (e.type === 'dance') {
        // 물고기는 drawDancers 에서 얼음보다 먼저 그림
      } else if (e.type === 'trail') {
        ctx.globalAlpha = e.t / 0.35;
        ctx.fillStyle = `hsl(${e.hue},90%,65%)`;
        ctx.fillRect(Math.round(e.x) - 2, Math.round(e.y), 4, 4);
        ctx.globalAlpha = 1;
      } else if (e.type === 'star') {
        ctx.fillStyle = e.rainbow ? `hsl(${(e.x * 7 + s.time * 400) % 360},90%,65%)` : e.t > 0.2 ? PAL.Y : PAL.W;
        ctx.fillRect(Math.round(e.x), Math.round(e.y), 2, 2);
      } else if (e.type === 'drop') {
        ctx.fillStyle = '#bfe6ff';
        ctx.fillRect(Math.round(e.x), Math.round(e.y), 2, 2);
      } else if (e.type === 'flySeal') {
        // 퉁 맞은 물개: 빙글빙글 돌며 날아감
        ctx.save();
        ctx.translate(Math.round(e.x), Math.round(e.y));
        ctx.rotate(e.rot);
        if (e.flip) ctx.scale(-1, 1);
        drawSpriteScaled(ctx, 'sealHit', -15, -8, 30, 16, { S: '#aab8c6', H: '#d6e0ea', D: '#2b2d3a', P: '#ff9fb8', T: '#ff6f91' });
        ctx.restore();
      } else if (e.type === 'ring' || e.type === 'wave') {
        const life = e.type === 'ring' ? 0.25 : 0.6;
        const r = 8 + (1 - e.t / life) * (e.type === 'ring' ? 16 : 26);
        ctx.fillStyle = e.type === 'ring' ? 'rgba(255,255,255,.8)' : '#bfe6ff';
        for (let i = 0; i < 18; i++) {
          const a = (Math.PI * 2 * i) / 18;
          ctx.fillRect(Math.round(e.x + Math.cos(a) * r), Math.round(e.y + Math.sin(a) * r * 0.35), 2, 1);
        }
      } else if (e.type === 'text') {
        ctx.font = '12px Galmuri11, monospace';
        ctx.fillStyle = PAL.K; ctx.fillText(e.text, e.x + 1, e.y + 1);
        ctx.fillStyle = e.color; ctx.fillText(e.text, e.x, e.y);
      }
    }
  }

  function drawHud() {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.font = '10px Galmuri9, monospace';
    ctx.fillStyle = PAL.K; ctx.fillText(`얼음 ${s.cur}개`, W / 2 + 1, 19);
    ctx.fillStyle = PAL.W; ctx.fillText(`얼음 ${s.cur}개`, W / 2, 18);
    // 피버 게이지
    const gx = W / 2 - 40, gy = 24;
    ctx.fillStyle = PAL.K; ctx.fillRect(gx - 1, gy - 1, 82, 7);
    ctx.fillStyle = '#16324f'; ctx.fillRect(gx, gy, 80, 5);
    const gw = Math.round(80 * s.gauge);
    if (s.fever > 0) {
      for (let i = 0; i < gw; i++) { ctx.fillStyle = `hsl(${(i * 8 + s.time * 400) % 360},90%,60%)`; ctx.fillRect(gx + i, gy, 1, 5); }
    } else {
      ctx.fillStyle = s.gauge >= 0.75 ? '#ff9df0' : PAL.B; ctx.fillRect(gx, gy, gw, 5);
    }
    if (s.fever > 0) {
      ctx.font = '12px Galmuri11, monospace';
      ctx.fillStyle = PAL.K; ctx.fillText('마구 뛰어!', W / 2 + 1, 44);
      ctx.fillStyle = `hsl(${(s.time * 500) % 360},90%,70%)`; ctx.fillText('마구 뛰어!', W / 2, 43);
    } else if (s.perfect >= 2) {
      ctx.fillStyle = PAL.Y; ctx.fillText(`퍼펙트 ${s.perfect}연속`, W / 2, 42);
    }
    if (!s.started) {
      const blink = Math.floor(s.time * 2.5) % 2;
      ctx.font = '12px Galmuri11, monospace';
      ctx.fillStyle = PAL.K; ctx.fillText('터치해서 점프!', W / 2 + 1, 151);
      ctx.fillStyle = blink ? PAL.W : PAL.Y; ctx.fillText('터치해서 점프!', W / 2, 150);
    }
    // 얼음이 녹기 직전 경고
    if (s.state === 'stand' && s.cracked >= 2) {
      ctx.font = '10px Galmuri9, monospace';
      ctx.fillStyle = Math.floor(s.time * 8) % 2 ? '#ff8a8a' : PAL.W;
      ctx.fillText('얼음이 녹아요!', W / 2, BASE_Y + 34);
    }
  }

  function draw() {
    ctx.save();
    if (s.shake > 0) ctx.translate(Math.round(rand(-3, 3)), Math.round(rand(-3, 3)));
    drawSea();
    // 먼 얼음부터 (위쪽부터) 그림
    drawDancers();
    [...s.floes].sort((a, b) => b.n - a.n).forEach(drawFloe);
    drawPenguin();
    drawFx();
    ctx.restore();
    drawHud();
  }

  function loop(t) {
    const dt = Math.min((t - last) / 1000, 0.05);
    last = t;
    if (s.state !== 'over') update(dt);
    draw();
    if (s.state !== 'over') raf = requestAnimationFrame(loop);
  }

  const bind = (on) => canvas[on ? 'addEventListener' : 'removeEventListener']('pointerdown', onDown);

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
