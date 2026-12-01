// 별똥별 피하기: 하늘로 날아오르는 토끼를 화면 왼쪽·오른쪽을 눌러 움직여, 쏟아지는 별똥별을 피한다
//  - 땅에서 출발해 구름, 달, 행성을 지나 우주 끝까지 날아감 (배경이 점점 바뀜)
//  - 떡이 나오기 직전 화면 위쪽에 떡 모양을 깜빡여 떨어질 자리를 알려 줌 (별똥별은 예고 없음)
//  - 아슬아슬하게 피하면 추가 점수
//  - 가끔 내려오는 떡을 5개 모으면 '벌크업!' → 근육 토끼가 되어 별똥별을 쳐냄 (쳐낸 별똥별도 점수)
import { drawSprite, pixelEllipse, PAL, SPRITES } from '../sprites.js';
import { sfx, buzz, unlockSound } from '../sfx.js';

const W = 180;
const H = 320;
const FEET = 262;        // 토끼 발끝 높이 (화면에 고정)
const SC = 2;            // 토끼 기본 배율
const RW = 12 * SC;      // 토끼 너비
const RH = 16 * SC;      // 토끼 높이
const MAX_V = 130;       // 토끼 최고 속도
const CAKES_NEED = 5;    // 벌크업에 필요한 떡 개수
const FEVER_TIME = 9;    // 벌크업 시간(초)
const SAD_TIME = 1.5;    // 벌크업이 끝난 뒤 시무룩해하는 시간(초)
const BUFF_SC = 2;       // 근육 토끼 한 칸 크기(px). 그림 칸이 촘촘해서 보통 토끼와 같은 2px

// ---------- 토끼 그림 (조각을 조합해 표정을 바꿈) ----------
const EARS = [
  '..KK....KK..',
  '.KWPK..KPWK.',
  '.KWPK..KPWK.',
  '.KWPK..KPWK.',
  '..KWK..KWK..',
];
const TOP = '.KKWKKKKWKK.';
const EYES = {
  normal: ['KWWWWWWWWWWK', 'KWWKWWWWKWWK', 'KWWKWWWWKWWK'],
  blink: ['KWWWWWWWWWWK', 'KWWWWWWWWWWK', 'KWKKWWWWKKWK'],
  wow: ['KWKKWWWWKKWK', 'KWKKWWWWKKWK', 'KWKKWWWWKKWK'],   // 깜짝 놀란 눈
  happy: ['KWWWWWWWWWWK', 'KWWKWWWWKWWK', 'KWKWKWWKWKWK'], // 웃는 눈 ^^
  dead: ['KWKWKWWKWKWK', 'KWWKWWWWKWWK', 'KWKWKWWKWKWK'],  // X X 눈
};
const NOSE = 'KWPWWPPWWPWK';
const NOSE_TEAR = 'KWBWWPPWWBWK'; // 볼에 눈물 한 방울
const MOUTH = {
  normal: 'KWWWWKKWWWWK',
  wow: 'KWWWKRRKWWWK',
  happy: 'KWWWKRRKWWWK',
  dead: 'KWWWKKKKWWWK',
  sad: 'KWWWWKKWWWWK',
};
// 시무룩하면 귀가 양옆으로 축 처짐
const EARS_SAD = [
  '............',
  'KK........KK',
  'KWPK....KPWK',
  '.KWPK..KPWK.',
  '..KWK..KWK..',
];
EYES.sad = ['KWWWKWWKWWWK', 'KWKWWWWWWKWK', 'KWWKWWWWKWWK']; // 안쪽이 올라간 눈썹 + 처진 눈
const BODY = ['.KWWWWWWWWK.', 'KSWWWWWWWWSK', 'KWKWWWWWWKWK', '.KWWWWWWWWK.', '..KKK..KKK..'];
const rabbit = (eyes, mouth = 'normal', ears = EARS, nose = NOSE) => [...ears, TOP, ...EYES[eyes], nose, MOUTH[mouth], ...BODY];
SPRITES.rabbit = rabbit('normal');
SPRITES.rabbitBlink = rabbit('blink');
// 아슬아슬하게 스칠 때: 세로로 긴 점 눈, 양 볼 홍조, 세로로 긴 동그란 입을 벌리고 깜짝
SPRITES.rabbitWow = [
  ...EARS, TOP,
  'KWWWWWWWWWWK',
  'KWWKWWWWKWWK',  // 눈 (세로 2칸)
  'KWWKWWWWKWWK',
  'KWPWWKKWWPWK',  // 볼 홍조(기본 표정과 같은 자리) + 입 위
  'KWWWKRRKWWWK',  // 벌린 입
  '.KWWKRRKWWK.',
  'KSWWWKKWWWSK',  // 입 아래
  ...BODY.slice(2),
];
SPRITES.rabbitHappy = rabbit('happy', 'happy');
SPRITES.rabbitDead = rabbit('dead', 'dead');
SPRITES.rabbitSad = rabbit('sad', 'sad', EARS_SAD, NOSE_TEAR);

