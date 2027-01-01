# UI Patterns

This document defines how UI is written in this project. The goal is a consistent, maintainable, and accessible interface.

## Language

- All three languages use the same keys in the site dictionaries (`apps/blog/src/shared/i18n/dictionaries/`) and in the homepage package (`apps/home/frontend/src/shared/i18n/{en,ja,zh}.ts`).
- All code, comments, prop names, and CSS custom properties must be in English.

## No hardcoded strings

- Every user-facing string must come from a centralized source: i18n keys, design-system tokens, or a constants file.
- Do not write labels, placeholders, or error messages directly in components.

```tsx
// ✅ Good
import { t } from 'shared/i18n';

<Button>{t('order.submit')}</Button>
```

```tsx
// ❌ Bad
<Button>Submit order</Button>
```

## No redundant copy

- Do not repeat information already shown by a title, icon, selected state, or surrounding section.
- Prefer concise labels over explanatory text when the state is self-evident.
- Remove disabled placeholder actions unless they teach a real next step.

```tsx
// ❌ Bad
<div>
  <h1>Orders</h1>
  <p>This section shows your orders.</p>
</div>
```

```tsx
// ✅ Good
<div>
  <h1>{t('orders.title')}</h1>
  <OrderList />
</div>
```

## Semantic styling

- Use semantic design tokens instead of physical colors.
- ❌ Avoid: `bg-white`, `text-black`, `zinc-500`.
- ✅ Prefer: `bg-bg`, `text-text`, `border-border`, `text-muted`.
- Theme differences must live in one place (global theme file or CSS variables). Do not scatter `dark:` or media queries across components.

## Components are small and focused

- A component should do one thing.
- Extract a new component when a file grows beyond ~300 lines or when a block is reused.
- Components receive data and callbacks through props; they do not fetch their own data unless they live in a feature slice and that is the slice's explicit responsibility.

## Layout rules

- Use Flexbox to partition the screen into stable regions (header, content, footer).
- Only designated containers scroll. Do not allow the body or arbitrary containers to scroll.
- Set `min-height: 0` on every flex container that participates in the scroll chain.
- The page root should fill the viewport (`min-h-dvh` / `h-dvh`).

## Agent skills

When building or reviewing UI, apply the project Agent Skills in [`.agents/skills/`](../../.agents/skills/). See [`docs/quality/agent-skills.md`](../quality/agent-skills.md) for the catalog.

- `make-interfaces-feel-better` and `emil-design-eng` for polish, motion, and detail work.
- `kill-ai-slop` when the UI or copy looks generic, templated, or machine-default.
- `animate` / `review-animations` / `improve-animations` when adding or auditing motion.

Do not introduce a second styling system just to apply a polish fix. Express the change in the project's existing tokens and FSD layers.

## Accessibility

- Use semantic HTML (`button`, `a`, `label`, `nav`, `main`).
- Every interactive element must have an accessible name.
- Do not build fake buttons or links with `div` + click handlers.

## Blog chrome

