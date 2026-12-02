// Tiny sound effects, synthesised with WebAudio: no audio files to ship.
// Created lazily on the first user gesture, so browsers allow it.
export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (!context) {
      try {
        const AudioContext = window.AudioContext ?? window.webkitAudioContext;
        context = new AudioContext();
      } catch {
        context = null;
      }
    }
    if (context && context.state === 'suspended') void context.resume();
    return context;
  }

  function tone(frequency, duration, type, gainValue, delay = 0) {
    if (muted) return;
    const audio = ensure();
    if (!audio) return;
    const start = audio.currentTime + delay;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    gain.gain.setValueAtTime(gainValue, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    oscillator.connect(gain);
    gain.connect(audio.destination);
    oscillator.start(start);
    oscillator.stop(start + duration);
  }

  function play(name) {
    if (name === 'plant') tone(320, 0.12, 'sine', 0.12);
    else if (name === 'water') {
      tone(520, 0.1, 'sine', 0.07);
      tone(420, 0.12, 'sine', 0.06, 0.07);
      tone(330, 0.14, 'sine', 0.05, 0.14);
    } else if (name === 'harvest') {
      tone(660, 0.1, 'triangle', 0.12);
      tone(880, 0.16, 'triangle', 0.1, 0.08);
    } else if (name === 'coin') {
      tone(990, 0.09, 'square', 0.05);
      tone(1320, 0.14, 'square', 0.05, 0.07);
    } else if (name === 'day') {
      tone(440, 0.15, 'sine', 0.08);
      tone(554, 0.2, 'sine', 0.08, 0.12);
    } else if (name === 'win') {
      [523, 659, 784, 1047].forEach((freq, i) => tone(freq, 0.22, 'triangle', 0.1, i * 0.12));
    } else if (name === 'weed') tone(180, 0.15, 'sawtooth', 0.06);
  }

  function toggleMute() {
    muted = !muted;
    return muted;
  }

  function isMuted() {
    return muted;
  }

  return { play, toggleMute, isMuted };
}