// ---------- 근육 토끼: 보디빌딩 포즈 3가지 (벌크업할 때 하나를 골라 보여 줌) ----------
// 참고 그림을 칸 단위로 옮겨 찍은 도트 (약 40x52 칸, 보통 토끼와 같은 칸당 2px)
//  1) 프론트 더블 바이셉스: 양팔을 들어 알통 자랑
//  2) 프론트 랫 스프레드: 손을 허리에 얹고 등 근육(날개)을 활짝
//  3) 사이드 체스트: 옆으로 서서 가슴을 내밀고, 앞팔을 굽혀 가슴 앞에서 주먹을 맞잡음
// 눈은 이글이글 불꽃. 근육 음영용 회색 3단계와 불꽃 색을 팔레트에 더함
Object.assign(PAL, {
  L: '#dcdcdc', // 밝은 회색 (근육 음영)
  M: '#b4b4b4', // 회색
  A: '#84848a', // 진한 회색
  F: '#8c1414', // 불꽃 테두리 (검붉은색)
  J: '#f99a3e', // 불꽃 주황 / 발
  Q: '#ffd23c', // 불꽃 노랑
});
const BUFF_EYES = { buffBiceps: [[16.9, 8], [25.6, 7]], buffLats: [[16, 8], [24.8, 8]], buffChest: [[10.3, 7], [19, 8]] }; // 눈 불꽃의 가운데 x, 맨 위 y (칸)
SPRITES.buffBiceps = [
  '................KKK.....KKK................',
  '...............KKKKK...KKKKK...............',
  '...............KWPPK...KPPWK...............',
  '...............KWPPK...KPPWK...............',
  '...............KWPPK...KPPWK...............',
  '...............KKWWK...KWKKK...............',
  '................KWWKKKKKWKK................',
  '...............KKWWWWWWWWFK................',
  '..............KFFFWWWWWWFFFK...............',
  '..............KFFJFWWWWWFJFFK..............',
  '.....KKKKK....KJQQJWWWWFJQQFK....KKKKK.....',
  '....KWWWWLK...KFWWJWWWWFQWQFK...KWWWWWK....',
  '...KWWWWWWK...KWFFWWKKKWFFFWK...KWWWWWWK...',
  '..KWWWKMMKK...KWWWWWKPKWWWWWK...KKMLKWWKK..',
  '..KWWWKKK.....KWWWWWWWWWWWWWK....KKKKWWWK..',
  '.KWWWWK.......KLWWWWWWWWWWWMK.......KWWWLK.',
  '.KWWWWKKKKKKKKKKWWWWWWWWWWWKK.KKKKKKKWWWWK.',
  'KWWWWWKKWKWWWKWMKKWWWWWWWKKWLKWWWKWKKWWWWWK',
  'KWWWWKWWWWAWAWWWWWKKWWWKKWWWWWWWAWWWKKWWWWK',
  'KWWMAWWWWWWWWWWWWWWWKKKWWWWWWWWWWWWWWWAWWLK',
  '.KWWWWWMMMWMWWWWWWWWWKWWWWWWWWWMWMMMWWWWWK.',
  '.KKMWWWWWWWKMWWWWWWWWKWWWWWWWWMKWWWWWWWMKK.',
  '..KKKMWWWWMKKMWWWWWWWKWWWWWWWMKKMWWWMMKKK..',
  '....KKKMMMKMKKMAWWWWMKMWWWWAMKMMKMMMKKK....',
  '.......KKKKMMKKMMMMMKKKMMMMMKMMMKKKK.......',
  '..........KKMMMKKKKKWMLKKKKKMMMKK..........',
  '...........KMMMWMWWWWAWWWWAWMMKK...........',
  '............KMWMWAWWWAWWWAWMWKK............',
  '.............KMWWAMMMMMMMMWLKK.............',
  '..............KWLAWWWAWWWAWWK..............',
  '...............KWAAWWAWWAWWK...............',
  '...............KWWMMMMMMMWLK...............',
  '...............KKWMWWAWWAWKK...............',
  '..............KWWKKWWMWWKKWKK..............',
  '.............KWWWWKKKKKKKWWWWK.............',
  '............KWWWWWKKKKKKWWWWWWK............',
  '...........KKWWMWWMKKKKKMWWAWWK............',
  '...........KWWAWWMWWKKKWMWWWAWWK...........',
  '...........KWWWWWMWMKKKWWWWWKWWK...........',
  '...........KWWWWWMWKK.KKWMWWKMWK...........',
  '...........KKWKWWMKK...KKMWWKWK............',
  '...........KWWLWKKK.....KKWWWWK............',
  '...........KKMWKKK.......KKWWMKK...........',
  '...........KWMWWWK.......KWWWMWK...........',
  '...........KWWWWWK.......KWWWWWK...........',
  '...........KKWWWKK.......KKWWWK............',
  '............KWWKK.........KWWWK............',
  '............KWWK..........KKWWK............',
  '...........KKWWK...........KWWKK...........',
  '..........KJJJJK...........KJJJJK..........',
  '..........KJJJJK...........KJJJJK..........',
  '..........KKKKKK...........KKKKKK..........',
];
SPRITES.buffLats = [
  '...............KKK.....KKK..............',
  '..............KKKKK....KKK..............',
  '..............KWPPK...KPPWK.............',
  '..............KWPPK...KPPWK.............',
  '..............KWPPK...KPPWK.............',
  '..............KKKWK...KWKKK.............',
  '...............KKWKKKKKWKK..............',
  '..............KKWWWWWWWWWK..............',
  '.............KFFFFWWWWWFFFK.............',
  '.............KFJJFWWWWWFJJFK............',
  '.............KJQQJWWWWFJQQJK............',
  '.............KFWWJWWWWWQWWFK............',
  '.............KLFFWLKKKLWFFWK............',
  '.............KWWWWWKPKWWWWWK............',
  '.............KWWWWWWWWWWWWWK............',
  '.............KKWWWWWWWWWWWKK............',
  '.......KKKKKKWKKWWWWWWWWWKKWKKKKK.......',
  '......KWWWWMWWWWKKKWWWKKKWWWWWWWWK......',
  '....KKWWWWWWWWWWWWWKKKWWWWWWWWWWWWKK....',
  '...KWWWWWWWWWWWWWWWWKWWWWWWWWWWWWWMWK...',
  '..KWWWWMMMMWWWWWWWWWKWWWWWWWWMMMMWWWWK..',
  '.KKWWMWWWMKMWWWWWWWWKWWWWWWWWKLWWWMWWKK.',
  '.KWWMWWWWKKKMWMWWWWMKMWWWWMWKKKWWWWMWWK.',
  'KWWWWLWWKKMMKKMMWWMKKKMWWMMKKMKKMWLWWWWK',
  'KWWWWKKKK.KMMKKKKKKMMMKKKKKMMKKKKKKWWWWK',
  'KWWWWWWK...KMMMMMWWWAWWWMMMMMK..KWWWWWWK',
  '.KWWMWWWK...KWMWAWWWKWWWAMWKK..KWWWWWWK.',
  '.KKWWMWWWK.KKKWMAAMMMMMAWWKKK.KKWWMWWKK.',
  '..KKWWWWWWKWWKKWAWWWAWWWWKKWWKKWWWWWKK..',
  '...KKKWWWWWWWWKKAWWWAWWAWKWWWWWWWWWKK...',
  '.....KKKKMWWWWKWWAMMAAMAWKWWWWWKKKK.....',
  '.........KKMWKKKWAWWAWWALKKWWMKK........',
  '..........KKK.KKKAWWMWWKKKKKKK..........',
  '.............KWWKKKKKKKKKWKK............',
  '............KWWWWKKKKKKWWWWKK...........',
  '...........KWWWWWWKKKKKWWWWWK...........',
  '..........KWWWWWWMLKKKWMWAWWWK..........',
  '..........KWWWWWWMWKKKWMWWAWWK..........',
  '..........KWWKWWWMWK.KWMWWWWWK..........',
  '..........KWWKWWWMKK.KKMWWWMWK..........',
  '...........KWWKWWKK...KKWWKWKK..........',
  '...........KWWWWKK.....KKWMWWK..........',
  '...........KKWWKKK.....KKLWMKK..........',
  '...........KWWWWWK.....KWWWMWK..........',
  '...........KWWWWMK.....KWWWWWK..........',
  '...........KKWWMK......KKWWWK...........',
  '............KWWKK.......KKWWK...........',
  '............KWWK.........KWWK...........',
  '...........KKWWK........KWWWK...........',
  '..........KJJJJK.........KJJJK..........',
  '..........KJJJJK........KJJJJK..........',
  '..........KKKKKK.........KKKKK..........',
];
SPRITES.buffChest = [
  '..........KKK.....KK.....',
  '.........KKKKK...KKKK....',
  '.........KWPPK..KPPWK....',
  '.........KWPPK..KPPWK....',
  '.........KWPPK..KPPWK....',
  '.........KKWWK..KWWKK....',
  '..........KWWKKKKWWK.....',
  '.........KFWWWWWWWWK.....',
  '........KFFFWWWWWWFFK....',
  '.......KFFJFWWWWWFFJFK...',
  '.......KFJQJFWWWWJQQJK...',
  '.......KFQWQFWWWWFWWJK...',
  '.......KWFFWWKKKWWFFWK...',
  '.......KWWWWWKPKWWWPWK...',
  '.......KWWWWWWWWWWWWWK...',
  '........KWWWWWWWWWWWKK...',
  '......KKKKWWWWWWWWKKKK...',
  '.....KLWMKKKWKKKKKWWWWK..',
  '....KWWWWWWKWWWWWLWWWWWK.',
  '....KWKWWWKWWWWWWKWWWWWWK',
  '..KKWWKWWWKWWWWWWKLWWWLLK',
  '..KWWWKWWWWWWWWMKKWWWWWK.',
  '.KWWWWMKMKWMMMMMKWWWWMWK.',
  '.KWWKKMKKWWWWWLMKWWWAWWK.',
  'KWWWWKK.KKWWWWAMKWWMWWWK.',
  'KWWMWWKKWWKWWLWKKKWWWWK..',
  'KWWWWWWWKKKKWKKWWWWWWK...',
  '.KMWWMKKLWKKKWWWWWMWWK...',
  '..KKKKKWWWWWWWWMMWWWK....',
  '......KWWWWWWWWWWWMK.....',
  '......KKWWKKKKKKKKK......',
  '.......KKKKWKKKKKK.......',
  '.........KKKWWWWKKK......',
  '........KKWWWWWWWKK......',
  '.......KWWWWWWMWWKK......',
  '......KWWWWWWMWWWKK......',
  '.....KWWWWAAWWWWMKK......',
  '....KWWWMAAWWWMKKK.......',
  '....KWWAWWWWWKKKK........',
  '...KWWMWWWMKKMMK.........',
  '...KWWWWKKKMMMK..........',
  '...KMWMWWWKKMK...........',
  '....KWWWWWWKWWK..........',
  '.....KWWWWWWKWWK.........',
  '......KKWWWWKWWWK........',
  '.......KKWWWKKWWK........',
  '........KKWWWKKLK........',
  '.........KKWWWKKWK.......',
  '.........KKKWWWKWWK......',
  '........KKJJJWKKJJJK.....',
  '........KJJJJJKJJJJK.....',
  '........KKKKKKKKKKKK.....',
];
const POSES = ['buffBiceps', 'buffLats', 'buffChest'];

