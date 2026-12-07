// Every sound is synthesised with WebAudio — no audio files. A kick is a
// low thump, the whistle is two piercing tones, the crowd is filtered noise
// that swells, and a goal gets a horn. Nothing here touches the game rules.
export function createAudio() {
  let context = null;
  let muted = false;
  let crowdGain = null;
  let crowdSource = null;

  function ensure() {
    if (context !== null) return context;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    context = new AC();
    // The crowd bed: looping brown-ish noise through a lowpass, kept quiet.
    const length = context.sampleRate * 2;
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.5;
    }
    crowdSource = context.createBufferSource();
    crowdSource.buffer = buffer;
    crowdSource.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    crowdGain = context.createGain();
    crowdGain.gain.value = muted ? 0 : 0.035;
    crowdSource.connect(filter).connect(crowdGain).connect(context.destination);
    crowdSource.start();
    return context;
  }

  function tone(freq, dur, type, vol, when = 0, slideTo = null) {
    const ctx = ensure();
    if (ctx === null || muted) return;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function noiseBurst(dur, vol, freq) {
    const ctx = ensure();
    if (ctx === null || muted) return;
    const t0 = ctx.currentTime;
    const length = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(t0);
  }

  return {
    /** Call from any user gesture: browsers need one before sound plays. */
    unlock() { ensure(); },
    toggleMute() {
      muted = !muted;
      if (crowdGain !== null && context !== null) {
        crowdGain.gain.setTargetAtTime(muted ? 0 : 0.035, context.currentTime, 0.1);
      }
      return muted;
    },
    isMuted() { return muted; },
    kick(power) {
      tone(150, 0.12, 'sine', 0.35 * power, 0, 55);
      noiseBurst(0.06, 0.12 * power, 900);
    },
    pass() { tone(220, 0.08, 'sine', 0.18, 0, 140); },
    bounce() { tone(110, 0.07, 'sine', 0.14, 0, 70); },
    whistle(long) {
      tone(2350, 0.16, 'square', 0.1);
      tone(2350, 0.16, 'square', 0.1, 0.2);
      if (long) tone(2350, 0.5, 'square', 0.12, 0.42);
    },
    goalCheer() {
      noiseBurst(1.6, 0.5, 1100);
      noiseBurst(1.2, 0.35, 700);
      tone(392, 0.5, 'sawtooth', 0.1, 0, 392);
      tone(523, 0.5, 'sawtooth', 0.1, 0.05, 523);
      tone(659, 0.7, 'sawtooth', 0.12, 0.1, 659);
      if (crowdGain !== null && context !== null) {
        crowdGain.gain.setTargetAtTime(muted ? 0 : 0.16, context.currentTime, 0.05);
        crowdGain.gain.setTargetAtTime(muted ? 0 : 0.035, context.currentTime + 1.8, 0.6);
      }
    },
    click() { tone(660, 0.05, 'sine', 0.12); },
  };
}
