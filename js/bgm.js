// 배경음 (8비트 칩튠): 파일 없이 직접 연주. 메인 화면과 게임마다 곡이 따로 있음
//  - 곡은 16분음표 한 칸씩 적은 악보. 음 이름(C5, F#4, Bb3) = 소리, '.' = 앞 음을 이어서, '-' = 쉼표, '|' = 마디 구분(무시)
//  - 화음은 음 이름을 + 로 이어 씀 (A4+C5+E5)
//  - 드럼: k 킥, s 스네어(박수), h 하이햇. 한 칸에 여러 개면 붙여 씀 (ks = 킥 + 박수)
//  - stab: 엇박에 짧게 끊어 치는 화음 (클럽 음악용, 없어도 됨)
//  - 효과음과 같은 소리 장치(sfx.js)를 쓰고, 볼륨·켜기/끄기는 이 기기에 기억
import { audio } from './sfx.js';

const TRACKS = {
  // 메인 화면: 밝고 경쾌한 C 장조 (C - G - Am - F)
  home: {
    bpm: 132, leadType: 'square', leadVol: 0.07, bassVol: 0.16,
    lead: `E5 . G5 . C6 . . . B5 . G5 . A5 . G5 . | D5 . G5 . B5 . . . A5 . G5 . D5 . . . |
           C5 . E5 . A5 . . . G5 . E5 . C5 . E5 . | F5 . A5 . C6 . A5 . G5 . . . - . . .`,
    bass: `C3 - C3 - G3 - C3 - C3 - C3 - G3 - C3 - | G2 - G2 - D3 - G2 - G2 - G2 - D3 - G2 - |
           A2 - A2 - E3 - A2 - A2 - A2 - E3 - A2 - | F2 - F2 - C3 - F2 - G2 - G2 - D3 - G2 -`,
    drum: `k - h - s - h - k - k h s - h - | k - h - s - h - k - k h s - h - |
           k - h - s - h - k - k h s - h - | k - h - s - h - k - s - s s s s`,
  },
  // 두더지 콩콩: 통통 튀는 F 장조, 짧게 끊어 치는 멜로디
  mole: {
    bpm: 150, leadType: 'square', leadVol: 0.06, bassVol: 0.17, staccato: true,
    lead: `F5 - A5 - C6 - A5 - F5 - A5 - C6 . . . | E5 - G5 - C6 - G5 - E5 - G5 - C6 . . . |
           D5 - F5 - A5 - F5 - D5 - F5 - A5 - G5 - | Bb4 - D5 - F5 - D5 - C5 - E5 - G5 . . .`,
    bass: `F2 - - - C3 - - - F2 - - - C3 - - - | C2 - - - G2 - - - C2 - - - G2 - - - |
           D2 - - - A2 - - - D2 - - - A2 - - - | Bb1 - - - F2 - - - C2 - - - G2 - - -`,
    drum: `k - h - s - h h k - h - s - h h | k - h - s - h h k - h - s - h h |
           k - h - s - h h k - h - s - h h | k - h - s - h h k - s - s s s -`,
  },
  // 도트 격투: 긴박한 A 단조, 쿵쿵 몰아치는 베이스
  fight: {
    bpm: 165, leadType: 'square', leadVol: 0.065, bassVol: 0.17,
    lead: `A4 . . . C5 . E5 . A5 . . . G5 . E5 . | F5 . . . E5 . C5 . A4 . . . C5 . F5 . |
           G5 . . . F5 . D5 . B4 . . . D5 . G5 . | E5 . . . G#5 . B5 . E6 . . . D6 . B5 .`,
    bass: `A2 - A2 - A2 - A2 - A2 - A2 - G2 - A2 - | F2 - F2 - F2 - F2 - F2 - F2 - E2 - F2 - |
           G2 - G2 - G2 - G2 - G2 - G2 - F2 - G2 - | E2 - E2 - E2 - E2 - E2 - E2 - G#2 - B2 -`,
    drum: `k - h k s - h - k - h k s - h s | k - h k s - h - k - h k s - h s |
           k - h k s - h - k - h k s - h s | k - k k s - k - s s s s s - s s`,
  },
  // 펭귄 얼음 점프: 차갑고 반짝이는 G 장조, 세모파 멜로디
  penguin: {
    bpm: 112, leadType: 'triangle', leadVol: 0.16, bassVol: 0.15,
    lead: `B5 . . . D6 . . . G5 . . . B5 . A5 . | G5 . . . B5 . . . E5 . . . G5 . F#5 . |
           E5 . . . G5 . C6 . . . B5 . A5 . G5 . | F#5 . . . A5 . D6 . . . C6 . A5 . F#5 .`,
    bass: `G2 . . . D3 . . . G2 . . . D3 . . . | E2 . . . B2 . . . E2 . . . B2 . . . |
           C2 . . . G2 . . . C2 . . . G2 . . . | D2 . . . A2 . . . D2 . . . A2 . . .`,
    drum: `k - - - h - - - s - - - h - h - | k - - - h - - - s - - - h - h - |
           k - - - h - - - s - - - h - h - | k - - - h - - - s - - - s - s s`,
  },
  // 별똥별 피하기: 별똥별이 빗발치는 전장 (164bpm D 단조, Dm - Bb - C - A)
  //  쉴 새 없이 달리는 베이스, 다급한 네모파 멜로디, 엇박 화음, 몰아치는 북
  //  w = 슈우웅! 별똥별이 머리 위를 스쳐 지나가는 바람 소리 (높은 데서 낮게 쓸고 지나감)
  dodge: {
    bpm: 164, leadType: 'square', leadVol: 0.055, bassVol: 0.17, staccato: true,
    stabType: 'square', stabVol: 0.022,
    lead: `D5 - D5 - A5 . . . G5 - F5 - E5 . F5 . | D5 - D5 - Bb5 . . . A5 - G5 - F5 . G5 . |
           E5 - E5 - C6 . . . Bb5 - A5 - G5 . A5 . | C#6 . . . A5 . . . E5 - F5 - G5 - A5 - |
           A5 . . . F5 . D5 . A5 . . . G5 . F5 . | Bb5 . . . F5 . D5 . Bb5 . . . A5 . G5 . |
           C6 . . . G5 . E5 . C6 . . . D6 . E6 . | F6 . . . E6 . . . C#6 . . . A5 - A5 -`,
    bass: `D2 - D2 D2 D3 - D2 D2 D2 - D2 D2 D3 - D2 D2 | Bb1 - Bb1 Bb1 Bb2 - Bb1 Bb1 Bb1 - Bb1 Bb1 Bb2 - Bb1 Bb1 |
           C2 - C2 C2 C3 - C2 C2 C2 - C2 C2 C3 - C2 C2 | A1 - A1 A1 A2 - A1 A1 A1 - A1 A1 A2 - C#2 E2 |
           D2 - D2 D2 D3 - D2 D2 D2 - D2 D2 D3 - D2 D2 | Bb1 - Bb1 Bb1 Bb2 - Bb1 Bb1 Bb1 - Bb1 Bb1 Bb2 - Bb1 Bb1 |
           C2 - C2 C2 C3 - C2 C2 C2 - C2 C2 C3 - C2 C2 | A1 - A1 A1 A2 - A1 A1 A1 - A1 A1 A2 - A2 A2`,
    stab: `- - D4+F4+A4 - - - D4+F4+A4 - - - D4+F4+A4 - - - D4+F4+A4 - | - - D4+F4+Bb4 - - - D4+F4+Bb4 - - - D4+F4+Bb4 - - - D4+F4+Bb4 - |
           - - E4+G4+C5 - - - E4+G4+C5 - - - E4+G4+C5 - - - E4+G4+C5 - | - - C#4+E4+A4 - - - C#4+E4+A4 - - - C#4+E4+A4 - - - C#4+E4+A4 - |
           - - D4+F4+A4 - - - D4+F4+A4 - - - D4+F4+A4 - - - D4+F4+A4 - | - - D4+F4+Bb4 - - - D4+F4+Bb4 - - - D4+F4+Bb4 - - - D4+F4+Bb4 - |
           - - E4+G4+C5 - - - E4+G4+C5 - - - E4+G4+C5 - - - E4+G4+C5 - | - - C#4+E4+A4 - - - C#4+E4+A4 - - - C#4+E4+A4 - - - C#4+E4+A4 -`,
    drum: `kw - h k s - h - k k h - s - h s | k - h k s - h - kw k h - s - h s |
           k - h k s - h - k k h - s - h s | k - h k s - h - k - s s s s s s |
           kw - h k s - h - k k h - s - h s | k - h k s - h - k k h - sw - h s |
           k - h k s - h - kw k h - s - h s | k - s k s - s k s s s s s s s s`,
  },
  // 월급루팡 피버 타임: 팀장님 기절! 사무실이 클럽으로 (150bpm 쿵쿵 킥, 엇박 하이햇, 펌핑 베이스, 톱니파 리프)
  club: {
    bpm: 150, leadType: 'sawtooth', leadVol: 0.045, bassVol: 0.2, staccato: true,
    stabType: 'square', stabVol: 0.03,
    lead: `A5 - A5 - C6 - A5 - E6 . . - D6 - C6 - | C6 - C6 - A5 - C6 - F6 . . - E6 - C6 - |
           G5 - G5 - C6 - G5 - E6 . . - D6 - C6 - | B5 - B5 - D6 - B5 - G6 . . - F6 - D6 -`,
    bass: `A1 - A2 - A1 - A2 - A1 - A2 - A1 - A2 - | F1 - F2 - F1 - F2 - F1 - F2 - F1 - F2 - |
           C2 - C3 - C2 - C3 - C2 - C3 - C2 - C3 - | G1 - G2 - G1 - G2 - G1 - G2 - G1 - G2 -`,
    stab: `- - A4+C5+E5 - - - A4+C5+E5 - - - A4+C5+E5 - - - A4+C5+E5 - | - - F4+A4+C5 - - - F4+A4+C5 - - - F4+A4+C5 - - - F4+A4+C5 - |
           - - E4+G4+C5 - - - E4+G4+C5 - - - E4+G4+C5 - - - E4+G4+C5 - | - - D4+G4+B4 - - - D4+G4+B4 - - - D4+G4+B4 - - - D4+G4+B4 -`,
    drum: `k - h h ks - h - k - h h ks - h h | k - h h ks - h - k - h h ks - h h |
           k - h h ks - h - k - h h ks - h h | k - h h ks - h - ks - ks - ks s s s`,
  },
  // 펭귄 무지개 질주: 얼음 클럽 (148bpm, B 단조). 높은 음의 반짝이는 세모파 아르페지오 = 차가운 얼음빛,
  // 쿵쿵 킥 · 엇박 하이햇 · 펌핑 베이스 · 엇박 화음은 클럽처럼 신나게
  iceclub: {
    bpm: 148, leadType: 'triangle', leadVol: 0.15, bassVol: 0.2, staccato: true,
    stabType: 'square', stabVol: 0.025,
    lead: `B5 D6 F#6 B6 F#6 D6 B5 D6 F#6 B6 F#6 D6 B5 D6 F#6 D6 | G5 B5 D6 G6 D6 B5 G5 B5 D6 G6 D6 B5 G5 B5 D6 B5 |
           D5 F#5 A5 D6 A5 F#5 D5 F#5 A5 D6 A5 F#5 D5 F#5 A5 F#5 | A5 C#6 E6 A6 E6 C#6 A5 C#6 E6 A6 E6 C#6 A5 C#6 E6 C#6`,
    bass: `B1 - B2 - B1 - B2 - B1 - B2 - B1 - B2 - | G1 - G2 - G1 - G2 - G1 - G2 - G1 - G2 - |
           D2 - D3 - D2 - D3 - D2 - D3 - D2 - D3 - | A1 - A2 - A1 - A2 - A1 - A2 - A1 - A2 -`,
    stab: `- - B4+D5+F#5 - - - B4+D5+F#5 - - - B4+D5+F#5 - - - B4+D5+F#5 - | - - G4+B4+D5 - - - G4+B4+D5 - - - G4+B4+D5 - - - G4+B4+D5 - |
           - - F#4+A4+D5 - - - F#4+A4+D5 - - - F#4+A4+D5 - - - F#4+A4+D5 - | - - E4+A4+C#5 - - - E4+A4+C#5 - - - E4+A4+C#5 - - - E4+A4+C#5 -`,
    drum: `k - h h ks - h - k - h h ks - h h | k - h h ks - h - k - h h ks - h h |
           k - h h ks - h - k - h h ks - h h | k - h h ks - h - ks - ks - ks s s s`,
  },
  // 쿠팡산타: 'We Wish You a Merry Christmas'(옛 캐롤, 저작권 없음), 3박자 왈츠 · G 장조 (한 마디 = 12칸)
  //  G | C | A | D | B | Em | C-D | G (마지막 D 는 다음 바퀴 첫 음으로 이어짐)
  santa: {
    bpm: 150, leadType: 'triangle', leadVol: 0.15, bassVol: 0.15,
    lead: `G5 . . . G5 . A5 . G5 . F#5 . | E5 . . . E5 . . . E5 . . . | A5 . . . A5 . B5 . A5 . G5 . | F#5 . . . D5 . . . D5 . . . |
           B5 . . . B5 . C6 . B5 . A5 . | G5 . . . E5 . . . D5 . D5 . | E5 . . . A5 . . . F#5 . . . | G5 . . . . . . . D5 . . .`,
    bass: `G2 - - - D3 - - - D3 - - - | C3 - - - G2 - - - G2 - - - | A2 - - - E3 - - - E3 - - - | D3 - - - A2 - - - A2 - - - |
           B2 - - - F#3 - - - F#3 - - - | E2 - - - B2 - - - B2 - - - | C3 - - - D3 - - - D3 - - - | G2 - - - D3 - - - D3 - - -`,
    drum: `k - - - h - - - h - - - | k - - - h - - - h - - - | k - - - h - - - h - - - | k - - - h - - - h - h -
           k - - - h - - - h - - - | k - - - h - - - h - - - | k - - - h - - - h - - - | k - - - s - - - s - s s`,
  },
  // 산타 미니건 피버: '징글벨'(옛 캐롤, 저작권 없음) 후렴을 빠르고 신나게, G 장조 + 촘촘한 썰매 방울
  santafever: {
    bpm: 176, leadType: 'square', leadVol: 0.06, bassVol: 0.17, staccato: true,
    stabType: 'square', stabVol: 0.022,
    lead: `B5 . . . B5 . . . B5 . . . . . . . | B5 . . . B5 . . . B5 . . . . . . . |
           B5 . . . D6 . . . G5 . . . . . A5 . | B5 . . . . . . . . . . . . . . . |
           C6 . . . C6 . . . C6 . . . . . C6 . | C6 . . . B5 . . . B5 . . . B5 . B5 . |
           B5 . . . A5 . . . A5 . . . B5 . . . | A5 . . . . . . . D6 . . . . . . .`,
    bass: `G2 . . . D3 . . . G2 . . . D3 . . . | G2 . . . D3 . . . G2 . . . D3 . . . |
           G2 . . . D3 . . . G2 . . . D3 . . . | G2 . . . D3 . . . G2 . . . D3 . . . |
           C3 . . . G2 . . . C3 . . . G2 . . . | G2 . . . D3 . . . G2 . . . D3 . . . |
           D3 . . . A2 . . . D3 . . . A2 . . . | D3 . . . A2 . . . D3 . . . F#2 . . .`,
    stab: `- - G4+B4+D5 - - - G4+B4+D5 - - - G4+B4+D5 - - - G4+B4+D5 - | - - G4+B4+D5 - - - G4+B4+D5 - - - G4+B4+D5 - - - G4+B4+D5 - |
           - - G4+B4+D5 - - - G4+B4+D5 - - - G4+B4+D5 - - - G4+B4+D5 - | - - G4+B4+D5 - - - G4+B4+D5 - - - G4+B4+D5 - - - G4+B4+D5 - |
           - - C5+E5+G5 - - - C5+E5+G5 - - - C5+E5+G5 - - - C5+E5+G5 - | - - G4+B4+D5 - - - G4+B4+D5 - - - G4+B4+D5 - - - G4+B4+D5 - |
           - - D5+F#5+A5 - - - D5+F#5+A5 - - - D5+F#5+A5 - - - D5+F#5+A5 - | - - D5+F#5+A5 - - - D5+F#5+A5 - - - D5+F#5+A5 - - - D5+F#5+A5 -`,
    drum: `k h h h s h h h k h h h s h h h | k h h h s h h h k h h h s h h h |
           k h h h s h h h k h h h s h h h | k h h h s h h h k h h h s h h h |
           k h h h s h h h k h h h s h h h | k h h h s h h h k h h h s h h h |
           k h h h s h h h k h h h s h h h | k h h h s h s h ks - ks - s s s s`,
  },
  // 도트 카트: 신나게 달리는 E 단조 록 (Em - G/B - C - D - B)
  race: {
    bpm: 160, leadType: 'square', leadVol: 0.06, bassVol: 0.17,
    lead: `E5 . G5 . B5 . E6 . D6 . B5 . G5 . A5 . | B5 . . . A5 . G5 . F#5 . G5 . A5 . . . |
           C6 . B5 . A5 . G5 . A5 . B5 . C6 . D6 . | B5 . . . . . G5 . F#5 . . . - . . .`,
    bass: `E2 - E3 - E2 - E3 - E2 - E3 - E2 - E3 - | G2 - G3 - G2 - G3 - B2 - B3 - B2 - B3 - |
           C3 - C4 - C3 - C4 - D3 - D4 - D3 - D4 - | B2 - B3 - B2 - B3 - B2 - B3 - D#3 - F#3 -`,
    drum: `k - h - s - h - k - k - s - h - | k - h - s - h - k - k - s - h - |
           k - h - s - h - k - k - s - h - | k - h - s - h - k - s - s s s s`,
  },
  // 나는야 월급루팡: 살금살금 D 단조, 뚝뚝 끊어 치는 몰래 걸음
  sneak: {
    bpm: 104, leadType: 'square', leadVol: 0.06, bassVol: 0.18, staccato: true,
    lead: `D5 - - F5 - - A5 - G5 - F5 - E5 - - - | D5 - - F5 - - A5 - Bb5 - A5 - G5 - - - |
           G5 - - Bb5 - - D6 - C6 - Bb5 - A5 - - - | A5 - - C#6 - - E6 - D6 - C#6 - A5 - - -`,
    bass: `D3 - - - A2 - - - D3 - - - A2 - - - | D3 - - - A2 - - - D3 - - - A2 - - - |
           G2 - - - D3 - - - G2 - - - D3 - - - | A2 - - - E3 - - - A2 - - - C#3 - - -`,
    drum: `h - - - s - - - h - - - s - h - | h - - - s - - - h - - - s - h - |
           h - - - s - - - h - - - s - h - | h - - - s - - - h - s - s - s -`,
  },
};

