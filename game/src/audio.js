// Tiny WebAudio bleeps: scan ping, harvest chime, dock clunk, alarm. No audio
// files, no network — everything is synthesized, and M mutes it all.

let audioCtx = null;
let muted = false;

export function isMuted() {
  return muted;
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

function ctx() {
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    audioCtx = new AC();
  }
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

// One oscillator note: frequency, duration, shape, and a gentle fade.
export function beep(freq, dur, type = 'sine', gain = 0.08, when = 0) {
  if (muted) return;
  const ac = ctx();
  if (!ac) return;
  const t0 = ac.currentTime + when;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  amp.gain.setValueAtTime(0, t0);
  amp.gain.linearRampToValueAtTime(gain, t0 + 0.01);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp);
  amp.connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

export function playScan() {
  beep(880, 0.18, 'sine', 0.07);
  beep(1320, 0.22, 'sine', 0.05, 0.09);
}

export function playHarvest() {
  beep(523, 0.12, 'triangle', 0.08);
  beep(659, 0.12, 'triangle', 0.08, 0.08);
  beep(784, 0.2, 'triangle', 0.08, 0.16);
}

export function playDock() {
  beep(220, 0.15, 'square', 0.05);
  beep(330, 0.25, 'square', 0.05, 0.12);
}

export function playAlarm() {
  beep(180, 0.3, 'sawtooth', 0.09);
  beep(140, 0.3, 'sawtooth', 0.09, 0.2);
}

export function playWin() {
  [523, 659, 784, 1047].forEach((f, i) => beep(f, 0.25, 'triangle', 0.08, i * 0.13));
}

// A short click for UI moments such as starting the mission.
export function playClick() {
  beep(660, 0.08, 'square', 0.04);
}
