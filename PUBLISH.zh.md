# 发布到 DSH 市场（说明）

## 关键事实：DSH 没有中央官方市场

查证安装版本 `dsh 0.2.2-rc.5` 自带文档得到：

- `dsh-experimental-plugin-market-bundle/README.md` 明确写着：**"There is no official index; Discover lists only the index sources the user adds."**
- 市场服务 `dsh-plugin-market` 只读取**用户自己配置的索引 URL**，不内置任何官方索引。
- 所以"推上 dsh market"的实际含义是：**把包托管到可公开访问的地方（npm 或 Git 仓库）→ 提供一个符合 format-1 的索引 JSON → 让用户在插件页的 Discover 里添加这个索引 URL**。分发是"索引 URL 分享制"，不是提审上架制。

## 本目录已备好的产物

| 文件 | 作用 |
|---|---|
| `README.md` | 英文说明（Discover 详情页会读它） |
| `market-index.json` | format-1 索引文件，已用 DSH 自带 `parseMarketIndex` 校验通过 |
| `package.json` | 已把 README.md 加进 `files` |
| `docs/DETAIL.md` / `DETAIL.zh.md` | 插件详情页中英文 |
| `locale/en.json` / `zh.json` | 展示元数据 |

## 发布步骤

### 1. 托管包（二选一）

- **Git（推荐，免费）**：把整个 `dsh-win-notify` 目录推到一个公开 Git 仓库（GitHub/GitLab）。记下仓库 URL 和这次发布的 **40 位 commit SHA**。
- **npm**：`npm publish`（需要把 `name` 改成 npm 上未被占用的名字；当前 `dsh-win-notify` 未验证是否占用）。索引里 `source.type` 改成 `npm`。

### 2. 填真实索引字段

编辑 `market-index.json` 的 `versions[0].source`，把占位值换成真实值：

```json
"source": {
  "type": "git",
  "url": "https://github.com/<你的账号>/dsh-win-notify.git",
  "commit": "<真实的 40 位 commit SHA>"
}
```

`publishTimestamp` 是 Unix 秒，保持为发布时间。`engines.dsh` 当前是 `>=0.2.0 <0.3.0`，与安装版本 `0.2.2-rc.5` 兼容。

> Git 方式要求仓库允许按 commit SHA 拉取（`uploadpack.allowReachableSHA1InWant` / `allowAnySHA1InWant`）；GitHub 和 GitLab 默认允许。

### 3. 托管索引文件

把 `market-index.json` 放到一个 publicly 可访问的 **http(s) 直链**，例如：
- GitHub：`https://raw.githubusercontent.com/<账号>/<仓库>/main/market-index.json`
- 或仓库的 GitHub Pages

注意：索引 URL 必须是最终地址，DSH 拒绝重定向；不能带凭据或 fragment。

### 4. 用户添加索引源

1. Web 侧边栏打开 **Plugins** → **Experimental plugins** 下开启 **Custom plugin indexes**（这会自动挂载 `plugin_market` 服务和 Discover 标签页）。
2. 切到 **Discover** 标签 → 添加上面的索引 URL。
3. 之后就能搜索到 `dsh-win-notify` 并安装。

命令行等价做法（Creator 预设带 `plugin_market` 工具时）：
```
plugin_market          列出索引 / 搜索插件
setIndexes([url])      添加索引源（通过插件页设置项）
plugin_manager install_bundle  target=<索引条目返回的 target>
```
Discover 条目自带 `install` 参数，直接传给 `plugin_manager install_bundle` 即可。

## 索引格式参考

`market-index.json` 遵循 format-1，字段含义（来自 `@deepseek-ai/dsh-plugin-market-index`）：

- `format`: 固定 `1`
- `title` / `description`: `LocalizedText`，即字符串或 `{ "en": "...", "zh": "..." }`
- `metadata.categories / labels / sortKeys`: 声明表，本索引为空
- `plugins[].name`: npm 包名，索引内唯一
- `plugins[].versions[]`: `version`（SemVer）、`publishTimestamp`（Unix 秒）、`source`（npm 或 commit 固定的 git）、`engines.dsh`（SemVer 范围）

已用校验器验证当前文件：**VALID**。修改 source 占位值后建议再校验一次。

## 如何配置本插件

打开 DSH 侧栏的 **Plugins**，找到 **Windows Desktop Notifications**（dsh-win-notify），点 **Configure**。图形配置页可直接改下面七个值，保存后写回你的 profile patch，**实时生效、无需重启**（配置字段是 `.volatile()`，Host 半用 getter live 读取）。

| 字段 | 默认 | 含义 |
|---|---|---|
| `enabled` | `true` | 主开关 |
| `notifyOnComplete` | `true` | 任务完成时弹通知 |
| `notifyOnApproval` | `true` | 需要审批时弹通知 |
| `notifyOnError` | `false` | 异常结束（error/aborted/blocked/max-tokens）时弹通知 |
| `notifySubagents` | `false` | 后台子 agent / 子会话完成也弹通知，默认关——只通知你自己的任务。DSH 用 `session.header.origin === 'subagent'` 标记委派子会话；设 true 恢复对子任务的通知 |
| `dedupeMs` | `1500` | 这段时间内相同通知去重（毫秒） |
| `sessionIds` | `[]` | 只对这些会话 id 生效；空 = 全部 |

配置页由 Web 半 `client.js` 注册 `plugins.row.config`（key=`dsh-win-notify#dsh-win-notify`），Host 半 `index.js` 导出 7 字段全 `.volatile()` 的 `Config` schema，保存走 `configEditor` 写回 profile patch——不直接改 profile 文件，所以升级不会被覆盖。

首次加载前也可直接改插件 bundle 的 `cordis.patch.yml` 第 5–11 行 `config` 段；改这个文件需要**重启 DSH**。例外：`notify.ps1`（通知样式/声音/停留时长）每次弹通知都实时读取，改了立即生效。

排查通知问题时看插件目录下的两个日志：`notify-debug.log`（事件与触发链）、`notify-toast.log`（每次 Toast 调用）。