const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const freqOf = (name) => {
  const m = /^([A-G])(#|b)?(-?\d)$/.exec(name);
  if (!m) return null;
  const midi = (+m[3] + 1) * 12 + NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  return 440 * 2 ** ((midi - 69) / 12);
};
const tokens = (s) => s.split(/\s+/).filter((t) => t && t !== '|');
// 악보 → [{ step, freqs(화음이면 여러 개), len(칸) }] / 드럼은 [{ step, hit }]
function parseVoice(s) {
  const tk = tokens(s || ''), ev = [];
  tk.forEach((t, i) => {
    if (t === '.' || t === '-') { if (t === '.' && ev.length && ev[ev.length - 1].open) ev[ev.length - 1].len++; else if (ev.length) ev[ev.length - 1].open = false; return; }
    const freqs = t.split('+').map(freqOf);
    if (freqs.every(Boolean)) ev.push({ step: i, freqs, len: 1, open: true });
  });
  return { ev, len: tk.length };
}
function parseDrum(s) {
  const tk = tokens(s), ev = [];
  tk.forEach((t, i) => { for (const hit of t) if ('kshw'.includes(hit)) ev.push({ step: i, hit }); });
  return { ev, len: tk.length };
}
const parsed = {};
for (const [name, tr] of Object.entries(TRACKS)) {
  const lead = parseVoice(tr.lead), bass = parseVoice(tr.bass), stab = parseVoice(tr.stab), pad = parseVoice(tr.pad), drum = parseDrum(tr.drum);
  parsed[name] = { ...tr, leadEv: lead.ev, bassEv: bass.ev, stabEv: stab.ev, padEv: pad.ev, drumEv: drum.ev, steps: Math.max(lead.len, bass.len, stab.len, pad.len, drum.len) };
}

// ---------- 설정 (이 기기에 기억) ----------
const load = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch { return d; } };
let on = load('bgm', 'on') !== 'off';
let vol = parseFloat(load('bgmVol', '0.6'));
if (!Number.isFinite(vol)) vol = 0.6;

