// 효과음 (파일 없이 직접 소리를 만들어 냄)
let ac = null;
let sfxOut = null; // 효과음 볼륨 (모든 효과음이 이 소리 크기 조절기를 거침)

// 내 정보 화면의 설정: 효과음·진동 켜기/끄기, 효과음 볼륨 (이 기기에 기억)
const pref = (k) => { try { return localStorage.getItem(k) !== 'off'; } catch { return true; } };
const prefNum = (k, d) => { try { const v = parseFloat(localStorage.getItem(k)); return Number.isFinite(v) ? v : d; } catch { return d; } };
let soundOn = pref('sound');
let vibeOn = pref('vibe');
let sfxVol = prefNum('sfxVol', 0.8);
export const getSound = () => soundOn;
export const getVibe = () => vibeOn;
export const getSfxVol = () => sfxVol;
export function setSound(on) { soundOn = on; try { localStorage.setItem('sound', on ? 'on' : 'off'); } catch {} }
export function setVibe(on) { vibeOn = on; try { localStorage.setItem('vibe', on ? 'on' : 'off'); } catch {} }
export function setSfxVol(v) {
  sfxVol = v;
  if (sfxOut) sfxOut.gain.value = v;
  try { localStorage.setItem('sfxVol', String(v)); } catch {}
}

// 배경음(bgm.js)도 같은 소리 장치를 씀. 아직 소리를 켜기 전이면 null
export const audio = () => ac;

// 아이폰은 화면을 누른 순간에만 소리를 켤 수 있어서, 터치할 때마다 깨워 줌
export function unlockSound() {
  try {
    if (!ac) {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      sfxOut = ac.createGain();
      sfxOut.gain.value = sfxVol;
      sfxOut.connect(ac.destination);
    }
    if (ac.state === 'suspended') ac.resume();
  } catch { ac = null; }
}

function tone(type, f1, f2, dur, vol, delay = 0) {
  if (!ac || !soundOn) return;
  const t = ac.currentTime + delay;
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f1, t);
  o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(sfxOut);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function noise(dur, vol, cutoff, delay = 0) {
  if (!ac || !soundOn) return;
  const len = Math.floor(ac.sampleRate * dur);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  const f = ac.createBiquadFilter();
  const g = ac.createGain();
  src.buffer = buf;
  f.type = 'lowpass'; f.frequency.value = cutoff;
  g.gain.value = vol;
  src.connect(f).connect(g).connect(sfxOut);
  src.start(ac.currentTime + delay);
}

