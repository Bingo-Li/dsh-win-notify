# DSH Windows Notifications

Get a native Windows Toast notification whenever a DeepSeek Harness (DSH) task finishes or a tool call needs your approval. DSH itself has no built-in desktop notification for these events; this bundle fills that gap.

Zero third-party dependencies. It calls the Windows WinRT `ToastNotificationManager` through a small PowerShell script. Notification failures are swallowed and never affect the host.

> Windows only. Requires Windows PowerShell 5.1 (`powershell.exe`) and a WinRT-capable Windows build.

## Features

- Task completion toast — fires on the end of a normal agent turn.
- Approval toast — fires when a tool call asks for your approval.
- Optional error toast — for aborted / blocked / error / max-token turns (off by default).
- Human-readable task name in the message body instead of the raw `session-xxxx` id.
- Long display duration plus the system notification sound, so a toast is less likely to be missed.
- In-memory deduplication to avoid duplicate toasts within a short window.

## Install

From the DSH Plugins page, use **Add plugin** and point it at this directory, or install from a market index entry with:

```
plugin_manager install_bundle  target=<package directory or npm spec>
```

The bundle is declared as a Host-only Cordis plugin (`dsh.bundle.patch -> ./cordis.patch.yml`). Installation reports `restart-required`: restart DSH once to load the plugin module. Changes to `notify.ps1` are read on every invocation and take effect immediately, without a restart.

## Triggers

| Event | Condition | Config switch |
|---|---|---|
| `approval/asked` | A tool call needs approval | `notifyOnApproval` (default `true`) |
| `turn/end` | `reason.kind === 'completed'` | `notifyOnComplete` (default `true`) |
| `turn/end` | `error` / `aborted` / `blocked` / `max-tokens` | `notifyOnError` (default `false`) |

## Configuration

Open **Plugins** in the DSH sidebar, find **Windows Desktop Notifications** (dsh-win-notify), and click **Configure**. The graphical page edits these seven fields live and saves them back to your profile patch — no restart needed. The page is a tree: **Enable notifications** is the root switch, and the four trigger switches plus the two advanced fields sit beneath it — when the root is unchecked they are disabled and greyed out. You can still set them on the plugin's row in `cordis.patch.yml` before first load; changing that file requires a DSH restart.

| Key | Default | Meaning |
|---|---|---|
| `enabled` | `true` | Master switch. |
| `notifyOnComplete` | `true` | Toast on a completed turn. |
| `notifyOnApproval` | `true` | Toast when approval is requested. |
| `notifyOnError` | `false` | Toast on abnormal turn endings. |
| `notifySubagents` | `false` | Also toast for background subagent/sub-session turns. Off by default so only your own tasks notify. Set `true` to restore notifications for delegated work. |
| `dedupeMs` | `1500` | Suppress identical toasts inside this window (ms). |
| `sessionIds` | `[]` | Only notify for these session ids. Empty means all sessions. |

## Task name shown in the toast

The message body uses the session title rather than the raw `session-xxxx` id. The plugin keeps one cached title per session:

1. On `session/title` (`data.title`), the formal title updates the cache — the preferred source.
2. Without a title event, the first `user/message` is used: text blocks (`type === 'text'`) are joined from `data.content`, whitespace is collapsed, and the result is truncated to 60 characters.
3. If neither exists, it falls back to `会话 <first 12 id characters>`.

The cache is in memory, keyed by session id, and resets when DSH restarts. A completed task displays e.g. `My task · 已完成`.

## Display duration and sound

`notify.ps1` uses `duration="long"` and plays `ms-winsoundevent:Notification.Default`, so the banner stays longer and is audible. Press `Win+N` to open the notification center if you missed a toast.

## Implementation notes

- `index.js` subscribes to the host's `session/event` waterfall via `ctx.on('session/event', (session, event) => {})` and updates the title cache and trigger logic there.
- The toast is invoked with `spawnSync` calling `notify.ps1`. The earlier `spawn` + `detached` + `stdio:'ignore'` combination did not surface toasts reliably under the DSH host; the synchronous form is stable (returns in a few hundred ms).
- `notify.ps1` loads the WinRT `ToastNotificationManager` and `XmlDocument` types, XML-escapes the title and message, and shows a `ToastText02` toast with app id `{1AC14E77-02E7-4E5D-B744-2EB1AE5198B7}\WindowsPowerShell\v1.0\powershell.exe`.

## Debug logs

Two plain-text logs live in the plugin directory:

- `notify-debug.log` — plugin load, applied config, every `session/event`, and each fire/spawn decision.
- `notify-toast.log` — every `notify.ps1` call and its `TOAST_OK` / `TOAST_ERR` result.

If a toast does not appear, check these two files first: `LOADED` + `APPLIED` confirm the module is live, `EVENT` lines confirm the host is dispatching events, and `TOAST_OK` confirms Windows accepted the toast.

## License

MIT.

## Install from DSH market index

Add this index URL in **Plugins → Discover → Add index**:

```
https://raw.githubusercontent.com/Bingo-Li/dsh-win-notify/main/market-index.json
```

Then find **Windows Desktop Notifications (dsh-win-notify)** in the list and install `0.1.0`. Restart DSH once after install, then open **Plugins → dsh-win-notify → Configure** to set the notification triggers. The package source is https://github.com/Bingo-Li/dsh-win-notify .