- **One raised layer.** On blog and subpages the header is a single floating capsule (`capsule`). Nothing inside it has a container of its own: links, the search button and the preferences button sit directly on the capsule, and the only shape within is the equal-width thumb under the current section. Do not nest a pill inside a pill.
- **Search.** Inside the raised search panel the field is a borderless recessed well (`material-field`) showing the outer `--ring` focus indicator (`:has(input:focus-visible)`). When hiding the native WebKit clear button, provide an explicit clear button inside the field. Empty queries show balanced suggestions across posts, projects, talks and pages.
- **Interface sounds.** `features/switch-sounds` defaults to off (matching upstream `AstraFoundry/design`), lazy-loads the sound library only when enabled, persists the choice under `stv:sounds`, and keeps `data-sound="off"` on its own switch.
- **Navigation.** The signature returns to the localized homepage. Keep Writing, Projects, Talks and About in the main menu. Use a native popover at narrow widths with an explicit exit transition. Put secondary links above the circular icon buttons in the footer.
- **Topic bar.** Underline tabs on a hairline with a floating raised popover menu (`#topics`), `[data-holds]` active topic echo on narrow screens and cold topics, smooth chevron rotation, and `data-astro-history="replace"`. Do not repeat the selected topic name in a giant visible heading directly above it.
- **Corners.** Panels, cards, covers and popups use `rounded-continuous-*`; pills stay pills. Inner radius = outer radius − inset.
- **Signature.** `Signature` in `shared/ui` draws the author's signature once (on load in the header, on first view in the footer) and rests on the result. Its paths are generated data in `signature.data.json`; do not edit them by hand.
- **Comments.** `features/post-comments` embeds giscus, keyed by post id so all interfaces share a thread. Settings are in `shared/config/site.ts`. The giscus GitHub app must be installed on the repository.
  - giscus loads a theme stylesheet into its iframe, which cannot read the site's styles. `/blog/giscus/{light,dark}.css` (route `src/app/pages/blog/giscus/[scheme].css.ts`) is built from the feature's palette (`theme/{light,dark}.css`, Primer color variables), its component rules (`theme/components.css`, Sunbeam's cards, underline tabs and pills), and the fonts, font stacks and tokens the route passes in.
  - giscus's stock CSS sets margins and its own focus rings on the comment box's parts. `components.css` zeroes those margins. The comment box follows Sunbeam's `PromptInput`: its border darkens on focus, with no ring or shadow, and nothing inside it draws a focus indicator. Keyboard focus outlines elsewhere in the widget use `--ring`, like Sunbeam's buttons.
  - giscus fetches the theme and fonts cross-origin; `public/_headers` serves `/blog/giscus/*` and `/_astro/*` with `Access-Control-Allow-Origin`. Without it the widget silently falls back to its default look.
  - The widget scopes its own utilities under `#__next`, so component rules start there.
  - Dev uses giscus's stock themes, since giscus cannot fetch from localhost.
- **Article layout.** Figures, embeds and code reach `--breakout` past the text column. The contents sit beside the column only from the `toc` breakpoint (`--breakpoint-toc` in `tokens.css`), with a gap of `--breakout` + 32px; below it they are a floating pill. Use `@media (width >= theme(--breakpoint-toc))` in component styles, not `@variant`: Astro scopes a component's styles before Tailwind expands `@variant`, so rules inside it lose their scope.
- **Class names.** Scoped class names must not reuse a Tailwind utility name (`ring`, `shadow`, `border`, `hidden`, …): Tailwind generates that utility and applies it on top of the scoped style.
- **Back link.** A post's header begins with a balanced top bar: an always-visible back link (`features/go-back`) on the left and `SharePost` on the right. After a committed in-site push from a non-post page, Back restores the list's scroll position via `history.back()`; otherwise it follows its link cleanly. `BreadcrumbList` remains in JSON-LD for search engines without cluttering the visible article top bar.

## Language, theme and sound menu

The header uses one native popover for language, appearance and sound. Escape, outside clicks, resize and navigation close it.

- **Language** links work without JavaScript. Keep the current language checked in ink (`--foreground`) and each name in its own language. Respect direct URLs even when the saved preference or browser language differs.
- **Dark mode** (`features/switch-theme`, `ThemeToggle`): a recessed-track + raised-knob switch (`role="switch"`), filled with ink (`--foreground`) when on. It stores `light` or `dark` under `theme`; with nothing stored the page follows the system. The new theme opens as a circle from the switch. There is no "system" option and no theme control anywhere else.
- **Sound** (`features/switch-sounds`, `SoundToggle`): same ink-checked switch (`role="switch"`), off by default, lazy-loads `@stv/design/sounds` on opt-in and persists under `stv:sounds`.

## Homepage chrome

- **Header and footer** come from the same Astro document as the writing section. On the homepage the header omits the floating capsule and signature so the avatar and display name breathe without repetition; only the quiet search and preferences triggers sit top-right. The homepage body and links are visible before hydration. See [homepage](../project/home.md).
- **Hover** is the design system's (`list-row`, `pressable`, color on text links). No custom cursor, glow or magnetic effect.
- **Avatar, note and stories.** See [the homepage](../project/home.md#notes-and-stories). The note bubble and ring are `shared/ui/avatar`; the story viewer sits on the always-dark `substrate` colors without `backdrop-filter` blur.
- **Third-party embed.** The coffee chat scheduler uses a lazy iframe with a direct link. Let its container control its height.
