// A hammer on an anvil, synthesised, so there is no sound file to load.
let context: AudioContext | null = null;

export function clink() {
  context ??= new AudioContext();
  void context.resume();
  const now = context.currentTime;
  const base = 520 + Math.random() * 90;
  // Struck metal rings with partials that are not whole multiples of each other.
  for (const [ratio, level, length] of [
    [1, 0.16, 0.9],
    [2.76, 0.1, 0.6],
    [5.4, 0.07, 0.35],
    [8.93, 0.04, 0.18],
  ]) {
    const tone = context.createOscillator(),
      gain = context.createGain();
    tone.frequency.value = base * ratio;
    gain.gain.setValueAtTime(level, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + length);
    tone.connect(gain).connect(context.destination);
    tone.start(now);
    tone.stop(now + length);
  }
}
