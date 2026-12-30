// Synthesised sound: ice rumble while a stone slides, granite clack on contact,
// broom swish while sweeping, a soft chime when an end is scored. No audio files.
export function createAudio() {
  let ctx = null, master = null, slideGain = null, sweepGain = null, muted = false;
  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
      const noise = (freq, q) => {
        const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
        const filter = ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = freq; filter.Q.value = q;
        const gain = ctx.createGain(); gain.gain.value = 0;
        src.connect(filter).connect(gain).connect(master); src.start();
        return gain;
      };
      slideGain = noise(320, 0.7);
      sweepGain = noise(2400, 0.9);
    } catch { return false; }
    return true;
  }
  return {
    unlock: ensure,
    toggleMute() { muted = !muted; if (master) master.gain.value = muted ? 0 : 0.5; return muted; },
    get muted() { return muted; },
    /** Call each frame with the fastest stone speed and whether the player is sweeping. */
    update(speed, sweeping) {
      if (!ctx) return;
      const t = ctx.currentTime;
      slideGain.gain.setTargetAtTime(Math.min(0.16, speed / 2600), t, 0.08);
      sweepGain.gain.setTargetAtTime(sweeping && speed > 20 ? 0.05 : 0, t, 0.05);
    },
    clack(power) {
      if (!ensure()) return;
      const t = ctx.currentTime, osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.type = 'triangle'; osc.frequency.setValueAtTime(1900 + Math.random() * 500, t);
      osc.frequency.exponentialRampToValueAtTime(700, t + 0.07);
      gain.gain.setValueAtTime(Math.min(0.5, 0.08 + power / 420), t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
      osc.connect(gain).connect(master); osc.start(t); osc.stop(t + 0.12);
    },
    chime(good) {
      if (!ensure()) return;
      const notes = good ? [659, 880, 1318] : [440, 349];
      notes.forEach((f, i) => {
        const t = ctx.currentTime + i * 0.13, osc = ctx.createOscillator(), gain = ctx.createGain();
        osc.type = 'sine'; osc.frequency.value = f;
        gain.gain.setValueAtTime(0.16, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
        osc.connect(gain).connect(master); osc.start(t); osc.stop(t + 0.55);
      });
    },
  };
}