export const sfx = {
  // 뿅! (올라갔다 내려가는 삑 소리 + 퍽)
  pyong(gold) {
    noise(0.06, 0.5, 900);
    tone('square', 700, gold ? 2400 : 1700, 0.05, 0.08);
    tone('square', gold ? 2400 : 1700, 500, 0.09, 0.06, 0.05);
    if (gold) tone('triangle', 1568, 2093, 0.12, 0.08, 0.08);
  },
  // 헛손질 (땅 치는 소리)
  miss() {
    noise(0.05, 0.3, 300);
    tone('triangle', 160, 70, 0.07, 0.15);
  },
  // 피버 시작 (땅이 우르릉)
  fever() {
    noise(0.9, 0.7, 140);
    tone('sawtooth', 70, 40, 0.8, 0.12);
    [523, 659, 784, 1047].forEach((f, i) => tone('square', f, f, 0.09, 0.05, 0.1 + i * 0.08));
  },
  // 격투: 휘두르는 소리
  swing() { noise(0.05, 0.12, 2500); },
  // 격투: 주먹 맞음
  punch() {
    noise(0.07, 0.6, 1200);
    tone('square', 220, 90, 0.07, 0.08);
  },
  // 격투: 발차기 맞음 (더 묵직하게)
  kick() {
    noise(0.1, 0.7, 700);
    tone('square', 160, 55, 0.1, 0.1);
  },
  // 격투: 막음
  block() {
    tone('square', 1400, 1100, 0.04, 0.05);
    noise(0.04, 0.25, 3000);
  },
  jump() { tone('square', 300, 600, 0.08, 0.04); },
  // 격투: 바닥에 쓰러짐
  thud() {
    noise(0.12, 0.6, 250);
    tone('triangle', 110, 45, 0.12, 0.15);
  },
  // 격투: 준비, 시작, KO
  ready() { tone('square', 660, 660, 0.08, 0.05); },
  go() { tone('square', 880, 1320, 0.15, 0.06); },
  ko() {
    noise(0.3, 0.6, 400);
    [784, 659, 523, 392].forEach((f, i) => tone('square', f, f * 0.98, 0.12, 0.06, 0.15 + i * 0.12));
  },
  // 펭귄: 폴짝 (뿅 하고 올라가는 소리)
  hop() { tone('square', 420, 900, 0.09, 0.05); },
  // 펭귄: 얼음에 착지 (톡)
  plop() {
    noise(0.04, 0.25, 1800);
    tone('triangle', 520, 380, 0.06, 0.1);
  },
  // 펭귄: 퍼펙트 착지 (반짝)
  perfect() {
    tone('square', 1047, 1047, 0.06, 0.05);
    tone('square', 1568, 1568, 0.1, 0.05, 0.06);
  },
  // 펭귄: 얼음 갈라짐 (빠직)
  crack() { noise(0.05, 0.35, 2600); },
  // 펭귄: 바다에 퐁당
  splash() {
    noise(0.35, 0.6, 600);
    tone('sine', 300, 90, 0.25, 0.12);
  },
  // 토끼: 당근 먹음 (냠)
  carrot() {
    tone('square', 880, 1320, 0.06, 0.05);
    tone('square', 1320, 1760, 0.08, 0.05, 0.06);
  },
  // 토끼: 별똥별이 땅에 떨어짐 (작게 퍽)
  boom() { noise(0.12, 0.18, 500); },
  // 토끼: 아슬아슬하게 피함 (휙)
  whoosh() { noise(0.1, 0.25, 3500); },
  // 월급루팡: 수면총 발사 (쇽!) — 바람이 짧게 스쳐 지나가는 소리 (높은 바람 → 낮게 쓸려 사라짐)
  dart() {
    if (!ac || !soundOn) return;
    const t = ac.currentTime, len = 0.16;
    const n = Math.floor(ac.sampleRate * len);
    const buf = ac.createBuffer(1, n, ac.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    src.buffer = buf;
    f.type = 'bandpass'; f.Q.value = 1.5;
    f.frequency.setValueAtTime(4500, t); f.frequency.exponentialRampToValueAtTime(1200, t + len);
    g.gain.setValueAtTime(0.001, t);
    g.gain.exponentialRampToValueAtTime(0.5, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, t + len);
    src.connect(f).connect(g).connect(sfxOut);
    src.start(t);
  },
  // 월급루팡: 독침이 팀장님 목에 꽂힘 (통!) — 짧고 말랑하게
  dartHit() {
    tone('sine', 520, 180, 0.08, 0.18);
    tone('triangle', 260, 120, 0.06, 0.08, 0.02);
  },
  // 토끼: 벌크업! 빠바밤 빠밤~ (나팔 팡파르: 짧게 짧게 길게, 짧게 길게~)
  powerUp() {
    const B = 0.09; // 짧은 음 한 칸 길이(초)
    // [시작 칸, 길이(칸), 화음]
    // 한 옥타브 낮은 묵직한 나팔 (튜바·트롬본 느낌)
    const hits = [
      [0, 1, [131, 196]], [1, 1, [131, 196]], [2, 3, [196, 262, 330]],   // 빠 바 밤
      [5.5, 1, [220, 294]], [6.5, 6, [262, 330, 392]],                  // 빠 밤~
    ];
    for (const [at, len, fs] of hits) for (const f of fs) {
      // 나팔 소리: 톱니파 + 네모파를 겹침. 긴 음은 끝에서 살짝 더 내려앉아 무겁게
      const end = len > 2 ? f * 0.98 : f;
      tone('sawtooth', f, end, len * B, 0.07, at * B);
      tone('square', f * 1.004, end * 1.004, len * B, 0.035, at * B);
    }
    // 바닥을 받쳐 주는 아주 낮은 음 + 쿵 (점점 커지는 무게감)
    tone('triangle', 65, 65, 0.3, 0.2, 0);
    tone('triangle', 98, 98, 0.35, 0.22, 2 * B);
    tone('triangle', 65, 60, 0.7, 0.26, 6.5 * B);
    noise(0.18, 0.5, 250, 6.5 * B);
  },
  // 토끼: 보호막이 생김 (위이잉~) — 낮은 데서 높게 차오르며 웅웅 떨리는 소리 + 다 차면 반짝
  barrier() {
    if (!ac || !soundOn) return;
    const t = ac.currentTime, up = 0.45;
    for (const [f1, f2, type, v] of [[180, 720, 'sawtooth', 0.05], [182, 728, 'triangle', 0.1]]) {
      const o = ac.createOscillator(), lp = ac.createBiquadFilter(), g = ac.createGain();
      const lfo = ac.createOscillator(), depth = ac.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(f2, t + up);
      lfo.frequency.value = 22;                       // 웅웅 떨림 (전기 막 느낌)
      depth.gain.setValueAtTime(f1 * 0.05, t); depth.gain.linearRampToValueAtTime(f2 * 0.05, t + up);
      lfo.connect(depth).connect(o.frequency);
      lp.type = 'lowpass'; lp.frequency.setValueAtTime(600, t); lp.frequency.exponentialRampToValueAtTime(3000, t + up);
      g.gain.setValueAtTime(0.001, t);
      g.gain.exponentialRampToValueAtTime(v, t + 0.12);
      g.gain.setValueAtTime(v, t + up);
      g.gain.exponentialRampToValueAtTime(0.001, t + up + 0.25);   // 다 차고 나서 윙~ 하고 잦아듦
      o.connect(lp).connect(g).connect(sfxOut);
      o.start(t); lfo.start(t); o.stop(t + up + 0.3); lfo.stop(t + up + 0.3);
    }
    tone('sine', 1568, 1568, 0.12, 0.05, up);           // 막이 완성되는 순간 반짝
    tone('sine', 2093, 2093, 0.18, 0.04, up + 0.06);
  },
  // 토끼: 보호막이 깨짐 (쨍그랑!) — 높은 잡음이 확 터지고 유리 조각들이 짤랑짤랑 흩어짐
  glass() {
    if (!ac || !soundOn) return;
    const len = Math.floor(ac.sampleRate * 0.35);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
    const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    src.buffer = buf;
    f.type = 'highpass'; f.frequency.value = 2000;
    g.gain.value = 0.55;
    src.connect(f).connect(g).connect(sfxOut);
    src.start();
    // 짤랑짤랑: 아주 높은 맑은 음들이 조금씩 어긋나게
    [2637, 3136, 2217, 3520, 2960, 2489, 3951].forEach((fq, i) =>
      tone('sine', fq, fq * 0.97, 0.08 + Math.random() * 0.06, 0.05, 0.02 + i * 0.035 + Math.random() * 0.02));
  },
  // 모든 게임: 게임 끝 (별똥별 엔딩처럼 털썩 + 띠로리로리~ 하고 맥 빠지게 내려감). happy = 격투에서 이겼을 때만 밝게
  gameOver(happy) {
    if (happy) {
      [[523, 0, 1], [659, 1, 1], [784, 2, 1], [1047, 3, 4]].forEach(([f, at, len]) => tone('square', f, f, len * 0.13, 0.06, at * 0.13)); // 도 미 솔 도~
      return;
    }
    noise(0.3, 0.6, 400);
    [784, 659, 523, 392].forEach((f, i) => tone('square', f, f * 0.98, 0.12, 0.06, 0.15 + i * 0.12));
    tone('square', 370, 330, 0.45, 0.05, 0.15 + 4 * 0.12);     // 마지막에 축 늘어지는 음
  },
  // 산타: 선물이 너무 세서 집이 펑! (묵직한 폭발)
  explode() {
    noise(0.6, 0.9, 500);
    noise(0.25, 0.5, 2500);
    tone('square', 110, 30, 0.45, 0.14);
    tone('triangle', 70, 30, 0.5, 0.2);
  },
  // 산타: 미니건 예열 — 모터가 '위이이잉~' 올라가고, 총열 돌아가는 '드르르르륵' 소리가 점점 촘촘해짐 (1초)
  spinUp() {
    if (!ac || !soundOn) return;
    const t = ac.currentTime, len = 1.0;
    // 전기 모터 윙윙 (톱니파 두 개를 살짝 어긋나게 겹쳐 떨리는 느낌)
    for (const [type, mul, v] of [['sawtooth', 1, 0.06], ['square', 1.5, 0.025]]) {
      const o = ac.createOscillator(), lp = ac.createBiquadFilter(), g = ac.createGain();
      o.type = type;
      o.frequency.setValueAtTime(45 * mul, t); o.frequency.exponentialRampToValueAtTime(380 * mul, t + len);
      lp.type = 'lowpass'; lp.frequency.setValueAtTime(220, t); lp.frequency.exponentialRampToValueAtTime(1800, t + len);
      g.gain.setValueAtTime(0.001, t);
      g.gain.exponentialRampToValueAtTime(v, t + 0.4);
      g.gain.setValueAtTime(v, t + len);
      g.gain.exponentialRampToValueAtTime(0.001, t + len + 0.35);
      o.connect(lp).connect(g).connect(sfxOut);
      o.start(t); o.stop(t + len + 0.4);
    }
    // 총열이 한 바퀴 돌 때마다 '딸깍' — 처음엔 느리게, 점점 빨라져 드르르르륵
    let at = 0.05;
    for (let i = 0; at < len; i++) {
      const k = at / len;
      tone('square', 140 + k * 260, 90 + k * 160, 0.018, 0.05 + k * 0.03, at);
      noise(0.015, 0.25 + k * 0.2, 1200 + k * 1800, at);
      at += 0.13 * (1 - k) ** 1.6 + 0.018;
    }
  },
  // 산타: 미니건 한 발 — 낮고 무겁게 '드' (빠르게 이어지면 드드드)
  gun() {
    noise(0.05, 0.45, 420);                     // 낮게 깔리는 '드'
    tone('square', 95, 48, 0.05, 0.09);         // 묵직한 반동
    tone('triangle', 62, 40, 0.06, 0.14);       // 바닥이 울리는 저음
  },
  // ---------- 도트 카트 ----------
  // ? 상자 깨짐 + 아이템 고르는 소리 (따르르르)
  kartBox() {
    noise(0.06, 0.35, 3000);
    for (let i = 0; i < 8; i++) tone('square', 700 + (i % 2) * 300, 700 + (i % 2) * 300, 0.03, 0.035, 0.05 + i * 0.11);
  },
  // 아이템이 정해짐 (띠링)
  kartItem() {
    tone('square', 988, 988, 0.06, 0.05);
    tone('square', 1319, 1319, 0.12, 0.05, 0.06);
  },
  // 부스터 (부우웅~)
  kartBoost() {
    noise(0.35, 0.4, 1800);
    tone('sawtooth', 160, 520, 0.35, 0.07);
  },
  // 드리프트 시작 (끼익)
  kartSkid() { noise(0.12, 0.2, 4500); tone('square', 1500, 1200, 0.06, 0.02); },
  // 드리프트 불꽃 단계 (1 파랑 · 2 주황)
  kartSpark(lv) {
    const f = lv === 2 ? 1760 : 1319;
    tone('square', f, f, 0.04, 0.045);
    tone('square', f * 1.5, f * 1.5, 0.06, 0.04, 0.045);
  },
  // 빙글 돌며 미끄러짐 (멀리 있는 카트면 작게)
  kartSpin(far) {
    const v = far ? 0.3 : 1;
    noise(0.25, 0.35 * v, 2500);
    tone('square', 900, 200, 0.5, 0.05 * v);
  },
  // 빙판 깔기 (톡)
  kartDrop() { tone('triangle', 500, 250, 0.08, 0.12); noise(0.05, 0.2, 3500); },
  // 한 바퀴 지남 (마지막 바퀴면 한 번 더 높게)
  kartLap(final) {
    tone('square', 1047, 1047, 0.08, 0.05);
    tone('square', 1568, 1568, 0.14, 0.05, 0.09);
    if (final) tone('square', 2093, 2093, 0.18, 0.05, 0.22);
  },
  // 골인 (3등 안이면 밝은 팡파레)
  kartFinish(good) {
    if (good) {
      [[784, 0, 1], [784, 1, 1], [784, 2, 1], [1047, 3, 3], [988, 6, 1], [1047, 7, 4]].forEach(([f, at, len]) => tone('square', f, f, len * 0.1, 0.06, at * 0.1));
      return;
    }
    [[659, 0, 1], [587, 1, 1], [523, 2, 3]].forEach(([f, at, len]) => tone('square', f, f, len * 0.13, 0.06, at * 0.13));
  },
  // 단계 바뀜 알림
  level() {
    tone('square', 880, 880, 0.06, 0.05);
    tone('square', 1175, 1175, 0.08, 0.05, 0.07);
  },
};

export const buzz = (p) => { if (!vibeOn) return; try { navigator.vibrate?.(p); } catch {} };