// 별똥별: 뾰족한 다섯 꼭지 별 (노란 몸, 오른쪽 아래로 주황 그늘, 아래쪽 꼭지 끝은 붉은 주황, 반짝이는 점 둘)
// 도트 그림을 통째로 돌리면 칸이 어긋나 모양이 틀어지므로, 각도마다 별 모양을 새로 찍은 그림을 미리 만들어 둠.
// 별은 72°마다 같은 모양이라 0~72° 를 STAR_FRAMES 장으로 나눔. 그림자는 돌지 않고 늘 오른쪽 아래.
const STAR_FRAMES = 12;
const STAR_STEP = (Math.PI * 2) / 5;
function makeStar(a) {
  const G = 17, C = G / 2, R = 6.9, r = R * 0.56; // 통통한 별
  const pts = [];
  for (let k = 0; k < 10; k++) {
    const ang = a - Math.PI / 2 + (k * Math.PI) / 5, rad = k % 2 ? r : R;
    pts.push([Math.cos(ang) * rad, Math.sin(ang) * rad]);
  }
  const inside = (X, Y) => {
    let c = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i], [xj, yj] = pts[j];
      if ((yi > Y) !== (yj > Y) && X < ((xj - xi) * (Y - yi)) / (yj - yi) + xi) c = !c;
    }
    return c;
  };
  const g = Array.from({ length: G }, () => Array(G).fill('.'));
  for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) {
    const X = x + 0.5 - C, Y = y + 0.5 - C; // 가운데 칸이 정중앙 → 좌우 대칭
    // 칸을 4x4 로 나눠 별이 40% 이상 덮으면 칠함 (꼭지 끝이 살짝 뭉툭해져 귀여운 모양)
    let cover = 0;
    for (let sy = 0; sy < 4; sy++) for (let sx = 0; sx < 4; sx++) if (inside(x + (sx + 0.5) / 4 - C, y + (sy + 0.5) / 4 - C)) cover++;
    if (cover >= 7) g[y][x] = 'Q';
  }
  // 색: 아래쪽 가장자리는 주황, 왼쪽 위 가장자리는 밝은 노랑 (빛은 늘 왼쪽 위에서)
  const on = (x, y) => g[y]?.[x] && g[y][x] !== '.';
  const shade = g.map((row) => row.slice());
  for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) {
    if (!on(x, y)) continue;
    if (!on(x, y + 1) || (!on(x, y + 2) && y + 0.5 - C > R * 0.35)) shade[y][x] = 'J';
    else if (!on(x, y - 1) || !on(x - 1, y)) shade[y][x] = 'Y';
  }
  for (let y = 0; y < G; y++) g[y] = shade[y];
  // 가운데 반짝이는 + (빛 반사라 별이 돌아도 똑바로)
  const m = Math.floor(C);
  for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) g[m + dy][m + dx] = 'W';
  // 테두리
  const out = g.map((row) => row.slice());
  for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) {
    if (g[y][x] !== '.') continue;
    if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => g[y + dy]?.[x + dx] && g[y + dy][x + dx] !== '.')) out[y][x] = 'K';
  }
  return out.map((row) => row.join(''));
}
for (let i = 0; i < STAR_FRAMES; i++) SPRITES['star' + i] = makeStar((i * STAR_STEP) / STAR_FRAMES);
const starFrame = (spin) => 'star' + (Math.floor(((((spin % STAR_STEP) + STAR_STEP) % STAR_STEP) / STAR_STEP) * STAR_FRAMES) % STAR_FRAMES);

// 발밑 불꽃 (참고 그림을 칸 단위로 옮긴 뒤 위아래를 뒤집음: 위가 넓은 밑동, 아래가 뾰족한 끝)
//  X 붉은 주황, H 주황, Z 노랑, V 연노랑(가장 뜨거운 속)
Object.assign(PAL, { X: '#fc3c0c', H: '#fc9c0c', Z: '#fce43c', V: '#fcf49c' });
SPRITES.footFlame = [
  '........X.....',
  '.......XX.....',
  '......XXX.....',
  '.....XXXX.....',
  '.....XXHX.....',
  '....XXHHXX....',
  '...XXXHHXX....',
  '..XHXXHHXXX...',
  '..XHHXHZXXXX..',
  '.XXZHHHZHXXX..',
  '.XHZHHZZHHXXX.',
  'XXHZZZZZZHHXXX',
  'XXHZZZZZVZHHXX',
  'XXHHZVZZVZHHXX',
  '.XXHHVVVVZHHX.',
  '.XXXHZVVZHHXX.',
  '..XXHZVVHHXX..',
  '...XXZVVZXX...',
  '....XZVVVX....',
].reverse();
SPRITES.footFlameM = SPRITES.footFlame.map((r) => [...r].reverse().join('')); // 좌우 뒤집은 것 (일렁임용)

// 운석: 회색 바윗덩어리 (분화구는 밝은 테두리로 살짝) + 바위를 감싸고 타오르는 불길
//  a 밝은 바위(왼쪽 위 빛), b 바위, c 그늘, d 분화구 속, r 불꽃 바깥 빨강
Object.assign(PAL, { a: '#b8acae', b: '#8c8183', c: '#685f61', d: '#4b4446', r: '#d81c14' });
const ROCK = [
  '....KKKKKK....',
  '..KKaabbbbKK..',
  '.KaaabbaaabbK.',
  '.KabbbbaddabK.',
  'KaabbbbaddabbK',
  'KabbbbbbaabbbK',
  'KabbbbbbbbbbcK',
  'KbaabbbbbbbbcK',
  'KadddabbbaabcK',
  'KbadabbbbaddcK',
  '.KbaabbbbbacK.',
  '..KccbcccccK..',
  '....KKKKKK....',
];
SPRITES.meteorRock = ROCK;

// 불길: 정해진 그림 대신 매 순간 모양을 새로 계산해서 진짜 불처럼 일렁이게 함
//  바위 윗면에서 위로 갈수록 식는 '열기'를 칸마다 구하고, 열기에 따라 연노랑 → 노랑 → 주황 → 붉은 주황 → 빨강
//  불꽃 혀(긴 불길) 서너 갈래가 저마다 다른 박자로 늘었다 줄었다 하고, 위로 갈수록 좌우로 너울거림
const MG_W = 30, MG_H = 40;               // 운석 한 장 칸 크기 (불길 + 바위)
const M_CX = 15, M_CY = 33.5, M_R = 6.6;  // 바위 가운데와 반지름 (칸)
const fireHash = (a, b, c) => { const v = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return v - Math.floor(v); };
const FIRE_COLS = [[0.86, 'V'], [0.7, 'Z'], [0.48, 'H'], [0.24, 'X'], [0.03, 'r']];
function makeTongues() {
  // 가운데 긴 불길 하나 + 양옆 짧은 불길 두세 개 (운석마다 조금씩 다르게)
  const t = [{ x0: M_CX + rand(-1.5, 1.5), w: rand(2.6, 3.4), len: rand(15, 20), sp: rand(7, 10), ph: rand(0, 6) }];
  t.push({ x0: M_CX - rand(4.5, 6.5), w: rand(1.6, 2.2), len: rand(9, 14), sp: rand(9, 13), ph: rand(0, 6) });
  t.push({ x0: M_CX + rand(4.5, 6.5), w: rand(1.6, 2.2), len: rand(9, 14), sp: rand(9, 13), ph: rand(0, 6) });
  if (Math.random() < 0.6) t.push({ x0: M_CX + rand(-6, 6), w: 1.4, len: rand(6, 10), sp: rand(12, 16), ph: rand(0, 6) });
  return t;
}

// 찹쌀떡
SPRITES.cake = [
  '..KKKK..',
  '.KWWWWK.',
  'KWWWWPWK',
  'KWWWWWWK',
  'KSWWWWSK',
  '.KKKKKK.',
];