// ---------- 연주 ----------
let want = null;      // 지금 틀어야 할 곡
let playing = null;   // 실제로 연주 중인 곡
let timer = null, step = 0, nextT = 0;
let master = null, out = null, noiseBuf = null;

function ensure(ac) {
  if (master) return;
  master = ac.createGain();
  master.gain.value = vol;
  master.connect(ac.destination);
  noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}

// atk: 소리가 커지는 데 걸리는 시간 (pad 는 천천히 차오름)
function note(ac, type, freq, t, dur, v, atk = 0.005) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(v, t + atk);
  g.gain.setValueAtTime(v, t + dur * 0.75);
  g.gain.linearRampToValueAtTime(0, t + dur);
  o.connect(g).connect(out);
  o.start(t); o.stop(t + dur + 0.02);
}
function drum(ac, hit, t, dv = 1) {
  if (hit === 'k') {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    g.gain.setValueAtTime(0.45 * dv, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
    o.connect(g).connect(out); o.start(t); o.stop(t + 0.15);
    return;
  }
  if (hit === 'w') {
    // 슈우웅: 잡음을 높은 소리에서 낮은 소리로 쓸어내리며 커졌다 작아짐 + 희미하게 떨어지는 휘파람
    const len = 0.75;
    const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    src.buffer = noiseBuf;
    f.type = 'bandpass'; f.Q.value = 3;
    f.frequency.setValueAtTime(5000, t); f.frequency.exponentialRampToValueAtTime(350, t + len);
    g.gain.setValueAtTime(0.001, t);
    g.gain.exponentialRampToValueAtTime(0.32 * dv, t + 0.28);
    g.gain.exponentialRampToValueAtTime(0.001, t + len);
    src.connect(f).connect(g).connect(out);
    src.start(t, Math.random() * 0.2, len + 0.02);
    const o = ac.createOscillator(), og = ac.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(2200, t); o.frequency.exponentialRampToValueAtTime(500, t + len);
    og.gain.setValueAtTime(0.001, t);
    og.gain.exponentialRampToValueAtTime(0.025 * dv, t + 0.25);
    og.gain.exponentialRampToValueAtTime(0.001, t + len);
    o.connect(og).connect(out); o.start(t); o.stop(t + len + 0.02);
    return;
  }
  const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  src.buffer = noiseBuf;
  const snare = hit === 's';
  f.type = snare ? 'bandpass' : 'highpass';
  f.frequency.value = snare ? 1800 : 7000;
  const len = snare ? 0.11 : 0.04;
  g.gain.setValueAtTime((snare ? 0.28 : 0.1) * dv, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
  src.connect(f).connect(g).connect(out);
  src.start(t, Math.random() * 0.5, len + 0.02);
}

function schedule() {
  const ac = audio();
  if (!ac || !playing) return;
  const tr = parsed[playing];
  const sd = 60 / tr.bpm / 4; // 16분음표 한 칸 길이(초)
  while (nextT < ac.currentTime + 0.15) {
    for (const e of tr.leadEv) if (e.step === step) for (const f of e.freqs) {
      const d = e.len * sd * (tr.staccato ? 0.55 : 0.95);
      note(ac, tr.leadType || 'square', f, nextT, d, tr.leadVol);
      // 메아리: 몇 칸 뒤에 점점 작게 두 번 더 울림 (넓은 우주에서 울리는 느낌)
      if (tr.echo) for (let k = 1; k <= 2; k++) note(ac, tr.leadType || 'square', f, nextT + tr.echo * k * sd, d, tr.leadVol * (k === 1 ? 0.35 : 0.15));
    }
    for (const e of tr.padEv) if (e.step === step) for (const f of e.freqs) { const d = e.len * sd; note(ac, tr.padType || 'triangle', f, nextT, d, tr.padVol, d * 0.35); }
    for (const e of tr.bassEv) if (e.step === step) for (const f of e.freqs) note(ac, 'triangle', f, nextT, e.len * sd * 0.9, tr.bassVol);
    for (const e of tr.stabEv) if (e.step === step) for (const f of e.freqs) note(ac, tr.stabType || 'square', f, nextT, sd * 0.45, tr.stabVol);
    for (const e of tr.drumEv) if (e.step === step) drum(ac, e.hit, nextT, tr.drumVol ?? 1);
    nextT += sd;
    step = (step + 1) % tr.steps;
  }
}

function startNow() {
  const ac = audio();
  if (!ac || !on || !want || playing === want) return;
  stopNow();
  ensure(ac);
  out = ac.createGain();
  out.gain.value = 1;
  out.connect(master);
  playing = want;
  step = 0;
  nextT = ac.currentTime + 0.05;
  timer = setInterval(schedule, 25);
  schedule();
}
function stopNow(fade = 0.15) {
  clearInterval(timer);
  timer = null;
  const ac = audio();
  if (out && ac) {
    const o = out;
    o.gain.setValueAtTime(o.gain.value, ac.currentTime);
    o.gain.linearRampToValueAtTime(0, ac.currentTime + fade); // 툭 끊기지 않게 줄이며 끔
    setTimeout(() => { try { o.disconnect(); } catch {} }, fade * 1000 + 300);
  }
  out = null;
  playing = null;
}

export const bgm = {
  // 이 곡을 틀어 줘 (소리를 켜기 전이면 기억해 뒀다가 켜지는 순간 틂)
  play(name) { want = name; startNow(); },
  // 잠깐 멈춤 (일시정지·다른 앱으로 넘어감). 다시 play 하면 처음부터
  stop() { stopNow(); },
  // 게임 끝: 이미 예약된 음만 울리고 서서히 작아지며 끝남. 다시 play 할 때까지 조용히 (일시정지 풀림 등으로 다시 켜지지 않게)
  fadeOut(sec = 1.2) { want = null; stopNow(sec); },
  // 화면을 처음 누른 뒤 등 소리를 켤 수 있게 됐을 때
  wake() { startNow(); },
  isOn: () => on,
  setOn(v) {
    on = v;
    try { localStorage.setItem('bgm', v ? 'on' : 'off'); } catch {}
    if (v) startNow(); else stopNow();
  },
  getVol: () => vol,
  setVol(v) {
    vol = v;
    if (master) master.gain.value = v;
    try { localStorage.setItem('bgmVol', String(v)); } catch {}
  },
};
