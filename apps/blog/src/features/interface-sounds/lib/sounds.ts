import { bindSounds, createSoundPlayer } from '@stv/design/sounds';

let bound = false;

export function initInterfaceSounds() {
  if (bound) return;
  // Astro keeps <html> across swaps. Bind before the first gesture, when the player opens its audio context.
  const player = createSoundPlayer({ enabled: true, volume: 0.4 });
  bindSounds(document.documentElement, player);
  bound = true;
}
