// Loud POS order notification bell using preloaded full-volume WAV audio
// with a full-volume Web Audio API fallback.
let audioEl = null;
let ctx = null;
let unlocked = false;

function getAudio() {
  if (typeof window === "undefined") return null;
  if (!audioEl) {
    audioEl = new Audio("/order-bell.wav");
    audioEl.preload = "auto";
    audioEl.volume = 1.0;
  }
  return audioEl;
}

function getCtx() {
  if (typeof window === "undefined") return null;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!ctx) ctx = new AC();
  return ctx;
}

export function unlockAudio() {
  try {
    const c = getCtx();
    if (c && c.state === "suspended") c.resume().catch(() => {});

    if (!unlocked) {
      const a = getAudio();
      if (a) {
        a.muted = true;
        const p = a.play();
        if (p && typeof p.then === "function") {
          p.then(() => {
            a.pause();
            a.currentTime = 0;
            a.muted = false;
            unlocked = true;
          }).catch(() => {
            a.muted = false;
          });
        }
      }
    }
  } catch {}
}

async function playWebAudioFallback() {
  try {
    const c = getCtx();
    if (!c) return;
    if (c.state === "suspended") await c.resume().catch(() => {});
    if (c.state !== "running") return;

    const now = c.currentTime + 0.02;
    const notes = [1046.5, 1318.5, 1568, 1046.5, 1318.5, 1568];
    notes.forEach((freq, i) => {
      const t = now + i * 0.14 + (i >= 3 ? 0.22 : 0);
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.exponentialRampToValueAtTime(0.95, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(gain).connect(c.destination);
      osc.start(t);
      osc.stop(t + 0.32);
    });
  } catch {}
}

export async function playChime() {
  try {
    const a = getAudio();
    if (a) {
      a.muted = false;
      a.volume = 1.0;
      a.currentTime = 0;
      await a.play();
      return;
    }
  } catch {
    // Fall back to Web Audio if HTMLAudio play fails
  }
  await playWebAudioFallback();
}
