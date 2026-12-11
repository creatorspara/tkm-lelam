'use client';

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    void sharedAudioCtx.resume().catch(() => undefined);
  }
  return sharedAudioCtx;
}

export function playAuctionTone(kind: 'bid' | 'sold' | 'unsold' | 'timer') {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const playNote = (freq: number, start: number, dur: number, gainPeak = 0.08) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = kind === 'sold' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(gainPeak, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + dur + 0.02);
    };

    if (kind === 'bid') {
      playNote(740, now, 0.11, 0.07);
      playNote(987.77, now + 0.06, 0.14, 0.06);
    } else if (kind === 'sold') {
      playNote(523.25, now, 0.14, 0.09);
      playNote(659.25, now + 0.09, 0.14, 0.09);
      playNote(783.99, now + 0.18, 0.28, 0.1);
    } else if (kind === 'unsold') {
      playNote(330, now, 0.14, 0.07);
      playNote(261.63, now + 0.12, 0.22, 0.07);
    } else if (kind === 'timer') {
      playNote(880, now, 0.09, 0.05);
    }
  } catch {
    // Audio playback is best-effort only
  }
}
