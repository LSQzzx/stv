import { parseAnchor, serializeAnchor, type Anchor } from '@entities/highlight';

/**
 * Readers sign in through giscus, as for the thread under the post. giscus
 * returns to the page with the session in a `giscus` parameter and keeps it
 * in the site's `localStorage` under this key; its widget reads the same
 * entry, so signing in here signs in there and the other way round.
 */
const SESSION_KEY = 'giscus-session';
const SESSION_PARAM = 'giscus';
const AUTHORIZE_URL = 'https://giscus.app/api/oauth/authorize';

/** Moves a session giscus just handed back from the address into storage, as giscus's own script does. */
export function captureSession(): void {
  const url = new URL(location.href);
  const session = url.searchParams.get(SESSION_PARAM);
  if (!session) return;
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    // Always remove the sign-in token from the URL, even in private browsing.
  }
  url.searchParams.delete(SESSION_PARAM);
  history.replaceState(history.state, '', url);
}

export function readSession(): string | undefined {
  try {
    const saved = localStorage.getItem(SESSION_KEY);
    return saved ? (JSON.parse(saved) as string) : undefined;
  } catch {
    return undefined;
  }
}

export const forgetSession = () => localStorage.removeItem(SESSION_KEY);

/** Where to send the reader to sign in; giscus brings them back to `returnTo`. */
export const signInUrl = (returnTo: string) => `${AUTHORIZE_URL}?${new URLSearchParams({ redirect_uri: returnTo })}`;

/** A comment written before signing in, kept for the round trip through GitHub. */
const DRAFT_KEY = 'stv-note-draft';

export interface Draft {
  postId: string;
  anchor: Anchor;
  text: string;
}

export const saveDraft = ({ postId, anchor, text }: Draft) =>
  sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ postId, anchor: serializeAnchor(anchor), text }));

/** The draft left for this post, taken out of storage. */
export function takeDraft(postId: string): Draft | undefined {
  let draft: { postId: string; anchor: string; text: string };
  try {
    const saved = sessionStorage.getItem(DRAFT_KEY);
    if (!saved) return undefined;
    draft = JSON.parse(saved);
  } catch {
    return undefined;
  }
  if (draft.postId !== postId) return undefined;
  sessionStorage.removeItem(DRAFT_KEY);
  const anchor = parseAnchor(draft.anchor);
  return anchor && { postId, anchor, text: draft.text };
}
