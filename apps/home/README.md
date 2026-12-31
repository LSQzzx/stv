# @stv/home

Astro renders the [homepage](../../docs/project/home.md) at <https://stv.pm/> in English, Japanese and Chinese. The package root exports the static React page and its metadata. Only the avatar, playlist and photo wall hydrate, through the `/avatar`, `/player` and `/gallery` package entry points.

- Site builds use the checked-in `photos.json`. See [refreshing the gallery](../../docs/operations/local-dev.md#updating-the-gallery) for the Unsplash adapter.
- The browser loads the GitHub avatar and reads [notes and stories](../../docs/project/home.md#notes-and-stories) from GitHub issues. Run `pnpm expire:moments` to close expired issues.
- `worker/` hosts the [Telegram stories bot](../../docs/project/home.md#stories-from-telegram). See [deployment](../../docs/operations/deployment.md#stories-bot) for setup.
