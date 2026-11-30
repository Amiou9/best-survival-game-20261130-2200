// Tiny synthesised sound effects: no audio files, just the Web Audio API, started on the
// first gesture so the browser never blocks it.
export function createAudio() {
  let context = null;

  function ensure() {
    if (!context) {
      try {
        const Ctor = window.AudioContext || window.webkitAudioContext;
        context = new Ctor();
      } catch {
        return null;
      }
    }
    if (context.state === 'suspended') context.resume();
    return context;
  }

  function tone(freq, dur, type, vol, slideTo) {
    const ctx = ensure();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
    gain.gain.setValueAtTime(vol, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur);
  }

  function noise(dur, vol, filterFreq) {
    const ctx = ensure();
    if (!ctx) return;
    const length = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    gain.gain.value = vol;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start();
  }

  return {
    play(name) {
      switch (name) {
        case 'chop': noise(0.08, 0.3, 1400); break;
        case 'pickup': tone(660, 0.09, 'sine', 0.18, 880); break;
        case 'swing': noise(0.1, 0.15, 2600); break;
        case 'hurt': tone(150, 0.22, 'sawtooth', 0.22, 70); break;
        case 'howl': tone(520, 0.9, 'sine', 0.1, 290); tone(660, 0.7, 'sine', 0.06, 380); break;
        case 'build': tone(220, 0.12, 'triangle', 0.28, 150); noise(0.05, 0.18, 900); break;
        case 'eat': tone(440, 0.07, 'sine', 0.18, 660); break;
        case 'die': tone(330, 0.3, 'sawtooth', 0.18, 90); break;
        case 'cook': tone(520, 0.12, 'sine', 0.14, 780); break;
        case 'day': tone(523, 0.15, 'sine', 0.12, 784); break;
        default: break;
      }
    },
  };
}
