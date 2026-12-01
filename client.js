window.__ModuleLoader__.load({
  id: 'dsh-win-notify',
  factory(require) {
    // Only baseline module-table words are required here. Hand-written client
    // bundles have no build-time external analysis, so requiring a library that
    // is not a graph row / seed word throws and aborts apply(). `react` is a
    // platform seed; `slots` and `configForms` are cordis services reached via
    // ctx, not via require().
    const React = require('react')
    const h = React.createElement

    const NS = 'dsh-win-notify'
    const ROW_KEY = 'dsh-win-notify#dsh-win-notify'
    const LINE = 'rgba(128,128,128,0.30)'

    function fieldRow(key, title, desc, control, tree) {
      return h('div', {
        key,
        style: {
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          gap: 12, padding: tree ? '6px 0 6px 16px' : '8px 0',
          position: 'relative',
        },
      },
        tree ? h('span', {
          style: {
            position: 'absolute', left: -12, top: '50%', width: 12, height: 1,
            background: LINE,
          },
        }) : null,
        h('div', { style: { minWidth: 0 } },
          h('div', { style: { fontWeight: 500 } }, title),
          h('div', { style: { opacity: 0.65, fontSize: 12, marginTop: 2 } }, desc)),
        control)
    }

    function NotifySettings(props) {
      const cfg = props.cfgForm
      const [snap, setSnap] = React.useState(() => cfg.getSnapshot())
      React.useEffect(() => cfg.subscribe(() => setSnap(cfg.getSnapshot())), [cfg])

      if (props.view === 'summary') return h('span', null, 'Windows 桌面通知')

      const value = (snap && snap.value) || {}
      const status = snap && snap.status
      const readOnly = status !== 'ready' || snap.writable === false
      const banner = status === 'unavailable' ? '当前不可用'
        : (snap && snap.writable === false ? '只读' : '')

      const enabled = value.enabled === true
      // Master switch off (or form not ready) locks every dependent control.
      const dependent = readOnly || !enabled

      const checkbox = (key, checked, disabled) => h('input', {
        type: 'checkbox', checked, disabled,
        onChange: (e) => cfg.set(key, e.target.checked),
      })

      return h('div', { style: { display: 'flex', flexDirection: 'column', gap: 2 } },
        banner ? h('div', { style: { opacity: 0.7, marginBottom: 6 } }, banner) : null,

        // Root switch — the only always-live checkbox.
        fieldRow('enabled', '启用通知', '任务完成或需要审批时弹出 Windows 通知',
          checkbox('enabled', enabled, readOnly)),

        // Children of the root switch: a left rail plus branch ticks make the
        // parent/child relation explicit instead of seven flat, competing rows.
        h('div', {
          style: {
            margin: '2px 0 10px 10px', paddingLeft: 12,
            borderLeft: `2px solid ${LINE}`,
            opacity: dependent ? 0.5 : 1,
            transition: 'opacity 120ms ease',
          },
        },
          h('div', {
            style: { fontSize: 11, opacity: 0.6, paddingLeft: 16, marginBottom: 2 },
          }, enabled ? '触发时机' : '启用通知后可配置'),
          fieldRow('notifyOnComplete', '任务完成时通知', '一轮任务成功完成时通知',
            checkbox('notifyOnComplete', value.notifyOnComplete === true, dependent), true),
          fieldRow('notifyOnApproval', '需要审批时通知', '工具调用需要人工审批时通知',
            checkbox('notifyOnApproval', value.notifyOnApproval === true, dependent), true),
          fieldRow('notifyOnError', '异常结束时通知', '任务出错、中止或阻塞时通知',
            checkbox('notifyOnError', value.notifyOnError === true, dependent), true),
          fieldRow('notifySubagents', '子任务完成时通知', '后台子 agent / 子会话完成也弹通知（默认关闭）',
            checkbox('notifySubagents', value.notifySubagents === true, dependent), true)),

        // Advanced settings — gated by the root switch as well.
        h('div', {
          style: {
            borderTop: '1px solid rgba(128,128,128,0.18)',
            paddingTop: 8, opacity: dependent ? 0.5 : 1,
            transition: 'opacity 120ms ease',
          },
        },
          h('div', { style: { fontWeight: 600, marginBottom: 4 } }, '高级设置'),
          fieldRow('dedupeMs', '去重间隔（毫秒）', '相同通知在该时间内只弹一次',
            h('input', {
              type: 'number', min: 0, disabled: dependent,
              value: value.dedupeMs == null ? '' : String(value.dedupeMs),
              style: { width: 130, padding: '4px 8px' },
              onChange: (e) => {
                const n = Number(e.target.value)
                if (e.target.value.trim() !== '' && Number.isFinite(n)) cfg.set('dedupeMs', n)
              },
            })),
          fieldRow('sessionIds', '会话 ID 白名单', '逗号分隔；留空表示全部会话',
            h('input', {
              type: 'text', disabled: dependent,
              value: Array.isArray(value.sessionIds) ? value.sessionIds.join(', ') : '',
              placeholder: '留空 = 全部会话', style: { width: 250, padding: '4px 8px' },
              onChange: (e) => {
                cfg.set('sessionIds', e.target.value.split(',').map((s) => s.trim()).filter(Boolean))
              },
            }))))
    }

    return {
      inject: ['slots', 'configForms'],
      apply(ctx) {
        const cfg = ctx.configForms.get(NS)
        const Component = (props) => h(NotifySettings, { ...props, cfgForm: cfg })
        ctx.slots.inject('plugins.row.config', () => ctx.slots.register({
          name: 'plugins.row.config',
          key: ROW_KEY,
        }, Component))
      },
    }
  },
})
