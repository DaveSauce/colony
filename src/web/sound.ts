// Sound effects, synthesized with the Web Audio API so the game ships no audio files.
// The only one so far: a storm (gusting wind, rain and a thunder roll) for days the boats stay ashore.

const MUTE_KEY = "colony.muted";
let ctx: AudioContext | null = null;

export function isMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === "1";
  } catch {
    return false;
  }
}

export function setMuted(muted: boolean): void {
  try {
    if (muted) localStorage.setItem(MUTE_KEY, "1");
    else localStorage.removeItem(MUTE_KEY);
  } catch {
    // Storage blocked: the choice lasts until the page reloads.
  }
}

function audio(): AudioContext | null {
  if (typeof AudioContext === "undefined") return null;
  ctx ??= new AudioContext();
  // Browsers start the context suspended until a click; the "Next day" click that calls this counts.
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

/** `seconds` of noise. Brown noise (each sample drifts from the last) is deeper, for wind and thunder. */
function noise(ac: AudioContext, seconds: number, brown: boolean): AudioBuffer {
  const buf = ac.createBuffer(1, Math.ceil(ac.sampleRate * seconds), ac.sampleRate);
  const data = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < data.length; i++) {
    const white = Math.random() * 2 - 1;
    if (brown) {
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.5;
    } else {
      data[i] = white;
    }
  }
  return buf;
}

/** About 4 seconds of storm. Does nothing when muted or where Web Audio is missing. */
export function playStorm(): void {
  if (isMuted()) return;
  const ac = audio();
  if (!ac) return;
  const t = ac.currentTime;
  const len = 4.2;
  const out = ac.createGain();
  out.gain.value = 0.6;
  out.connect(ac.destination);

  // Wind: brown noise through a band-pass whose centre sweeps up and down for gusts.
  const wind = ac.createBufferSource();
  wind.buffer = noise(ac, len, true);
  const band = ac.createBiquadFilter();
  band.type = "bandpass";
  band.Q.value = 0.8;
  band.frequency.setValueAtTime(300, t);
  band.frequency.linearRampToValueAtTime(700, t + 1.2);
  band.frequency.linearRampToValueAtTime(350, t + 2.2);
  band.frequency.linearRampToValueAtTime(800, t + 3.2);
  band.frequency.linearRampToValueAtTime(300, t + len);
  const windGain = ac.createGain();
  windGain.gain.setValueAtTime(0, t);
  windGain.gain.linearRampToValueAtTime(0.9, t + 0.8);
  windGain.gain.setValueAtTime(0.9, t + len - 1.2);
  windGain.gain.linearRampToValueAtTime(0, t + len);
  wind.connect(band).connect(windGain).connect(out);

  // Rain: quiet white noise, high-passed so it hisses.
  const rain = ac.createBufferSource();
  rain.buffer = noise(ac, len, false);
  const high = ac.createBiquadFilter();
  high.type = "highpass";
  high.frequency.value = 2500;
  const rainGain = ac.createGain();
  rainGain.gain.setValueAtTime(0, t);
  rainGain.gain.linearRampToValueAtTime(0.12, t + 0.5);
  rainGain.gain.setValueAtTime(0.12, t + len - 1);
  rainGain.gain.linearRampToValueAtTime(0, t + len);
  rain.connect(high).connect(rainGain).connect(out);

  // Thunder: a low rumble that cracks in a second in and rolls away.
  const thunder = ac.createBufferSource();
  thunder.buffer = noise(ac, 3, true);
  const low = ac.createBiquadFilter();
  low.type = "lowpass";
  low.frequency.setValueAtTime(400, t + 1);
  low.frequency.exponentialRampToValueAtTime(80, t + 3.5);
  const thunderGain = ac.createGain();
  thunderGain.gain.setValueAtTime(0, t + 1);
  thunderGain.gain.linearRampToValueAtTime(1.6, t + 1.08);
  thunderGain.gain.exponentialRampToValueAtTime(0.001, t + 3.8);
  thunder.connect(low).connect(thunderGain).connect(out);

  wind.start(t);
  rain.start(t);
  thunder.start(t + 1);
  wind.stop(t + len);
  rain.stop(t + len);
  thunder.stop(t + 4);
}
