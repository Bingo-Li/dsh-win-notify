import { spawnSync } from 'node:child_process'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { dirname, join } from 'node:path'
import { appendFileSync } from 'node:fs'
import { createRequire } from 'node:module'

export const name = 'dsh-win-notify'

const HERE = dirname(fileURLToPath(import.meta.url))
const SCRIPT = join(HERE, 'notify.ps1')
const PS = join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')
const LOG = join(HERE, 'notify-debug.log')
const debug = (msg) => { try { appendFileSync(LOG, `[${new Date().toISOString()}] ${msg}\n`) } catch {} }
debug(`LOADED pid=${process.pid} PS=${PS} SCRIPT=${SCRIPT} SystemRoot=${process.env.SystemRoot || 'UNSET'}`)

const DEFAULTS = {
  enabled: true,
  notifyOnComplete: true,
  notifyOnApproval: true,
  notifyOnError: false,
  notifySubagents: false,
  dedupeMs: 1500,
  sessionIds: [],
}

// Load schemastery from the profile's node_modules via ESM import(). This
// plugin's realpath is the workspace, whose upward chain has no schemastery.
// A CJS createRequire() raced cosmokit's ESM init ("not yet fully loaded"),
// leaving Config undefined and hiding this namespace from the Settings service.
// ESM import() waits for dependencies and shares the loader's module instance.
let Z
try {
  const profileDir = process.env.DSH_PROFILE_DIR || 'C:\\Users\\bingo\\.dsh\\profiles\\desktop'
  const req = createRequire(join(profileDir, 'node_modules', 'dsh-win-notify', 'index.js'))
  const cjsPath = req.resolve('@deepseek-ai/schemastery')
  const esmUrl = pathToFileURL(cjsPath.replace(/index\.cjs$/, 'index.mjs')).href
  const mod = await import(esmUrl)
  Z = mod.default || mod
  debug(`SCHEMA_LOAD_OK url=${esmUrl} keys=${Object.keys(Z || {}).slice(0, 6).join(',')}`)
} catch (e) {
  debug(`SCHEMA_LOAD_ERR ${e && e.message}`)
}

// Every field is volatile so the Plugins panel renders an editable config page
// and edits apply in place without a host restart.
export const Config = Z ? Z.object({
  enabled: Z.boolean().default(true).volatile(),
  notifyOnComplete: Z.boolean().default(true).volatile(),
  notifyOnApproval: Z.boolean().default(true).volatile(),
  notifyOnError: Z.boolean().default(false).volatile(),
  notifySubagents: Z.boolean().default(false).volatile(),
  dedupeMs: Z.number().min(0).default(1500).volatile(),
  sessionIds: Z.array(Z.string()).default([]).volatile(),
}) : undefined

// Volatile schema values are wrapper objects whose .get() reads the live value.
// Unwrap through getters so a config-page edit takes effect without reloading.
const unwrap = (v) => (v && typeof v === 'object' && typeof v.get === 'function') ? v.get() : v
function normalizeConfig(raw) {
  const merged = { ...DEFAULTS, ...raw }
  const out = {}
  for (const key of Object.keys(DEFAULTS)) {
    Object.defineProperty(out, key, { enumerable: true, get() { return unwrap(merged[key]) } })
  }
  return out
}

function fire(title, message, kind, config, last) {
  if (config.enabled === false) { debug(`SKIP disabled`); return }
  const key = `${kind}|${title}|${message}`
  const now = Date.now()
  if (now - (last.get(key) || 0) < config.dedupeMs) { debug(`SKIP dedupe ${key}`); return }
  last.set(key, now)
  debug(`FIRE ${kind} | ${title} | ${message}`)
  try {
    const r = spawnSync(PS, [
      '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', SCRIPT,
      '-Title', String(title), '-Message', String(message), '-Kind', String(kind),
    ], { encoding: 'utf8', windowsHide: true, timeout: 15000 })
    debug(`SPAWN_DONE status=${r.status} err=${r.error ? r.error.message : 'none'} out=${(r.stdout || '').trim().slice(0, 120)}`)
  } catch (e) {
    debug(`FIRE_ERR ${e && e.message}`)
    // 通知失败不应影响宿主
  }
}

export function apply(ctx, rawConfig = {}) {
  const config = normalizeConfig(rawConfig)
  const last = new Map()
  const titles = new Map()

  // DSH marks delegated/background child sessions with header.origin==="subagent"
  // (see @deepseek-ai/dsh-agent-loop types/agent.js hasApiSessionSubagentOwner).
  // By default skip them so only the user's own tasks raise a notification.
  const isSubagent = (session) => {
    const h = session && (session.header || session.data?.header)
    return !!(h && (h.origin === 'subagent' || h.parentSession !== undefined))
  }
  const allowed = (session) => {
    if (isSubagent(session) && config.notifySubagents === false) {
      debug(`SKIP subagent session=${session && session.id}`)
      return false
    }
    const list = config.sessionIds
    return !Array.isArray(list) || list.length === 0 || list.includes(session?.id)
  }

  debug(`APPLIED config=${JSON.stringify(config)}`)
  ctx.on('session/event', (session, event) => {
    const sh = session && (session.header || session.data?.header)
    debug(`EVENT type=${event && event.type} kind=${event && event.data && event.data.reason && event.data.reason.kind} session=${session && session.id} origin=${sh && sh.origin} parent=${sh && sh.parentSession} sub=${isSubagent(session)}`)
    if (!event || !session || !allowed(session)) return
    const type = event.type
    const data = event.data || {}

    // 记录会话标题：优先用 session/title，否则用第一条用户消息兜底
    const sid = session.id
    if (type === 'session/title' && data.title) {
      titles.set(sid, String(data.title))
    } else if (type === 'user/message' && !titles.has(sid)) {
      const blocks = data.content || (data.message && data.message.content)
      let text = ''
      if (Array.isArray(blocks)) {
        text = blocks.filter((b) => b && b.type === 'text').map((b) => b.text).join(' ')
      } else if (typeof data.text === 'string') {
        text = data.text
      }
      if (text) titles.set(sid, String(text).replace(/\s+/g, ' ').slice(0, 60))
    }

    const label = () => titles.get(sid) || `会话 ${String(sid).slice(0, 12)}`

    if (type === 'approval/asked' && config.notifyOnApproval !== false) {
      const tool = data.toolName || '未知工具'
      const reason = data.reason ? ` — ${String(data.reason).slice(0, 120)}` : ''
      fire('DSH 需要审批', `${tool}${reason}`, 'approval', config, last)
      return
    }

    if (type === 'turn/end') {
      const kind = data.reason?.kind
      if (kind === 'completed' && config.notifyOnComplete !== false) {
        fire('DSH 任务完成', `${label()} · 已完成`, 'complete', config, last)
      } else if (config.notifyOnError !== false && ['error', 'aborted', 'blocked', 'max-tokens'].includes(kind)) {
        fire('DSH 任务结束', `${label()} · ${kind}`, 'error', config, last)
      }
    }
  })
}
