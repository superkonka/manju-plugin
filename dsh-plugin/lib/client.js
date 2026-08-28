/**
 * @local/dsh-manju-director — browser bundle
 * 在 Settings 中注册「漫剧导演」面板，浏览工程、分镜、图片/视频与预览页。
 */
window.__ModuleLoader__.load({
  id: '@local/dsh-manju-director',
  factory: (require) => {
    const module = { exports: {} }
    const exports = module.exports
    const React = require('react')
    const h = React.createElement

    const CSS = `
.manju { display:flex; flex-direction:column; gap:14px; font-size:14px; line-height:1.6; color:var(--dsw-alias-label-primary); }
.manju-head { display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap; }
.manju-title { font-weight:650; font-size:16px; }
.manju-btn { padding:6px 12px; border-radius:8px; border:1px solid var(--dsw-alias-border-l1); background:var(--dsw-alias-bg-layer-1); color:var(--dsw-alias-label-primary); cursor:pointer; font-size:13px; font-family:inherit; }
.manju-btn:hover { border-color:var(--dsw-alias-border-l2); }
.manju-select, .manju-input { padding:6px 10px; border-radius:8px; border:1px solid var(--dsw-alias-border-l1); background:var(--dsw-alias-bg-layer-1); color:var(--dsw-alias-label-primary); font-size:13px; }
.manju-card { border:1px solid var(--dsw-alias-border-l1); border-radius:10px; padding:12px 14px; background:var(--dsw-alias-bg-layer-1); }
.manju-row { display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap; }
.manju-muted { color:var(--dsw-alias-label-secondary); font-size:13px; }
.manju-err { color:var(--dsw-alias-state-error-primary); font-size:13px; }
.manju-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(280px,1fr)); gap:12px; }
.manju-shot { border:1px solid var(--dsw-alias-border-l1); border-radius:10px; overflow:hidden; background:var(--dsw-alias-bg-layer-1); }
.manju-media { width:100%; max-height:300px; object-fit:cover; background:var(--dsw-alias-bg-layer-2); display:block; }
.manju-body { padding:10px 12px; display:flex; flex-direction:column; gap:6px; }
.manju-name { font-weight:600; font-size:14px; }
.manju-desc { color:var(--dsw-alias-label-secondary); font-size:12.5px; max-height:80px; overflow:auto; white-space:pre-wrap; word-break:break-word; }
.manju-tag { display:inline-block; padding:2px 8px; border-radius:999px; border:1px solid var(--dsw-alias-border-l2); color:var(--dsw-alias-label-secondary); font-size:11.5px; }
.manju-tag--ok { color:var(--dsw-alias-state-success-primary); border-color:var(--dsw-alias-state-success-primary); }
.manju-tag--warn { color:var(--dsw-alias-state-warn-primary); border-color:var(--dsw-alias-state-warn-primary); }
.manju-tag--err { color:var(--dsw-alias-state-error-primary); border-color:var(--dsw-alias-state-error-primary); }
.manju-actions { display:flex; gap:8px; flex-wrap:wrap; margin-top:6px; }
.manju-link { color:var(--dsw-alias-brand-primary); text-decoration:none; font-size:13px; }
.manju-link:hover { text-decoration:underline; }
.manju-pre { margin:0; padding:10px 12px; border-radius:8px; background:var(--dsw-alias-bg-layer-2); border:1px solid var(--dsw-alias-border-l1); overflow:auto; max-height:320px; font-size:12px; line-height:1.5; white-space:pre-wrap; word-break:break-word; }
`

    function asText(value) { return value == null ? '' : String(value) }

    function fileUrl(path) {
      return '/manju-director/file?path=' + encodeURIComponent(path)
    }

    function statusOf(shot) {
      const s = asText(shot.status)
      if (s === 'video_ok' || s === 'composed') return { text: s, tone: 'ok' }
      if (s === 'failed' || s === 'image_only') return { text: s, tone: 'err' }
      return { text: s || 'unknown', tone: 'warn' }
    }

    function fetchJson(url) {
      return fetch(url, { headers: { accept: 'application/json' } }).then(function (res) {
        return res.json().then(function (body) {
          if (!res.ok || body.ok === false) throw new Error(asText(body && body.error) || ('HTTP ' + res.status))
          return body
        })
      })
    }

    function App() {
      const projectsState = React.useState([])
      const projects = projectsState[0]
      const setProjects = projectsState[1]
      const selectedState = React.useState(null)
      const selected = selectedState[0]
      const setSelected = selectedState[1]
      const dataState = React.useState(null)
      const data = dataState[0]
      const setData = dataState[1]
      const errorState = React.useState(null)
      const error = errorState[0]
      const setError = errorState[1]
      const loadingState = React.useState(false)
      const loading = loadingState[0]
      const setLoading = loadingState[1]
      const filterState = React.useState('all')
      const filter = filterState[0]
      const setFilter = filterState[1]
      const showRawState = React.useState(false)
      const showRaw = showRawState[0]
      const setShowRaw = showRawState[1]

      const loadProjects = function () {
        setError(null)
        fetchJson('/manju-director/projects').then(function (value) {
          setProjects(value.projects || [])
          if (!selected && value.projects && value.projects.length > 0) {
            setSelected(value.projects[0].path)
          }
        }, function (err) { setError(asText(err.message)) })
      }

      React.useEffect(function () { loadProjects() }, [])

      React.useEffect(function () {
        if (!selected) return
        setLoading(true)
        setData(null)
        setError(null)
        fetchJson('/manju-director/manifest?path=' + encodeURIComponent(selected)).then(function (value) {
          setData(value)
          setLoading(false)
        }, function (err) {
          setError(asText(err.message))
          setLoading(false)
        })
      }, [selected])

      const shots = data && data.manifest && Array.isArray(data.manifest.shots) ? data.manifest.shots : []
      const visibleShots = shots.filter(function (shot) {
        if (filter === 'all') return true
        if (filter === 'ok') return shot.status === 'video_ok' || shot.status === 'image_ok' || shot.status === 'composed'
        if (filter === 'issue') return shot.status === 'failed' || shot.status === 'image_only'
        return true
      })

      const head = h('div', { key: 'head', className: 'manju-head' },
        h('div', null,
          h('div', { className: 'manju-title' }, '漫剧导演'),
          h('div', { className: 'manju-muted' }, '浏览分镜、关键帧、视频与产物'),
        ),
        h('div', { style: { display: 'flex', gap: '8px', alignItems: 'center' } },
          h('select', {
            className: 'manju-select',
            value: selected || '',
            onChange: function (event) { setSelected(event.target.value) },
          },
            projects.length === 0 ? h('option', { value: '' }, '暂无工程') : null,
            projects.map(function (project) {
              return h('option', { key: project.path, value: project.path }, project.name + '（' + project.kind + '）')
            }),
          ),
          h('button', { className: 'manju-btn', onClick: loadProjects }, '刷新'),
        ),
      )

      const children = [head]

      if (error) {
        children.push(h('div', { key: 'err', className: 'manju-err' }, '加载失败：' + error))
      } else if (loading) {
        children.push(h('div', { key: 'loading', className: 'manju-muted' }, '正在加载…'))
      } else if (!data) {
        children.push(h('div', { key: 'empty', className: 'manju-muted' }, '请选择一个漫剧工程。'))
      } else {
        const manifest = data.manifest || {}
        const summaryText = '镜数 ' + shots.length +
          ' · 已完成 ' + shots.filter(function (s) { return s.status === 'video_ok' || s.status === 'composed' }).length +
          ' · 异常 ' + shots.filter(function (s) { return s.status === 'failed' || s.status === 'image_only' }).length

        children.push(h('div', { key: 'summary', className: 'manju-card manju-row' },
          h('div', null,
            h('div', { className: 'manju-name' }, asText(manifest.title) || '未命名工程'),
            h('div', { className: 'manju-muted' }, summaryText),
          ),
          h('div', { className: 'manju-actions' },
            h('button', { className: 'manju-btn', onClick: function () { setShowRaw(!showRaw) } }, showRaw ? '隐藏 manifest' : '查看 manifest'),
            data.preview ? h('a', { className: 'manju-link', href: fileUrl(data.preview), target: '_blank' }, '打开预览页') : null,
          ),
        ))

        if (showRaw) {
          children.push(h('pre', { key: 'raw', className: 'manju-pre' }, JSON.stringify(manifest, null, 2)))
        }

        children.push(h('div', { key: 'filters', className: 'manju-row' },
          h('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap' } },
            h('button', { className: 'manju-btn', onClick: function () { setFilter('all') } }, '全部'),
            h('button', { className: 'manju-btn', onClick: function () { setFilter('ok') } }, '已完成'),
            h('button', { className: 'manju-btn', onClick: function () { setFilter('issue') } }, '异常'),
          ),
          h('span', { className: 'manju-muted' }, visibleShots.length + ' / ' + shots.length + ' 镜'),
        ))

        children.push(h('div', { key: 'shots', className: 'manju-grid' },
          visibleShots.length === 0 ? [h('div', { key: 'empty', className: 'manju-card' },
            h('div', { className: 'manju-muted' }, '当前筛选下没有分镜。')
          )] : visibleShots.map(function (shot, index) {
            const status = statusOf(shot)
            const media = []
            if (shot.video_path) {
              media.push(h('video', { key: 'video', className: 'manju-media', src: fileUrl(shot.video_path), controls: true }))
            } else if (shot.image_path) {
              media.push(h('img', { key: 'image', className: 'manju-media', src: fileUrl(shot.image_path) }))
            }
            return h('div', { key: index, className: 'manju-shot' },
              media.length ? media : h('div', { className: 'manju-media', style: { display: 'flex', alignItems: 'center', justifyContent: 'center', height: '160px' } }, '无媒体'),
              h('div', { className: 'manju-body' },
                h('div', { className: 'manju-row' },
                  h('div', { className: 'manju-name' }, '镜 ' + (index + 1)),
                  h('span', { className: 'manju-tag manju-tag--' + status.tone }, status.text),
                ),
                shot.description ? h('div', { className: 'manju-desc' }, shot.description) : null,
                shot.error ? h('div', { className: 'manju-err' }, shot.error) : null,
                h('div', { className: 'manju-actions' },
                  shot.image_path ? h('a', { className: 'manju-link', href: fileUrl(shot.image_path), target: '_blank' }, '查看关键帧') : null,
                  shot.video_path ? h('a', { className: 'manju-link', href: fileUrl(shot.video_path), target: '_blank' }, '查看视频') : null,
                ),
              ),
            )
          }),
        ))
      }

      return h('div', { className: 'manju' }, children)
    }

    exports.inject = ['slots']

    exports.apply = function (ctx) {
      ctx.effect(function () {
        const tag = document.createElement('style')
        tag.setAttribute('data-plugin-css', '@local/dsh-manju-director')
        tag.textContent = CSS
        document.head.appendChild(tag)
        return function () { tag.remove() }
      }, 'manju-director: styles')

      ctx.slots.inject('settings.section', function () {
        return ctx.slots.register({
          name: 'settings.section',
          id: 'manju-director',
          order: 45,
          label: '漫剧导演',
        }, App)
      })
    }

    return module.exports
  },
})