const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// 소수 배율로 그릴 때 도트 사이 틈이 생기지 않게, 작은 캔버스에 그린 뒤 통째로 늘림
const spriteCanvas = document.createElement('canvas');
function drawSpriteScaled(ctx, name, x, y, w, h, swap) {
  const rows = SPRITES[name];
  spriteCanvas.width = rows[0].length;
  spriteCanvas.height = rows.length;
  const sc = spriteCanvas.getContext('2d');
  sc.clearRect(0, 0, spriteCanvas.width, spriteCanvas.height);
  drawSprite(sc, name, 0, 0, 1, swap);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(spriteCanvas, Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

// 회전해서 그릴 때: 칸마다 fillRect 를 돌리면 도트 사이가 벌어져 보이므로, 한 장으로 그린 뒤 통째로 돌림
function drawSpriteRotated(ctx, name, cx, cy, scale, angle) {
  const rows = SPRITES[name];
  const w = rows[0].length * scale, h = rows.length * scale;
  ctx.save();
  ctx.translate(Math.round(cx), Math.round(cy));
  ctx.rotate(angle);
  drawSpriteScaled(ctx, name, -w / 2, -h / 2, w, h);
  ctx.restore();
}

// 불타는 운석 한 개 그리기: 작은 캔버스에 칸 단위로 불길과 바위를 찍은 뒤 통째로 늘림
//  t: 시간, sc: 배율, lean: 날아오는 방향 반대로 불길이 쏠리는 정도
const meteorCanvas = document.createElement('canvas');
function drawFireMeteor(ctx, m, t, sc, lean) {
  meteorCanvas.width = MG_W; meteorCanvas.height = MG_H;
  const mc = meteorCanvas.getContext('2d');
  mc.clearRect(0, 0, MG_W, MG_H);
  const fr = Math.floor(t * 14);
  for (let y = 0; y < MG_H; y++) {
    const Y = y + 0.5;
    const up = Math.max(0, M_CY - Y);
    for (let x = 0; x < MG_W; x++) {
      const X = x + 0.5;
      // 위로 갈수록 좌우로 너울거리고, 날아오는 반대쪽으로 쏠림
      const xw = X + Math.sin(Y * 0.55 - t * 11 + m.seed) * Math.min(2.6, up * 0.17) + lean * up;
      const dx = xw - M_CX, ax = Math.abs(dx);
      // 불길 전체 모양: 바위를 둥글게 감싼 뒤 위로 갈수록 좁아지는 불꽃 모양 (옆으로 일자로 퍼지지 않게)
      if (ax > M_R + 2.4 - Math.max(0, up - 3) * 0.3) continue;
      // 이 줄의 불길 시작점: 바위 위는 바위 윗면, 바위 바깥은 바깥으로 갈수록 높아지는 둥근 어깨
      const rim = M_R + 0.7;
      const top = ax <= rim ? M_CY - 1 - Math.sqrt(rim * rim - dx * dx) : M_CY - 1 - (ax - rim) * 2.4;
      const d = top - Y;                                                       // 시작점에서 떨어진 높이
      if (d < -0.6) continue;
      let L = 3.6 + (M_R - ax) * 0.5;                                          // 바위를 감싸는 기본 불길
      for (const g of m.tongues) L += g.len * Math.exp(-(((xw - g.x0) / g.w) ** 2)) * (0.65 + 0.35 * Math.sin(t * g.sp + g.ph));
      const heat = 1 - d / L + (fireHash(x, y, fr + m.seed * 10) - 0.5) * 0.12;
      const col = FIRE_COLS.find(([h]) => heat > h);
      if (!col) continue;
      mc.fillStyle = PAL[col[1]];
      mc.fillRect(x, y, 1, 1);
    }
  }
  drawSprite(mc, 'meteorRock', M_CX - 7, M_CY - 6.5, 1);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(meteorCanvas, Math.round(m.x - M_CX * sc), Math.round(m.y - M_CY * sc), Math.round(MG_W * sc), Math.round(MG_H * sc));
}

// 기울여 그릴 때: 회전 대신 줄마다 몇 칸씩 밀어서 도트가 깨지지 않게 함 (lean: -1 ~ 1, 위쪽일수록 더 밀림)
function drawSpriteLean(ctx, name, x, y, scale, lean) {
  const rows = SPRITES[name];
  const n = rows.length;
  for (let r = 0; r < n; r++) {
    const dx = Math.round((lean * 2 * (n - 1 - r)) / (n - 1)) * scale;
    for (let c = 0; c < rows[r].length; c++) {
      const ch = rows[r][c];
      if (ch === '.') continue;
      ctx.fillStyle = PAL[ch];
      ctx.fillRect(Math.round(x) + dx + c * scale, Math.round(y) + r * scale, scale, scale);
    }
  }
}

// ---------- 하늘 색 (고도에 따라 낮 하늘 → 노을 → 밤 → 우주 → 우주 끝) ----------
const SKY = [
  [0, '#4a8fe0', '#a8dcff'],
  [900, '#33408f', '#e08f9a'],
  [2000, '#0e1236', '#2b2b6a'],
  [3500, '#05040e', '#140b2c'],
  [5000, '#170026', '#46104e'],
];
const hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => {
  const A = hexRgb(a), B = hexRgb(b);
  return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',')})`;
};
const mixRgb = (a, b, t) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(',')})`;
function skyAt(alt) {
  let i = 0;
  while (i < SKY.length - 2 && alt > SKY[i + 1][0]) i++;
  const [a0, t0, b0] = SKY[i], [a1, t1, b1] = SKY[i + 1];
  const t = clamp((alt - a0) / (a1 - a0), 0, 1);
  return [mix(t0, t1, t), mix(b0, b1, t)];
}

// 별 (깊이에 따라 흐르는 빠르기가 다름)
const STARS = Array.from({ length: 50 }, () => ({ x: Math.floor(rand(0, W)), y: rand(0, H), d: rand(0.05, 0.35), ph: rand(0, 6), big: Math.random() < 0.2 }));

