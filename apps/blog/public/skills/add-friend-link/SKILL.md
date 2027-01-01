---
name: add-friend-link
description: Interactively add a friend link to stv.pm (stvlynn/stv) by creating content/friends/<slug>.yaml, validating schema and reachability, and opening a Pull Request.
---

# Add a Friend Link to stv.pm

Use this skill when someone asks you to add their blog or site to the Friends page on `https://stv.pm`.

Repository: `https://github.com/stvlynn/stv`
Data directory: `content/friends/*.yaml` (one file per site)
Canonical skill URL: `https://stv.pm/skills/add-friend-link/SKILL.md`

## Step 1: Collect information interactively

Ask the user step by step. Never fabricate descriptions, avatars, feeds, or social handles.

### 1. Required fields (ask first)

- `name`: Display name of the site or author (e.g., `Example Blog`).
- `url`: Full canonical URL starting with `http://` or `https://` (e.g., `https://example.com/`).

### 2. Optional site details (ask next)

- `description`: Either a single short string, or a localized map with all three keys: `zh`, `en`, `ja`.
- `avatar`: Direct `http://` or `https://` URL to an avatar or logo image.
- `feed`: Direct `http://` or `https://` URL to an RSS or Atom feed.
- `tags`: Up to 4 short tags (each 24 characters or fewer), e.g., `[design, systems]`.

### 3. Optional social profiles (ask next)

All social fields are optional. Users may provide either a full URL or a bare handle:

- `x`: X / Twitter profile URL or `@handle`
- `telegram`: Telegram URL or `@handle`
- `github`: GitHub URL or username
- `threads`: Threads URL or `@handle`
- `bluesky`: Bluesky URL or handle (`@alice.bsky.social` or `@alice.dev`)
- `mastodon`: Mastodon profile URL or `@user@instance.tld`
- `bilibili`: Bilibili space URL or numeric UID
- `youtube`: YouTube channel URL, `@handle`, or channel ID
- `email`: Email address (or `mailto:` URL)

Never include `javascript:` or `data:` URLs.

## Step 2: Verify the site is reachable

Before editing files, confirm that the submitted `url` responds over HTTP(S) (for example with `curl -fsSIL --max-time 10 "<url>"` or by running the checker script in Step 4). If the site is unreachable, stop and let the user know before opening a PR.

## Step 3: Create `content/friends/<slug>.yaml`

1. Choose a unique lowercase kebab-case slug matching `/^[a-z0-9][a-z0-9-]*$/` (e.g., `example-blog`).
2. Confirm `content/friends/<slug>.yaml` does not already exist and that the URL is not duplicated by another file in `content/friends/`.
3. Write the YAML file with only the fields the user provided (omit empty optional fields):

```yaml
name: Example Blog
url: https://example.com/
group: friends
description:
  zh: 一句简短的中文介绍。
  en: A short English description.
  ja: 短い日本語の紹介。
avatar: https://example.com/avatar.png
feed: https://example.com/rss.xml
tags: [writing, systems]
socials:
  x: "@example"
  telegram: "@example"
  github: example
  email: hi@example.com
hidden: false
```

Notes:
- Keep `group: friends` for friend link submissions.
- Keep `hidden: false` (do not set `hiddenReason` or `lastChecked`).
- Omit `order` unless the maintainer explicitly asks for one.

## Step 4: Validate and check reachability

Run the zero-dependency validator from the repository root (Node 22+):

```bash
node apps/blog/scripts/check-friends.ts --validate
node apps/blog/scripts/check-friends.ts --pr "content/friends/<slug>.yaml"
```

Fix any reported validation issues (slug format, duplicate URL, tag count/length, invalid social handle/URL, or unreachable site) before committing.

## Step 5: Branch, commit, push, and open a Pull Request

1. Fork `stvlynn/stv` if you do not have write access, and create a new branch (e.g., `feat/friend-<slug>`).
2. Commit only your new file:

```bash
git add "content/friends/<slug>.yaml"
git commit -m "feat(friends): add <slug>"
```

3. Push the branch and open a Pull Request against `main` on `stvlynn/stv` with a short summary:

```markdown
## Add friend link: <name>

- File: `content/friends/<slug>.yaml`
- URL: <url>
- Description: <provided or none>
- Feed: <provided or none>
- Socials: <list of platforms provided or none>

### Verification
- [x] `node apps/blog/scripts/check-friends.ts --validate`
- [x] `node apps/blog/scripts/check-friends.ts --pr content/friends/<slug>.yaml`
```

## Step 6: Tell the user what happens next

Explain clearly to the user:
- CI validates the PR schema, checks for duplicate URLs, and verifies the new link is reachable over HTTP(S).
- After merge, scheduled CI runs daily to check reachability across all friend links.
- Sites that become unreachable are automatically marked `hidden: true` with a reason and check date, and are automatically restored (`hidden: false`) when they come back online.
