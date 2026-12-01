# Windows 桌面通知

在任务完成或需要审批时，通过 Windows Toast 弹出系统通知。

## 触发条件

- `approval/asked`：有工具调用需要你审批时，弹出「DSH 需要审批」。
- `turn/end` 且 `reason.kind === completed`：一轮任务完成时，弹出「DSH 任务完成」。
- `turn/end` 且结果为 error / aborted / blocked / max-tokens：可选，默认关闭。

## 配置

在插件配置里可调整：

- `enabled`：总开关，默认 true。
- `notifyOnComplete`：任务完成时通知，默认 true。
- `notifyOnApproval`：需要审批时通知，默认 true。
- `notifyOnError`：异常结束时通知，默认 false。
- `notifySubagents`：是否为后台子 agent / 子会话的完成也弹通知，默认 false。DSH 用 `session.header.origin === 'subagent'` 标记委派的子会话；默认过滤掉它们，只通知你自己的任务。设为 true 可恢复对子任务的通知。
- `dedupeMs`：相同内容去重窗口（毫秒），默认 1500。
- `sessionIds`：只通知指定会话；留空表示全部会话。

## 通知里显示的任务名

通知正文用会话标题代替那串 `session-xxxx` 标识。插件按会话缓存标题，规则如下：

- 收到 `session/title` 事件（data.title）时，用正式标题更新缓存；这是首选来源。
- 没有标题事件时，用该会话第一条 `user/message` 的文本兜底：从 `data.content` 里筛 `type === 'text'` 的块拼接，压掉空白后截取前 60 字。
- 两者都没有时，回退为 `会话 <id 前 12 位>`。

任务完成通知形如 `Windows 桌面通知插件 · 已完成`。缓存按会话 id 存于内存，重启 DSH 后清空并重新积累。

## 显示时长与提示音

`notify.ps1` 用 `duration="long"`（比 short 停留更久）并播放系统默认提示音 `ms-winsoundevent:Notification.Default`，避免通知一闪而过。仍看不到时，可打开通知中心（Win+N）查看。

## 实现

通知通过 `notify.ps1` 调用 Windows 内置 WinRT `ToastNotificationManager`，无需安装 BurntToast 或第三方依赖。插件只监听 `session/event` 持久化事件；Toast 用 `spawnSync` 同步调用（试过 `spawn` + `detached` + `stdio:'ignore'` 的组合在宿主环境下弹不出来），通知失败静默处理，不影响宿主运行。

调试日志：`notify-debug.log`（事件与触发链）、`notify-toast.log`（每次 Toast 脚本调用结果），均在本插件目录。
