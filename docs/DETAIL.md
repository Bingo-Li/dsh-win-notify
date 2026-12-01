# Windows Desktop Notifications

Windows Toast notifications when a task completes or needs approval.

## Triggers

- `approval/asked`: a tool call needs your approval.
- `turn/end` with `reason.kind === completed`: a turn finished.
- `turn/end` with error / aborted / blocked / max-tokens: optional, off by default.

## Config

- `enabled` (default true)
- `notifyOnComplete` (default true)
- `notifyOnApproval` (default true)
- `notifyOnError` (default false)
- `notifySubagents` (default false) — also toast for background subagent/sub-session turns. DSH marks delegated sessions with `session.header.origin === 'subagent'`; they are filtered out by default so only your own tasks notify. Set `true` to restore them.
- `dedupeMs` (default 1500)
- `sessionIds` (empty = all sessions)

## Task name in notifications

The message body uses the session title instead of the raw `session-xxxx` id. The plugin caches a title per session:

- On `session/title` (data.title), the formal title updates the cache — the preferred source.
- Without a title event, the first `user/message` is used: text blocks (`type === 'text'`) are joined from `data.content`, whitespace collapsed, truncated to 60 chars.
- If neither exists, it falls back to `会话 <first 12 id chars>`.

A completed task reads e.g. `Windows 桌面通知插件 · 已完成`. The cache is in-memory per session id and resets on DSH restart.

## Display duration and sound

`notify.ps1` uses `duration="long"` and plays the system sound `ms-winsoundevent:Notification.Default`, so the banner is less likely to be missed. Use Win+N to check the notification center if needed.

## Implementation

Uses built-in Windows WinRT `ToastNotificationManager` via `notify.ps1`; no third-party dependency. Toast is invoked with `spawnSync` (the `spawn` + `detached` + `stdio:'ignore'` combination failed to surface toasts under the host); notification failures are swallowed and never affect the host.

Debug logs: `notify-debug.log` (events and trigger chain) and `notify-toast.log` (each toast call), both in the plugin directory.
