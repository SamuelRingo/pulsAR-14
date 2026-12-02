// Gentle Web Audio API placeholder soundscapes used while real .mp3 tracks
// are marked `audioPlaceholder: true` (or fail to load) in src/data.js.
// Keeps audio controls (mute, replay, state reset) fully testable end-to-end.

let audioCtx = null;
let masterGain = null;
let activeNodes = [];
let pulseTimer = null;
let mutedState = false;

function ensureContext() {
  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    audioCtx = new Ctx();
    masterGain = audioCtx.createGain();
    masterGain.gain.value = mutedState ? 0 : 1;
    masterGain.connect(audioCtx.destination);
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function setPlaceholderMuted(muted) {
  mutedState = muted;
  if (audioCtx && masterGain) {
    masterGain.gain.setTargetAtTime(muted ? 0 : 1, audioCtx.currentTime, 0.04);
  }
}

export function stopPlaceholderSoundscape() {
  if (pulseTimer) {
    clearInterval(pulseTimer);
    pulseTimer = null;
  }
  activeNodes.forEach((node) => {
    try {
      if (typeof node.stop === 'function') node.stop();
    } catch {
      // ignore already-stopped oscillators
    }
    try {
      node.disconnect();
    } catch {
      // ignore
    }
  });
  activeNodes = [];
}

function playTone(ctx, freq, duration, peakGain = 0.08, type = 'sine', delay = 0) {
  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(peakGain, start + Math.min(0.08, duration * 0.25));
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  osc.connect(gain);
  gain.connect(masterGain);
  osc.start(start);
  osc.stop(start + duration + 0.05);
  activeNodes.push(osc, gain);
}

// Plays an evocative, low-volume ambient synth motif tailored to each chapter.
export function startPlaceholderSoundscape(moduleId) {
  stopPlaceholderSoundscape();
  const ctx = ensureContext();
  if (!ctx) return;

  // Soft warm drone pad underneath
  const baseFreqs = {
    1: [110, 164.81, 220],     // A2 warm major/fifth (dignified UN/space tone)
    2: [130.81, 196.0, 246.94], // C3 soft rose/intimate pad
    3: [146.83, 220.0, 293.66], // D3 warm sunlit pentatonic
    4: [98.0, 146.83, 220.0],   // G2 deep cyan cosmic hum
  }[moduleId] || [110, 164.81];

  baseFreqs.forEach((f, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = idx === 0 ? 'sine' : 'triangle';
    osc.frequency.value = f;
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(idx === 0 ? 0.045 : 0.02, ctx.currentTime + 1.2);
    osc.connect(gain);
    gain.connect(masterGain);
    osc.start();
    activeNodes.push(osc, gain);
  });

  if (moduleId === 1) {
    // Introductory cosmic bell chime
    playTone(ctx, 440, 1.4, 0.06, 'sine', 0.05);
    playTone(ctx, 659.25, 1.8, 0.04, 'sine', 0.35);
  } else if (moduleId === 2) {
    // Ann Druyan EKG/EEG heartbeat-like soft double pulse every 1.4s
    const beat = () => {
      if (!audioCtx || audioCtx.state !== 'running') return;
      playTone(ctx, 196, 0.18, 0.07, 'sine', 0);
      playTone(ctx, 246.94, 0.22, 0.05, 'sine', 0.22);
    };
    beat();
    pulseTimer = setInterval(beat, 1500);
  } else if (moduleId === 3) {
    // Gentle gamelan-inspired pentatonic chimes
    const scale = [293.66, 329.63, 392.0, 440.0, 523.25];
    let step = 0;
    const chime = () => {
      if (!audioCtx || audioCtx.state !== 'running') return;
      const note = scale[step % scale.length];
      playTone(ctx, note, 1.1, 0.045, 'triangle', 0);
      step += 2;
    };
    chime();
    pulseTimer = setInterval(chime, 1800);
  } else if (moduleId === 4) {
    // Subtle pulsar radio tick + poetic "Per aspera" Morse motif (short-long-long-short)
    const morseBeats = [0.09, 0.24, 0.24, 0.09];
    let idx = 0;
    const tick = () => {
      if (!audioCtx || audioCtx.state !== 'running') return;
      const dur = morseBeats[idx % morseBeats.length];
      playTone(ctx, 587.33, dur, 0.035, 'sine', 0);
      idx++;
    };
    tick();
    pulseTimer = setInterval(tick, 750);
  }
}
