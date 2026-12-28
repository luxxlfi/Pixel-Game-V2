/** The tune of the game: a calm loop of 16 bars, played by a soft kalimba over a bass. Notes are numbered as on a MIDI keyboard. */

const EIGHTH = 60 / 84 / 2;
const [IN_BAR, BARS] = [8, 16];

interface Chord {
  bass: number;
  notes: readonly [number, number, number, number];
}

const CHORDS: Record<string, Chord> = {
  C: { bass: 48, notes: [60, 64, 67, 72] },
  Gb: { bass: 47, notes: [59, 62, 67, 71] },
  Am: { bass: 45, notes: [57, 60, 64, 69] },
  F: { bass: 41, notes: [57, 60, 65, 69] },
  Em: { bass: 40, notes: [55, 59, 64, 67] },
  G: { bass: 43, notes: [55, 59, 62, 67] },
  Dm: { bass: 38, notes: [57, 62, 65, 69] },
};
const SONG = ['C', 'Gb', 'Am', 'F', 'C', 'Em', 'F', 'G', 'F', 'G', 'Em', 'Am', 'Dm', 'G', 'C', 'C'];
const PATTERN = [0, 1, 2, 3, 2, 1, 2, 1];

/** For every bar: when a note starts in it, which one, and for how long, in eighths. */
const TUNE: readonly (readonly [number, number, number])[][] = [
  [[0, 76, 3], [3, 74, 1], [4, 72, 2], [6, 67, 2]],
  [[0, 74, 4], [4, 71, 2], [6, 74, 2]],
  [[0, 72, 3], [3, 71, 1], [4, 69, 2], [6, 64, 2]],
  [[0, 69, 4], [6, 67, 1], [7, 69, 1]],
  [[0, 72, 3], [3, 74, 1], [4, 76, 2], [6, 79, 2]],
  [[0, 79, 3], [3, 76, 1], [4, 74, 2], [6, 71, 2]],
  [[0, 72, 2], [2, 69, 2], [4, 72, 2], [6, 74, 2]],
  [[0, 74, 6]],
  [[0, 81, 3], [3, 79, 1], [4, 77, 2], [6, 76, 2]],
  [[0, 79, 3], [3, 77, 1], [4, 74, 4]],
  [[0, 79, 2], [2, 76, 2], [4, 71, 2], [6, 76, 2]],
  [[0, 76, 3], [3, 74, 1], [4, 72, 4]],
  [[0, 77, 2], [2, 76, 2], [4, 74, 2], [6, 72, 2]],
  [[0, 74, 3], [3, 71, 1], [4, 67, 4]],
  [[0, 72, 2], [2, 76, 2], [4, 79, 4]],
  [[0, 72, 6]],
];

const pitch = (note: number) => 440 * 2 ** ((note - 69) / 12);

function tone(context: BaseAudioContext, output: AudioNode, note: number, at: number, length: number, volume: number, type: OscillatorType): void {
  const [voice, level] = [context.createOscillator(), context.createGain()];
  voice.type = type;
  voice.frequency.value = pitch(note);
  level.gain.setValueAtTime(0, at);
  level.gain.linearRampToValueAtTime(volume, at + 0.012);
  level.gain.exponentialRampToValueAtTime(0.0004, at + length);
  voice.connect(level).connect(output);
  voice.start(at);
  voice.stop(at + length + 0.02);
}

/** Plays everything that starts in this eighth of the song. */
function playEighth(context: BaseAudioContext, output: AudioNode, eighth: number, at: number): void {
  const [bar, place] = [Math.floor(eighth / IN_BAR) % BARS, eighth % IN_BAR];
  const { bass, notes } = CHORDS[SONG[bar]];
  if (place === 0 || place === 4) tone(context, output, place ? bass + 12 : bass, at, EIGHTH * 4.4, place ? 0.13 : 0.22, 'triangle');
  tone(context, output, notes[PATTERN[place]], at, 0.75, place % 2 ? 0.045 : 0.07, 'sine');
  // Every second time around, the tune rests in the first half.
  if (Math.floor(eighth / (IN_BAR * BARS)) % 2 && bar < BARS / 2) return;
  for (const [start, note, length] of TUNE[bar]) {
    if (start !== place) continue;
    tone(context, output, note, at, 0.35 + length * EIGHTH * 1.15, 0.17, 'sine');
    // The bright click of the tongue of a kalimba.
    tone(context, output, note + 24, at, 0.11, 0.035, 'sine');
  }
}

/** Plays the song from now on. Returns how to stop it. */
export function playMusic(context: BaseAudioContext, output: AudioNode, seconds = Infinity): () => void {
  const [echo, back] = [context.createDelay(1), context.createGain()];
  const input = context.createGain();
  echo.delayTime.value = EIGHTH * 3;
  back.gain.value = 0.24;
  input.connect(output);
  input.connect(echo);
  echo.connect(back).connect(echo);
  back.connect(output);
  const start = context.currentTime + 0.1;
  let eighth = 0;
  /** Notes are handed over a little ahead, so that a busy page does not make the music stumble. */
  const fill = (until: number) => {
    // Where the clock ran on without us, there is nothing to catch up on.
    eighth = Math.max(eighth, Math.floor((context.currentTime - start) / EIGHTH));
    for (; start + eighth * EIGHTH < until; eighth += 1) playEighth(context, input, eighth, Math.max(context.currentTime, start + eighth * EIGHTH));
  };
  if (Number.isFinite(seconds)) {
    fill(seconds);
    return () => {};
  }
  fill(context.currentTime + 1.4);
  const timer = setInterval(() => fill(context.currentTime + 1.4), 350);
  return () => {
    clearInterval(timer);
    input.gain.setTargetAtTime(0, context.currentTime, 0.04);
    back.gain.setTargetAtTime(0, context.currentTime, 0.04);
    setTimeout(() => {
      input.disconnect();
      back.disconnect();
    }, 300);
  };
}