export function createDodge(canvas, { onScore, onGameOver }) {
  const ctx = canvas.getContext('2d');
  let s, raf, last;
  let keys = {};
  const presses = new Map(); // 누르고 있는 손가락: 번호 → -1(왼쪽) / 1(오른쪽)

  function reset() {
    s = {
      x: W / 2, vx: 0, dir: 0,
      time: 0, bonus: 0, score: 0,
      alt: 0, climb: 0,                 // 고도, 올라가는 빠르기
      meteors: [], warns: [], cakes: [], items: [], fx: [], bg: [], lines: [],
      shield: false, invuln: 0, shieldsGot: 0, shieldsUsed: 0, // 보호막 (별 아이템): 한 번 막아 줌
      spawn: 1.2, cakeT: 2, bgT: 0,
      state: 'play', deadT: 0,          // play | dead | over
      wow: 0, happy: 0, sad: 0, shake: 0,
      cakeCount: 0, fever: 0, grow: 0, pose: POSES[0],
      cakesGot: 0, nears: 0, smashed: 0, bulks: 0,
      moonDone: false,
    };
  }

  // ---------- 조작: 화면 왼쪽 절반을 누르면 왼쪽, 오른쪽 절반은 오른쪽 ----------
  const sideOf = (e) => {
    const r = canvas.getBoundingClientRect();
    return e.clientX - r.left < r.width / 2 ? -1 : 1;
  };
  function onDown(e) {
    e.preventDefault();
    unlockSound();
    presses.delete(e.pointerId);
    presses.set(e.pointerId, sideOf(e)); // 가장 최근에 누른 쪽이 우선
    canvas.setPointerCapture?.(e.pointerId);
  }
  function onMove(e) { if (presses.has(e.pointerId)) presses.set(e.pointerId, sideOf(e)); }
  function onUp(e) { presses.delete(e.pointerId); }
  function onKey(e) { keys[e.key] = e.type === 'keydown'; }

  function inputDir() {
    const k = (keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0);
    if (k) return k;
    let d = 0;
    for (const v of presses.values()) d = v;
    return d;
  }

  // ---------- 효과 ----------
  function pop(x, y, text, color, big) { s.fx.push({ type: 'text', x, y, text, color, big, t: big ? 1.2 : 0.8 }); }
  function burst(x, y, n, speed, colors) {
    for (let i = 0; i < n; i++) {
      const a = rand(0, Math.PI * 2);
      const v = rand(speed * 0.4, speed);
      s.fx.push({ type: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 200, t: rand(0.3, 0.6), color: colors[i % colors.length] });
    }
  }

  // 근육 토끼 한 칸 크기 (커지는 중에는 1 → 2 로 늘어남)
  const buffUnit = () => 1 + (BUFF_SC - 1) * s.grow;
  const buffSize = () => {
    const rows = SPRITES[s.pose], u = buffUnit();
    return { w: rows[0].length * u, h: rows.length * u, u };
  };

  // 토끼 크기 (벌크업 중에는 커짐)
  const bodyBox = () => {
    if (s.fever > 0) {
      const { w, h, u } = buffSize();
      const body = h - 8 * u; // 귀는 빼고
      return { x: s.x - w / 2 + 3 * u, y: FEET - body, w: w - 6 * u, h: body };
    }
    return { x: s.x - 9, y: FEET - 21, w: 18, h: 21 }; // 귀는 빼고 머리부터 발까지
  };

  // ---------- 별똥별: 화면 위에서 바로 떨어짐 ----------
  function spawnMeteor(lv) {
    const big = s.time > 15 && Math.random() < 0.12 + lv * 0.15;
    const size = big ? 3 : 2;
    const vy = rand(80, 110) + lv * 120;
    const vx = rand(-1, 1) * lv * 35;
    const y = -20;
    let x = rand(10, W - 10);
    // 가끔은 토끼 쪽을 노리고 떨어짐 (갈수록 자주)
    if (Math.random() < 0.2 + lv * 0.3) x = s.x + rand(-24, 24) - vx * ((FEET - 14 - y) / vy);
    x = clamp(x, 8, W - 8);
    // spin: 지금 각도, vr: 빙글빙글 도는 빠르기(방향은 무작위)
    const vr = rand(3, 6) * (Math.random() < 0.5 ? -1 : 1);
    s.meteors.push({ x, y, vx, vy, size, r: size * 3, spin: rand(0, Math.PI * 2), vr, seed: rand(0, 6), tongues: makeTongues() }); // 예고 없이 바로 떨어짐
  }

  function startFever() {
    s.fever = FEVER_TIME;
    s.pose = POSES[Math.floor(Math.random() * POSES.length)];
    s.sad = 0;
    s.cakeCount = 0;
    s.bulks++;
    s.shake = 0.3;
    pop(W / 2, 120, '벌크업!', PAL.O, true);
    burst(s.x, FEET - 20, 18, 140, [PAL.Y, PAL.O, PAL.W]);
    sfx.powerUp();
    buzz([60, 40, 60]);
  }

  // ---------- 배경 소품 (구름, 달, 행성, 성운) ----------
  function spawnBg() {
    const a = s.alt;
    if (a < 1600 && Math.random() < 0.8) {
      s.bg.push({ kind: 'cloud', x: rand(-10, W + 10), y: -30, d: rand(0.6, 1.1), w: rand(16, 30) });
    }
    if (a > 900 && !s.moonDone) {
      s.moonDone = true;
      s.bg.push({ kind: 'moon', x: rand(40, W - 40), y: -50, d: 0.25 });
    }
    if (a > 1800 && Math.random() < 0.25) {
      const cols = ['#e07a5f', '#81b29a', '#f2cc8f', '#9d8df1', '#5fb8e0'];
      s.bg.push({ kind: 'planet', x: rand(10, W - 10), y: -40, d: rand(0.2, 0.4), r: Math.floor(rand(6, 14)), c: cols[Math.floor(rand(0, cols.length))], ring: Math.random() < 0.5 });
    }
    if (a > 3200 && Math.random() < 0.35) {
      s.bg.push({ kind: 'nebula', x: rand(0, W), y: -50, d: rand(0.15, 0.3), hue: Math.floor(rand(260, 340)) });
    }
  }

  function update(dt) {
    if (s.state === 'play') s.time += dt;
    s.shake = Math.max(0, s.shake - dt);
    s.wow = Math.max(0, s.wow - dt);
    s.happy = Math.max(0, s.happy - dt);
    s.sad = Math.max(0, s.sad - dt);
    s.invuln = Math.max(0, s.invuln - dt);
    const lv = Math.min(s.time / 60, 1); // 1분에 걸쳐 점점 어려워짐

    // 올라가기
    const target = s.state === 'play' ? 55 + lv * 85 + (s.fever > 0 ? 60 : 0) : 0;
    s.climb += (target - s.climb) * Math.min(1, dt * (s.state === 'play' ? 2 : 3));
    s.alt += s.climb * dt;
    const scroll = s.climb * dt;

    // 효과 움직이기
    for (const e of s.fx) {
      e.t -= dt;
      if (e.type === 'spark') { e.x += e.vx * dt; e.y += e.vy * dt; e.vy += e.g * dt; }
      else if (e.type === 'text') e.y -= (e.big ? 10 : 20) * dt;
    }
    s.fx = s.fx.filter((e) => e.t > 0);

    // 배경 흘려보내기
    for (const st of STARS) { st.y += scroll * st.d; if (st.y > H) { st.y -= H; st.x = Math.floor(rand(0, W)); } }
    s.bgT -= dt;
    if (s.bgT <= 0) { s.bgT = rand(0.8, 1.6); spawnBg(); }
    for (const b of s.bg) b.y += scroll * b.d;
    s.bg = s.bg.filter((b) => b.y < H + 60);
    // 빨리 올라가는 느낌을 주는 바람 줄
    if (s.climb > 20 && Math.random() < dt * 8) s.lines.push({ x: Math.floor(rand(0, W)), y: -20, len: Math.floor(rand(8, 20)) });
    for (const l of s.lines) l.y += s.climb * 3 * dt;
    s.lines = s.lines.filter((l) => l.y < H);

    if (s.state === 'dead') {
      s.deadT += dt;
      if (s.deadT > 1.4) return finish();
    }

    if (s.state === 'play') {
      // 토끼 이동 (부드럽게 빨라지고 멈춤)
      s.dir = inputDir();
      const maxV = s.fever > 0 ? 160 : MAX_V;
      s.vx += (s.dir * maxV - s.vx) * Math.min(1, dt * 14);
      const half = s.fever > 0 ? buffSize().w / 2 - buffUnit() : RW / 2;
      s.x = clamp(s.x + s.vx * dt, half + 2, W - half - 2);

      // 벌크업 시간
      if (s.fever > 0) {
        s.fever -= dt;
        s.grow = Math.min(1, s.grow + dt / 0.3);
        // 불꽃 눈에서 피어오르는 불티
        if (Math.random() < dt * 18) {
          const { w, h, u } = buffSize();
          const [ex, top] = BUFF_EYES[s.pose][Math.random() < 0.5 ? 0 : 1];
          s.fx.push({
            type: 'spark', x: s.x - w / 2 + ex * u + rand(-3, 3), y: FEET - h + top * u - 4,
            vx: rand(-20, 20), vy: -rand(40, 80), g: 40, t: rand(0.25, 0.45), color: Math.random() < 0.5 ? PAL.J : PAL.Q,
          });
        }
        if (s.fever < 0.3) s.grow = Math.max(0, s.fever / 0.3);
        if (s.fever <= 0) { s.fever = 0; s.grow = 0; s.sad = SAD_TIME; }
      }

      // 별똥별 떨어뜨리기 (벌크업 중에는 쳐낼 거리가 많게 더 자주)
      s.spawn -= dt;
      if (s.spawn <= 0) {
        s.spawn = (rand(0.55, 0.75) - lv * 0.4) * (s.fever > 0 ? 0.5 : 1);
        spawnMeteor(lv);
      }
      // 떡 (벌크업 중에도 떨어짐 — 벌크업 중에 5개를 또 모으면 벌크업 시간이 처음부터 다시)
      s.cakeT -= dt;
      if (s.cakeT <= 0) {
        s.cakeT = rand(7, 10) / 3; // 처음보다 3배 자주
        // 떡이 떨어질 자리 위쪽에 떡 모양을 먼저 깜빡여 알려 줌
        s.warns.push({ t: 1.0, c: { x: rand(14, W - 14), y: -16, vy: 60, ph: rand(0, 6) } });
        // 보호막 별: 떡이 5번 떨어질 때 1번 꼴 (이미 보호막이 있거나 떨어지는 중이면 안 나옴)
        if (!s.shield && !s.items.length && Math.random() < 0.2) {
          s.items.push({ x: rand(16, W - 16), y: -30, vy: 55, spin: 0, ph: rand(0, 6) });
        }
      }
    }

    for (const w of s.warns) { w.t -= dt; if (w.t <= 0) s.cakes.push(w.c); }
    s.warns = s.warns.filter((w) => w.t > 0);

    const box = bodyBox();
    const hits = (m) => {
      const cx = clamp(m.x, box.x, box.x + box.w), cy = clamp(m.y, box.y, box.y + box.h);
      return (m.x - cx) ** 2 + (m.y - cy) ** 2 < (m.r - 1) ** 2;
    };

    for (const m of s.meteors) {
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      m.spin += dt * m.vr; // 떨어지면서 빙글빙글
      if (m.smashed) { m.vy += 300 * dt; continue; }
      // 불티: 불길 둘레에서 톡톡 튀어 뒤로 흩날림
      if (Math.random() < 0.3) { const k = meteorScale(m); s.fx.push({ type: 'spark', x: m.x + rand(-8, 8) * k, y: m.y - rand(10, 28) * k, vx: rand(-25, 25) - m.vx * 0.3, vy: -m.vy * 0.25 - rand(0, 25), g: 0, t: rand(0.2, 0.45), color: [PAL.r, PAL.X, PAL.H, PAL.Z][Math.floor(rand(0, 4))] }); }
      if (s.state !== 'play') continue;
      if (hits(m)) {
        if (s.fever > 0) { smash(m); continue; }
        if (s.invuln > 0) continue;
        if (s.shield) { breakShield(m); continue; }
        die(m);
        continue;
      }
      // 아슬아슬하게 비켜 감
      if (s.fever <= 0 && !m.near && m.y > FEET - 14 && m.y < FEET && Math.abs(m.x - s.x) < 9 + m.r + 8) {
        m.near = true;
        s.nears++;
        s.bonus += 5;
        s.wow = 0.45;
        pop(s.x, FEET - 44, '아슬아슬! +5', PAL.B);
        sfx.whoosh();
      }
    }
    s.meteors = s.meteors.filter((m) => !m.gone && m.y < H + 30 && m.y > -200 && m.x > -60 && m.x < W + 60);

    // 떡 먹기 (벌크업 중에는 커진 몸 전체로 먹음 — 별똥별 쳐내는 판정과 같은 크기)
    const eats = (c) => {
      if (s.fever > 0) {
        const b = bodyBox();
        return c.x + 8 > b.x && c.x - 8 < b.x + b.w && c.y + 6 > b.y && c.y - 6 < b.y + b.h;
      }
      return Math.abs(c.x - s.x) < 15 && c.y > FEET - 36 && c.y < FEET + 4;
    };
    for (const c of s.cakes) {
      c.y += c.vy * dt;
      if (s.state === 'play' && eats(c)) {
        c.got = true;
        s.cakesGot++;
        s.cakeCount++;
        s.bonus += 20;
        s.happy = 0.6;
        burst(c.x, c.y, 6, 60, [PAL.W, PAL.P, PAL.S]);
        sfx.carrot();
        if (s.cakeCount >= CAKES_NEED) startFever();
        else pop(c.x, FEET - 46, `떡 ${s.cakeCount}/${CAKES_NEED}`, PAL.P);
      }
    }
    s.cakes = s.cakes.filter((c) => !c.got && c.y < H + 20);

    // 보호막 별 줍기
    for (const it of s.items) {
      it.y += it.vy * dt;
      it.spin += dt * 4;
      if (s.state === 'play' && eats(it)) {
        it.got = true;
        s.shield = true;
        s.shieldsGot++;
        s.happy = 0.6;
        pop(it.x, FEET - 50, '보호막!', '#9fe8ff');
        burst(it.x, it.y, 10, 80, [PAL.Y, PAL.W, '#9fe8ff']);
        sfx.barrier();
      }
    }
    s.items = s.items.filter((it) => !it.got && it.y < H + 20);

    if (s.state === 'play') {
      s.score = Math.floor(s.time * 10) + s.bonus;
      onScore(s.score);
    }
  }

  // 근육 토끼가 별똥별을 쳐냄
  function smash(m) {
    m.smashed = true;
    m.vr = (m.x >= s.x ? 1 : -1) * 20; // 쳐내면 훨씬 빠르게 돌며 날아감
    m.vx = (m.x >= s.x ? 1 : -1) * rand(160, 260);
    m.vy = -rand(220, 320);
    s.smashed++;
    const gain = m.size > 2 ? 30 : 20;
    s.bonus += gain;
    s.shake = Math.max(s.shake, 0.1);
    pop(m.x, m.y - 10, `퍽! +${gain}`, PAL.Y);
    burst(m.x, m.y, 8, 110, [PAL.Y, PAL.O, PAL.W]);
    sfx.punch();
  }

  // 보호막이 운석을 막고 깨짐 → 잠깐 무적
  function breakShield(m) {
    s.shield = false;
    s.shieldsUsed++;
    s.invuln = 1.2;
    s.shake = 0.2;
    s.wow = 0.5;
    m.gone = true;
    pop(s.x, FEET - 50, '보호막이 막았어요!', '#9fe8ff');
    burst(m.x, m.y, 14, 130, ['#9fe8ff', PAL.W, PAL.Y, PAL.b]);
    sfx.glass();
    buzz(60);
  }

  function die(m) {
    s.state = 'dead';
    s.deadT = 0;
    s.shake = 0.4;
    m.gone = true;
    burst(s.x, FEET - 16, 16, 120, [PAL.Y, PAL.O, PAL.R, PAL.W]);
    sfx.ko();
    buzz(200);
  }

  function finish() {
    s.state = 'over';
    onGameOver(s.score, {
      quiet: true, // 부딪힐 때 이미 엔딩 소리를 냄
      rows: [
        ['버틴 시간', `${Math.floor(s.time)}초`],
        ['최고 고도', `${Math.floor(s.alt).toLocaleString('ko-KR')}m`],
        ['먹은 떡', `${s.cakesGot}개`],
        ['벌크업', `${s.bulks}번`],
        ['쳐낸 별똥별', `${s.smashed}개`],
        ['아슬아슬', `${s.nears}번`],
        ['보호막으로 막음', `${s.shieldsUsed}번`],
      ],
    });
  }

  // ---------- 그리기 ----------
  function drawSky() {
    const [top, bottom] = skyAt(s.alt);
    const A = top.match(/\d+/g).map(Number), B = bottom.match(/\d+/g).map(Number);
    const n = 10, bh = Math.ceil(H / n);
    for (let i = 0; i < n; i++) { ctx.fillStyle = mixRgb(A, B, i / (n - 1)); ctx.fillRect(-6, i * bh - 6, W + 12, bh + 6); }

    // 별: 높이 올라갈수록 또렷해짐
    const starA = clamp((s.alt - 400) / 900, 0, 1);
    if (starA > 0) {
      ctx.globalAlpha = starA;
      for (const st of STARS) {
        const on = Math.sin(s.time * 3 + st.ph) > -0.3;
        ctx.fillStyle = on ? PAL.W : PAL.S;
        ctx.fillRect(st.x, Math.floor(st.y), 1, st.big && on ? 2 : 1);
      }
      ctx.globalAlpha = 1;
    }

    // 배경 소품
    for (const b of s.bg) {
      const y = Math.round(b.y);
      if (b.kind === 'cloud') {
        ctx.globalAlpha = clamp(1 - (s.alt - 900) / 800, 0, 0.9);
        pixelEllipse(ctx, Math.round(b.x), y, Math.round(b.w), 5, '#ffffff');
        pixelEllipse(ctx, Math.round(b.x - b.w * 0.35), y - 4, Math.round(b.w * 0.45), 5, '#ffffff');
        pixelEllipse(ctx, Math.round(b.x + b.w * 0.3), y - 3, Math.round(b.w * 0.4), 4, '#ffffff');
        ctx.globalAlpha = 1;
      } else if (b.kind === 'moon') {
        pixelEllipse(ctx, Math.round(b.x), y, 22, 22, '#fff3c4');
        pixelEllipse(ctx, Math.round(b.x - 8), y - 6, 5, 5, '#ecdca0');
        pixelEllipse(ctx, Math.round(b.x + 9), y + 7, 6, 4, '#ecdca0');
        pixelEllipse(ctx, Math.round(b.x + 6), y - 10, 3, 3, '#ecdca0');
      } else if (b.kind === 'planet') {
        if (b.ring) { ctx.fillStyle = '#d8c8a0'; ctx.fillRect(Math.round(b.x - b.r * 1.7), y, Math.round(b.r * 3.4), 2); }
        pixelEllipse(ctx, Math.round(b.x), y, b.r, b.r, b.c);
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.fillRect(Math.round(b.x), y - b.r + 2, b.r, b.r * 2 - 3);
        if (b.ring) { ctx.fillStyle = '#d8c8a0'; ctx.fillRect(Math.round(b.x - b.r * 1.7), y + 1, Math.round(b.r * 3.4), 1); }
      } else if (b.kind === 'nebula') {
        ctx.globalAlpha = 0.18;
        pixelEllipse(ctx, Math.round(b.x), y, 34, 14, `hsl(${b.hue},80%,60%)`);
        pixelEllipse(ctx, Math.round(b.x + 12), y - 6, 20, 10, `hsl(${(b.hue + 40) % 360},80%,65%)`);
        ctx.globalAlpha = 1;
      }
    }

    // 바람 줄
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    for (const l of s.lines) ctx.fillRect(l.x, Math.round(l.y), 1, l.len);

    // 출발한 땅 (올라가면 아래로 멀어짐)
    const gy = Math.round(FEET + s.alt);
    if (gy < H) {
      ctx.fillStyle = PAL.E; ctx.fillRect(-6, gy, W + 12, H - gy + 6);
      ctx.fillStyle = PAL.G; ctx.fillRect(-6, gy, W + 12, 2);
      ctx.fillStyle = '#257179';
      for (let i = 0; i < W; i += 8) ctx.fillRect(i + ((i / 8) % 2) * 3, gy + 8, 2, 2);
    }
  }

  // 떡 예고: 떨어질 자리 위쪽에 떡 모양이 깜빡이고, 아래로 작은 화살표
  function drawWarns() {
    for (const w of s.warns) {
      if (Math.floor(w.t * 10) % 2) continue;
      const x = Math.round(w.c.x);
      drawSprite(ctx, 'cake', x - 8, 20, SC);
      ctx.fillStyle = PAL.Y;
      ctx.fillRect(x - 2, 35, 5, 1); ctx.fillRect(x - 1, 36, 3, 1); ctx.fillRect(x, 37, 1, 1);
    }
  }

  // 운석 그림 배율: 작은 운석 1배(바위 14px), 큰 운석 1.5배
  const meteorScale = (m) => (m.size > 2 ? 1.5 : 1);
  function drawMeteor(m) {
    const sc = meteorScale(m);
    if (m.smashed) {
      // 쳐낸 운석은 불꽃이 꺼진 바위만 빙글빙글 날아감
      drawSpriteRotated(ctx, 'meteorRock', m.x, m.y, sc, m.spin);
      return;
    }
    // 불길은 날아오는 방향 반대로 쏠림 (오른쪽으로 오면 왼쪽 위로)
    drawFireMeteor(ctx, m, s.time, sc, clamp(-m.vx / m.vy, -0.6, 0.6));
  }

  // 보호막 아이템: 빙글빙글 도는 노란 별 (반짝반짝)
  function drawItem(it) {
    const sway = Math.round(Math.sin(s.time * 4 + it.ph) * 3);
    if (Math.floor(s.time * 8 + it.ph) % 2) {
      ctx.fillStyle = PAL.W;
      ctx.fillRect(Math.round(it.x + sway - 11), Math.round(it.y - 6), 2, 2);
      ctx.fillRect(Math.round(it.x + sway + 10), Math.round(it.y + 4), 2, 2);
    }
    drawSprite(ctx, starFrame(it.spin), Math.round(it.x + sway - 8.5), Math.round(it.y - 8.5), 1);
  }

  // 토끼를 감싼 보호막 (반짝이는 둥근 막, 별이 둘레를 빙글빙글)
  function drawShield(cx, cy, r) {
    const pulse = Math.round(Math.sin(s.time * 6) * 1);
    const R = r + pulse;
    ctx.globalAlpha = 0.18;
    pixelEllipse(ctx, Math.round(cx), Math.round(cy), R, R, '#9fe8ff');
    ctx.globalAlpha = 0.9;
    // 둘레 테두리 (점선처럼 칸을 찍음)
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      ctx.fillStyle = i % 6 === Math.floor(s.time * 12) % 6 ? PAL.W : '#7fd8ff';
      ctx.fillRect(Math.round(cx + Math.cos(a) * R), Math.round(cy + Math.sin(a) * R), 2, 2);
    }
    // 둘레를 도는 작은 별 둘
    for (let k = 0; k < 2; k++) {
      const a = s.time * 3 + k * Math.PI;
      const x = Math.round(cx + Math.cos(a) * R), y = Math.round(cy + Math.sin(a) * R);
      ctx.fillStyle = PAL.Y;
      ctx.fillRect(x - 1, y - 3, 2, 6); ctx.fillRect(x - 3, y - 1, 6, 2);
      ctx.fillStyle = PAL.W; ctx.fillRect(x - 1, y - 1, 2, 2);
    }
    ctx.globalAlpha = 1;
  }

  function drawCake(c) {
    const sway = Math.round(Math.sin(s.time * 5 + c.ph) * 3);
    // 반짝이는 테두리로 눈에 잘 띄게
    if (Math.floor(s.time * 6) % 2) { ctx.fillStyle = PAL.Y; ctx.fillRect(Math.round(c.x + sway + 8), Math.round(c.y - 8), 2, 2); }
    drawSprite(ctx, 'cake', Math.round(c.x - 8 + sway), Math.round(c.y - 6), SC);
  }

  function drawRabbit() {
    const dead = s.state !== 'play';
    const fall = dead && s.deadT > 0.3 ? (s.deadT - 0.3) ** 2 * 260 : 0;
    const jitter = dead && s.deadT < 0.3 ? Math.round(rand(-2, 2)) : 0;
    const float = dead ? 0 : Math.round(Math.sin(s.time * 5) * 2);
    // 벌크업이 끝나 갈 때는 원래 모습과 번갈아 보임
    const buff = s.fever > 0 && !(s.fever < 1.5 && Math.floor(s.time * 8) % 2);

    if (buff) {
      const { w, h } = buffSize();
      const bw = Math.round(w), bh = Math.round(h);
      const x = Math.round(s.x - bw / 2), y = FEET - bh + float;
      drawFlame(s.x, FEET + float, 1 + s.grow);
      // 불끈 기운
      if (Math.floor(s.time * 10) % 2) {
        ctx.fillStyle = PAL.Y;
        ctx.fillRect(x - 4, y + bh * 0.4, 2, 2); ctx.fillRect(x + bw + 2, y + bh * 0.35, 2, 2);
        ctx.fillRect(x + 2, y + 2, 2, 2); ctx.fillRect(x + bw - 4, y + 4, 2, 2);
      }
      drawSpriteScaled(ctx, s.pose, x, y, bw, bh);
      drawEyeFire(x, y, bw / SPRITES[s.pose][0].length);
      return;
    }

    let name = 'rabbit';
    if (dead) name = 'rabbitDead';
    else if (s.fever > 0 || s.sad > 0) name = 'rabbitSad'; // 벌크업이 풀리면 시무룩
    else if (s.wow > 0) name = 'rabbitWow';
    else if (s.happy > 0) name = 'rabbitHappy';
    else if (s.time % 3 < 0.12) name = 'rabbitBlink';
    const y = Math.round(FEET - RH + float + fall);
    if (!dead) drawFlame(s.x, FEET + float, 1);
    if (dead) {
      // 부딪혀 떨어질 때는 빙글빙글 (한 장으로 그려 돌림)
      drawSpriteRotated(ctx, name, s.x + jitter, y + RH / 2, SC, s.deadT * 6);
    } else {
      // 움직이는 쪽으로 살짝 기울임 (회전 대신 줄을 밀어서 도트가 깨지지 않게)
      drawSpriteLean(ctx, name, Math.round(s.x) - RW / 2, y, SC, clamp(s.vx / MAX_V, -1, 1));
    }
    // 부딪히면 머리 위로 별이 빙글빙글
    if (dead && s.deadT < 0.4) {
      for (let i = 0; i < 3; i++) {
        const a = s.deadT * 8 + (i * Math.PI * 2) / 3;
        ctx.fillStyle = PAL.Y;
        ctx.fillRect(Math.round(s.x + Math.cos(a) * 11) - 1, Math.round(y + 6 + Math.sin(a) * 3) - 1, 3, 3);
      }
    }
  }

  // 벌크업 중: 불꽃 눈 위로 불길 끝이 날름날름 (c: 그림 한 칸의 화면 크기)
  //  BUFF_EYES 는 그림 속 눈 불꽃의 [가운데 x, 맨 위 y] (칸)
  function drawEyeFire(x, y, c) {
    const u = Math.max(1, Math.round(c));
    BUFF_EYES[s.pose].forEach(([ex, top], k) => {
      const f = Math.floor(s.time * 14 + k * 1.5) % 3; // 3단계로 깜빡임
      const px = Math.round(x + ex * c - u / 2), ty = Math.round(y + top * c);
      const sway = f === 1 ? -u : f === 2 ? u : 0;
      // 아래는 넓은 주황, 위로 갈수록 가는 노랑 → 검붉은 끝
      ctx.fillStyle = PAL.J;
      ctx.fillRect(px - u, ty - u, u * 3, u);
      ctx.fillStyle = PAL.Q;
      ctx.fillRect(px, ty - u, u, u);
      ctx.fillStyle = PAL.J;
      ctx.fillRect(px + sway, ty - u * 2, u, u);
      if (f !== 0) { ctx.fillStyle = PAL.F; ctx.fillRect(px + sway * 2, ty - u * 3, u, u); }
    });
  }

  // 발밑 로켓 불꽃: 참고 그림의 불꽃(14x19칸)을 위아래로 뒤집어 뾰족한 끝이 아래로 (잔불 없이 깔끔하게)
  //  가운데 하나라 자세가 바뀌어도 위치가 어긋나지 않음. 좌우를 번갈아 뒤집어 일렁이게 함
  //  y: 발끝 높이, k: 칸 크기(px) — 보통 토끼 1, 근육 토끼 2
  function drawFlame(cx, y, k) {
    const name = Math.floor(s.time * 10) % 2 ? 'footFlameM' : 'footFlame';
    const rows = SPRITES[name];
    const w = Math.round(rows[0].length * k), h = Math.round(rows.length * k);
    drawSpriteScaled(ctx, name, Math.round(cx - w / 2), y + 1, w, h);
  }

  function drawFx() {
    ctx.textAlign = 'center';
    for (const e of s.fx) {
      if (e.type === 'spark') {
        ctx.fillStyle = e.color;
        ctx.fillRect(Math.round(e.x), Math.round(e.y), 2, 2);
      } else if (e.type === 'text') {
        ctx.globalAlpha = Math.min(1, e.t / 0.3);
        ctx.font = e.big ? '20px Galmuri11, monospace' : '10px Galmuri9, monospace';
        const x = Math.round(e.x), y = Math.round(e.y);
        ctx.fillStyle = PAL.K; ctx.fillText(e.text, x + 1, y + 1);
        if (e.big) { ctx.fillText(e.text, x - 1, y - 1); ctx.fillText(e.text, x + 1, y - 1); ctx.fillText(e.text, x - 1, y + 1); }
        ctx.fillStyle = e.color; ctx.fillText(e.text, x, y);
        ctx.globalAlpha = 1;
      }
    }
  }

  function drawHud() {
    ctx.font = '10px Galmuri9, monospace';
    // 고도
    ctx.textAlign = 'left';
    const altText = `고도 ${Math.floor(s.alt).toLocaleString('ko-KR')}m`;
    ctx.fillStyle = PAL.K; ctx.fillText(altText, 7, 15);
    ctx.fillStyle = PAL.W; ctx.fillText(altText, 6, 14);
    // 보호막이 있으면 고도 아래에 별 표시
    if (s.shield) {
      drawSpriteScaled(ctx, 'star0', 5, 19, 12, 12);
      ctx.fillStyle = PAL.K; ctx.fillText('보호막', 20, 29);
      ctx.fillStyle = '#9fe8ff'; ctx.fillText('보호막', 19, 28);
    }
    // 떡 모은 개수 (벌크업 중에는 남은 시간 막대를 위에, 떡 개수를 그 아래에)
    let cakeY = 7;
    if (s.fever > 0) {
      const bw = 50, gx = W - bw - 6;
      ctx.fillStyle = PAL.K; ctx.fillRect(gx - 1, 7, bw + 2, 7);
      ctx.fillStyle = '#5a2a1a'; ctx.fillRect(gx, 8, bw, 5);
      ctx.fillStyle = Math.floor(s.time * 8) % 2 ? PAL.O : PAL.Y;
      ctx.fillRect(gx, 8, Math.round(bw * (s.fever / FEVER_TIME)), 5);
      cakeY = 17;
    }
    for (let i = 0; i < CAKES_NEED; i++) {
      ctx.globalAlpha = i < s.cakeCount ? 1 : 0.3;
      drawSprite(ctx, 'cake', W - 6 - (CAKES_NEED - i) * 10, cakeY, 1);
    }
    ctx.globalAlpha = 1;
    // 조작 표시 (누르면 밝아짐)
    const arrow = (x, d, on) => {
      ctx.fillStyle = on ? PAL.W : 'rgba(244,244,244,0.3)';
      for (let i = 0; i < 6; i++) ctx.fillRect(d < 0 ? x + i : x + 5 - i, H - 18 - i, 1, i * 2 + 1);
    };
    arrow(12, -1, s.dir < 0);
    arrow(W - 18, 1, s.dir > 0);
    // 처음 몇 초 동안 조작 안내
    if (s.state === 'play' && s.time < 3) {
      ctx.textAlign = 'center';
      ctx.fillStyle = PAL.K; ctx.fillText('왼쪽·오른쪽을 눌러 피하세요', W / 2 + 1, 101);
      ctx.fillStyle = PAL.W; ctx.fillText('왼쪽·오른쪽을 눌러 피하세요', W / 2, 100);
    }
  }

  function draw() {
    ctx.save();
    if (s.shake > 0) ctx.translate(Math.round(rand(-3, 3)), Math.round(rand(-3, 3)));
    drawSky();
    s.cakes.forEach(drawCake);
    s.items.forEach(drawItem);
    // 보호막이 깨진 직후 잠깐은 깜빡깜빡 (무적)
    if (!(s.invuln > 0 && Math.floor(s.time * 14) % 2)) drawRabbit();
    if (s.shield && s.state === 'play') {
      const b = bodyBox();
      drawShield(b.x + b.w / 2, b.y + b.h / 2 - 3, Math.round(Math.max(b.w, b.h) / 2 + 9));
    }
    s.meteors.forEach(drawMeteor);
    drawFx();
    drawWarns();
    ctx.restore();
    drawHud();
  }

  function loop(t) {
    const dt = Math.max(0, Math.min((t - last) / 1000, 0.05)); // 첫 장면은 시각이 살짝 앞설 수 있어 음수가 되지 않게
    last = t;
    if (s.state !== 'over') update(dt);
    draw();
    if (s.state !== 'over') raf = requestAnimationFrame(loop);
  }

  function bind(on) {
    const m = on ? 'addEventListener' : 'removeEventListener';
    canvas[m]('pointerdown', onDown);
    canvas[m]('pointermove', onMove);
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
      keys = {};
      presses.clear();
      onScore(0);
      bind(false); bind(true);
      cancelAnimationFrame(raf);
      last = performance.now();
      raf = requestAnimationFrame(loop);
    },
    stop() { cancelAnimationFrame(raf); bind(false); },
  };
}
