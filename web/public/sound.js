// Alert sounds for the focus timer, synthesised with Web Audio so there are no audio files.
(function (root) {
  const KEY = 'ts_sound';
  // Each note: [frequency, start s, length s, level, wave, attack s]
  const partials = (f, t, len, lv, ps) => ps.map(([m, l, d]) => [f * m, t, len * d, lv * l]);
  const wood = (f, t) => partials(f, t, 0.9, 0.5, [[1, 1, 1], [3.9, 0.22, 0.3], [9.2, 0.06, 0.12]]);
  const bell = (f, t) => partials(f, t, 2.4, 0.32, [[1, 1, 1], [2, 0.45, 0.7], [3.01, 0.2, 0.45], [4.2, 0.1, 0.3]]);
  const SOUNDS = {
    bowl: ['ขันสมาธิ', partials(196, 0, 5, 0.42, [[1, 1, 1], [1.006, 0.6, 1], [2.71, 0.4, 0.7], [5.15, 0.16, 0.4]])],
    marimba: ['มาริมบา', [...wood(392, 0), ...wood(493.9, 0.18), ...wood(587.3, 0.36)]],
    bell: ['ระฆังแก้ว', [...bell(659.3, 0), ...bell(987.8, 0.45)]],
    pad: ['คอร์ดนุ่ม', [261.6, 329.6, 392, 493.9].map((f, i) => [f, i * 0.12, 3.2, 0.2, 'sine', 0.35])],
    drop: ['หยดน้ำ', [[620, 0, 0.28, 0.45], [930, 0.2, 0.24, 0.4], [740, 0.52, 0.4, 0.35]]],
    beep: ['บี๊ป', [[660, 0, 0.2, 0.4], [880, 0.22, 0.2, 0.4]]],
    off: ['ปิดเสียง', []],
  };

  const settings = { work: 'bowl', rest: 'marimba', vol: 60 };
  try { Object.assign(settings, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch (e) {} };

  let ac = null, bus = null;
  // Browsers allow sound only after a click or key press, so wake() runs on each of them.
  function wake() {
    const A = window.AudioContext || window.webkitAudioContext;
    if (!ac && A) ac = new A();
    if (ac && ac.state === 'suspended') ac.resume();
  }
  ['pointerdown', 'keydown'].forEach((n) => document.addEventListener(n, wake));

  function play(name) {
    if (!ac || !SOUNDS[name]) return;
    if (bus) bus.gain.setTargetAtTime(0, ac.currentTime, 0.02);
    const t0 = ac.currentTime + 0.02;
    bus = ac.createGain(); bus.gain.value = settings.vol / 100; bus.connect(ac.destination);
    for (const [f, at, len, lv, wave = 'sine', atk = 0.008] of SOUNDS[name][1]) {
      const o = ac.createOscillator(), g = ac.createGain(), t = t0 + at;
      o.type = wave; o.frequency.value = f; o.connect(g); g.connect(bus);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(lv, t + atk);
      g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      o.start(t); o.stop(t + len + 0.05);
    }
  }

  root.DaylogSound = { SOUNDS, settings, save, wake, play };
})(globalThis);
