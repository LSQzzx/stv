import { afterEach, expect, it, vi } from 'vitest';

const player = vi.hoisted(() => ({ play: vi.fn() }));
vi.mock('@stv/design/sounds', () => ({
  createSoundPlayer: vi.fn(() => player),
  bindSounds: vi.fn(),
}));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
  vi.resetModules();
});

it('enables sounds synchronously for the first gesture without a preview or stored preference', async () => {
  const root = new EventTarget();
  const storage = { getItem: vi.fn(() => 'off'), setItem: vi.fn(), removeItem: vi.fn() };
  vi.stubGlobal('document', { documentElement: root });
  vi.stubGlobal('localStorage', storage);
  const { bindSounds, createSoundPlayer } = await import('@stv/design/sounds');
  const { initInterfaceSounds } = await import('../index');

  initInterfaceSounds();
  expect(createSoundPlayer).toHaveBeenCalledWith({ enabled: true, volume: 0.4 });
  expect(bindSounds).toHaveBeenCalledWith(root, player);
  expect(player.play).not.toHaveBeenCalled();
  expect(storage.getItem).not.toHaveBeenCalled();
  expect(storage.setItem).not.toHaveBeenCalled();
  expect(storage.removeItem).not.toHaveBeenCalled();
});

it('keeps one player and one delegated binding when Astro swaps the body', async () => {
  const page = { documentElement: new EventTarget(), body: new EventTarget() };
  vi.stubGlobal('document', page);
  const { bindSounds, createSoundPlayer } = await import('@stv/design/sounds');
  const { initInterfaceSounds } = await import('../index');

  initInterfaceSounds();
  page.body = new EventTarget();
  initInterfaceSounds();
  expect(createSoundPlayer).toHaveBeenCalledOnce();
  expect(bindSounds).toHaveBeenCalledExactlyOnceWith(page.documentElement, player);
});
