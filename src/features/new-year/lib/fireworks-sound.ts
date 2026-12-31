import { CARD_WIDTH } from "./draw-card";
import { RISE, shells } from "./draw-opening";

/**
 * Bruitage synthétisé, calé sur les fusées de l'animation : rien à télécharger.
 * À appeler avec un contexte créé pendant un clic, sinon le navigateur reste muet.
 */
export function scheduleFireworks(audio: BaseAudioContext) {
  const noise = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate);
  const samples = noise.getChannelData(0);
  for (let index = 0; index < samples.length; index++) samples[index] = Math.random() * 2 - 1;

  // Le compresseur évite la saturation quand plusieurs explosions se superposent.
  const output = audio.createDynamicsCompressor();
  output.connect(audio.destination);

  for (const shell of shells) {
    const launch = audio.currentTime + shell.start;
    const burst = launch + RISE;
    const power = shell.radius / 420;
    const pan = audio.createStereoPanner();
    pan.pan.value = (shell.x / CARD_WIDTH - 0.5) * 1.2;
    pan.connect(output);

    /** Volume qui monte vite puis s'éteint. */
    const envelope = (start: number, peak: number, attack: number, duration: number) => {
      const gain = audio.createGain();
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(peak, start + attack);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      gain.connect(pan);
      return gain;
    };
    const tone = (start: number, from: number, to: number, duration: number, target: AudioNode) => {
      const oscillator = audio.createOscillator();
      oscillator.frequency.setValueAtTime(from, start);
      oscillator.frequency.exponentialRampToValueAtTime(to, start + duration);
      oscillator.connect(target);
      oscillator.start(start);
      oscillator.stop(start + duration);
    };
    const hiss = (
      start: number,
      duration: number,
      type: BiquadFilterType,
      from: number,
      to: number,
      target: AudioNode,
    ) => {
      const source = audio.createBufferSource();
      source.buffer = noise;
      const filter = audio.createBiquadFilter();
      filter.type = type;
      filter.frequency.setValueAtTime(from, start);
      filter.frequency.exponentialRampToValueAtTime(to, start + duration);
      source.connect(filter).connect(target);
      source.start(start, Math.random(), duration);
    };

    // Sifflement de la montée, explosion (souffle et coup sourd), puis crépitement.
    tone(launch, 600, 1700, RISE, envelope(launch, 0.035, 0.15, RISE));
    hiss(burst, 1.1, "lowpass", 2400, 90, envelope(burst, 0.8 * power, 0.008, 1.1));
    tone(burst, 110, 38, 0.5, envelope(burst, 0.7 * power, 0.008, 0.5));
    for (let crackle = 0; crackle < 26; crackle++) {
      const start = burst + 0.45 + Math.random() * 1.1;
      hiss(start, 0.035, "highpass", 2600, 2600, envelope(start, 0.05 + Math.random() * 0.09, 0.002, 0.035));
    }
  }
}
