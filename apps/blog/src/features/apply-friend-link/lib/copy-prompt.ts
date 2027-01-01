const RESET_AFTER_MS = 2200;

async function writeClipboard(text: string): Promise<boolean> {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to legacy textarea selection for restricted clipboard contexts.
    }
  }
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.append(textarea);
  textarea.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } finally {
    textarea.remove();
  }
  return ok;
}

/** Wires copy-prompt interactions for all `[data-friend-apply]` cards on the page. */
export function initFriendApply(root: ParentNode = document): () => void {
  const controller = new AbortController();
  const { signal } = controller;
  const timers = new Map<HTMLButtonElement, number>();

  for (const card of root.querySelectorAll<HTMLElement>('[data-friend-apply]')) {
    const button = card.querySelector<HTMLButtonElement>('[data-apply-copy]');
    const label = card.querySelector<HTMLElement>('[data-apply-copy-label]');
    const promptEl = card.querySelector<HTMLElement>('[data-apply-prompt]');
    const live = card.querySelector<HTMLElement>('[data-apply-live]');
    if (!button || !label || !promptEl) continue;

    const copyLabel = button.dataset.labelCopy ?? '';
    const copiedLabel = button.dataset.labelCopied ?? '';

    button.addEventListener(
      'click',
      async () => {
        const text = promptEl.textContent?.trim() ?? '';
        if (!text) return;
        const ok = await writeClipboard(text);
        if (!ok) return;

        button.dataset.copied = '';
        button.setAttribute('aria-label', copiedLabel);
        label.textContent = copiedLabel;
        if (live) live.textContent = copiedLabel;

        const existing = timers.get(button);
        if (existing) clearTimeout(existing);
        timers.set(
          button,
          window.setTimeout(() => {
            delete button.dataset.copied;
            button.setAttribute('aria-label', copyLabel);
            label.textContent = copyLabel;
            if (live) live.textContent = '';
            timers.delete(button);
          }, RESET_AFTER_MS),
        );
      },
      { signal },
    );
  }

  return () => {
    controller.abort();
    timers.forEach((id) => clearTimeout(id));
    timers.clear();
  };
}
