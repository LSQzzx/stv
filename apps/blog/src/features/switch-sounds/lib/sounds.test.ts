import { afterEach, expect, it, vi } from 'vitest';

const audio = vi.hoisted(() => ({
  play: vi.fn(),
  dispose: vi.fn(),
  unbind: vi.fn(),
  bind: vi.fn(),
}));
vi.mock('@stv/design/sounds', () => ({
  createSoundPlayer: () => audio,
  bindSounds: () => {
    audio.bind();
    return audio.unbind;
  },
}));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
  vi.resetModules();
});

it('cancels a late sound import and keeps one binding across swaps', async () => {
  const button = Object.assign(new EventTarget(), { setAttribute: vi.fn() });
  vi.stubGlobal('document', { querySelector: () => button, documentElement: {} });
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: vi.fn() });
  const { initSounds } = await import('./sounds');
  const click = () => button.dispatchEvent(new Event('click'));
  const detach = initSounds();
  click();
  click();
  await vi.dynamicImportSettled();
  expect(audio.bind).not.toHaveBeenCalled();
  expect(button.setAttribute).toHaveBeenLastCalledWith('aria-checked', 'false');

  click();
  await vi.dynamicImportSettled();
  expect(audio.play).toHaveBeenCalledOnce();
  detach?.();
  const cleanup = initSounds();
  expect(audio.bind).toHaveBeenCalledOnce();
  expect(button.setAttribute).toHaveBeenLastCalledWith('aria-checked', 'true');
  click();
  expect(audio.unbind).toHaveBeenCalledOnce();
  expect(audio.dispose).toHaveBeenCalledOnce();
  cleanup?.();
});
