// audio.js — all sound is synthesized with WebAudio: no audio files, no
// network. Short oscillator/noise bursts for hits, blocks, jumps, supers and
// the K.O. bell, plus a quiet bass pulse that keeps the arena alive.

let audioCtx = null;
let masterGain = null;
let musicTimer = null;

export function ensureAudio() {
  if (audioCtx) {
    if (audioCtx.state === 'suspended') audioCtx.resume();
    return;
  }
  try {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    masterGain = audioCtx.createGain();
    masterGain.gain.value = 0.35;
    masterGain.connect(audioCtx.destination);
  } catch {
    audioCtx = null;
  }
}

function tone(freq, dur, type, vol, slideTo) {
  if (!audioCtx) return;
  const t = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(gain);
  gain.connect(masterGain);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noiseBurst(dur, vol, filterFreq) {
  if (!audioCtx) return;
  const t = audioCtx.currentTime;
  const len = Math.floor(audioCtx.sampleRate * dur);
  const buffer = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = audioCtx.createBufferSource();
  src.buffer = buffer;
  const filter = audioCtx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = filterFreq;
  const gain = audioCtx.createGain();
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(masterGain);
  src.start(t);
}

export function playHitSound(heavy) {
  noiseBurst(heavy ? 0.16 : 0.09, heavy ? 0.9 : 0.6, heavy ? 900 : 1600);
  tone(heavy ? 110 : 180, 0.12, 'square', 0.35, 55);
}

export function playBlockSound() {
  tone(1200, 0.07, 'triangle', 0.3, 900);
  noiseBurst(0.05, 0.25, 4000);
}

export function playJumpSound() {
  tone(280, 0.14, 'sine', 0.22, 620);
}

export function playSuperSound() {
  tone(180, 0.5, 'sawtooth', 0.4, 900);
  noiseBurst(0.5, 0.4, 2500);
}

export function playKoSound() {
  tone(65, 0.7, 'sine', 0.9, 30);
  noiseBurst(0.5, 0.8, 500);
  tone(880, 0.5, 'triangle', 0.3);
  setTimeout(() => tone(880, 0.5, 'triangle', 0.3), 250);
}

export function playSelectSound() {
  tone(660, 0.08, 'square', 0.25, 990);
}

export function playRoundSound() {
  tone(440, 0.12, 'square', 0.3);
  setTimeout(() => tone(660, 0.18, 'square', 0.3), 120);
}

// A slow bass pulse under the fight: two notes, alternating, very quiet.
export function startArenaMusic() {
  if (!audioCtx || musicTimer) return;
  let step = 0;
  const notes = [55, 55, 65.4, 49];
  musicTimer = setInterval(() => {
    if (!audioCtx) return;
    tone(notes[step % notes.length], 0.5, 'triangle', 0.12);
    if (step % 4 === 2) tone(220, 0.2, 'sine', 0.05);
    step++;
  }, 500);
}

export function stopArenaMusic() {
  if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
}
