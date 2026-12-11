# dsh-quickfind

Press `Ctrl+F` (`Cmd+F` on macOS) inside a DeepSeek Harness conversation and search
the text that is on screen, without the browser's own find bar jumping through the
whole page chrome.

```text
┌───────────────────────────────────────────────┐
│ …transcript…                                  │
│                                               │
│                        ┌────────────────────┐ │
│                        │ 在对话中查找… 2/17 │ │
│                        └────────────────────┘ │
└───────────────────────────────────────────────┘
```

## Where it helps

**Desktop app only.** The web build runs in an ordinary browser tab, where the browser's
own `Ctrl+F` already finds text in the conversation — installing this there just gives
you a second, narrower find bar.

The desktop app has no built-in find-in-page: `Ctrl+F` is unbound until this plugin is
installed. That is the case this plugin exists for.

## Install

Install from GitHub — no build step, no native dependency:

```sh
dsh plugin --profile <profile> add github:xiangshengyun/dsh-quickfind
```

Or from the app: **Plugins → Add plugin**, paste `github:xiangshengyun/dsh-quickfind`,
install, then enable.

A fresh clone works too:

```sh
dsh plugin --profile <profile> add file:/path/to/dsh-quickfind
```

## Use

| Key | Action |
| --- | --- |
| `Ctrl+F` / `Cmd+F` | Open the find bar (or focus it again) |
| type | Edit the query — **nothing is searched yet** |
| `Enter` | Search, then jump to the next match |
| `Shift+Enter` | Search, then jump to the previous match |
| `↓` / `↑` | Next / previous match |
| `Esc` | Close the bar and clear the highlight |

The first `Enter` (or arrow) runs the search; after that the keys only move between
matches. Typing deliberately does not search: in a long transcript, scanning on every
keystroke costs more than it saves.

Matches are shown with the browser's own selection, so the transcript is never
rewritten and nothing in the message rendering is disturbed. The bar shows `n/m`
once a search has run, and `无匹配` / `No matches` when the query hits nothing.

## Scope

- Search runs over the text **currently rendered** in the conversation.
- History that the transcript has not paged in yet is not searched — scroll up until
  the message you want is on screen, then search again.
- Collapsed process rows are not searched until you expand them.
- The find bar itself is not part of the search surface.

This is a deliberate trade: the plugin only reads what the user can already see, so it
never pulls state out of the host and never lies about matches it cannot show you.

## How it works

`client.js` registers a browser module through `window.__ModuleLoader__`, then injects
one entry into the host's `conversation.composer.dock` list slot — the same slot the
composer's token/activity statistics use. The entry renders the find bar; the shortcut
is a capture-phase `keydown` listener on the document.

Search walks text nodes inside `[data-conversation-scroll]`, skipping hidden elements
and the find bar, builds a `Range` per match, and reveals the current one by selecting
it and scrolling its box to the middle of the scrollport.

`index.js` exports an empty `apply()` — this plugin is browser-only, and the Cordis
half exists only so the bundle patch can insert a row.

## Files

| File | Purpose |
| --- | --- |
| `package.json` | `dsh.bundle` patch + `dsh.client` browser entry |
| `cordis.patch.yml` | Inserts the `quickfind` row into the host |
| `client.js` | The find bar, the shortcut, the search |
| `index.js` | Empty server-side `apply()` |
| `locale/*.json` | Plugin title/description shown by the host |

## Uninstall

```sh
dsh plugin --profile <profile> remove dsh-quickfind
```

## License

MIT
