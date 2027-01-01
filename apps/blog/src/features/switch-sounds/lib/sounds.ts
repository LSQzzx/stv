const storageKey = 'stv:sounds';

function readPreference() {
  try {
    return localStorage.getItem(storageKey) === 'on';
  } catch {
    return false;
  }
}

let enabled = readPreference();
let player: ReturnType<typeof import('@stv/design/sounds').createSoundPlayer> | undefined;
let unbind: (() => void) | undefined;
let revision = 0;

// The client router keeps <html> alive. Bind once, including future controls.
async function setEnabled(next: boolean, preview = false) {
  const current = ++revision;
  enabled = next;
  sync();
  if (!next) {
    unbind?.();
    unbind = undefined;
    player?.dispose();
    player = undefined;
    return;
  }
  if (player) return;
  try {
    const sounds = await import('@stv/design/sounds');
    if (current !== revision) return;
    player = sounds.createSoundPlayer({ enabled: true, volume: 0.4 });
    unbind = sounds.bindSounds(document.documentElement, player);
    if (preview) player.play('toggleOn', 'raised');
  } catch (error) {
    if (current !== revision) return;
    console.error('Could not enable interface sounds', error);
    void setEnabled(false);
  }
}

function sync() {
  document.querySelector('[data-sound-toggle]')?.setAttribute('aria-checked', String(enabled));
}

export function initSounds() {
  const toggle = document.querySelector('[data-sound-toggle]');
  if (!toggle) return;
  if (enabled && !player) void setEnabled(true);
  else sync();
  function change() {
    void setEnabled(!enabled, true);
    try {
      localStorage.setItem(storageKey, enabled ? 'on' : 'off');
    } catch {
      // The in-memory preference survives client-side navigations.
    }
  }
  toggle.addEventListener('click', change);
  return () => toggle.removeEventListener('click', change);
}
