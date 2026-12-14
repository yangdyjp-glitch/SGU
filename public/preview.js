// One active list per SGU page. Leave existing links, selection boxes and editors in charge of their own events.
let active
export function clearPreview() {
  active?.abort()
  active = undefined
}

export function mountDensity(root, account) {
  clearPreview()
  if(!root){document.documentElement.dataset.tyDensity='46';return}
  const key = 'tyai:sgu:density:' + account
  const choices = [[38, '紧凑'], [46, '标准'], [54, '舒展']]
  root.innerHTML = '<span>密度</span>' + choices.map(([height, label]) =>
    '<button type="button" data-height="'+height+'" title="'+label+' · '+height+' px">'+label+'</button>').join('')
  function select(value) {
    const height = choices.find(([size]) => size === Number(value))?.[0] ?? 46
    document.documentElement.dataset.tyDensity = String(height)
    for (const button of root.querySelectorAll('button')) button.setAttribute('aria-pressed', String(+button.dataset.height === height))
  }
  let value
  try { value = localStorage.getItem(key) } catch { /* Use the default. */ }
  select(value)
  root.onclick = event => {
    const button = event.target.closest('[data-height]')
    if (!button) return
    select(button.dataset.height)
    try { localStorage.setItem(key, button.dataset.height) } catch { /* Keep this page's choice. */ }
  }
}

export const toggleMarkup = '<button type="button" class="peek-toggle" aria-expanded="false"></button>'
const paneIcon = '<svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="2.5" y="4" width="19" height="16" rx="2"/><path d="M14 4v16"/></svg>'
export function previewButton(title, esc) {
  return '<button type="button" class="peek-trigger" data-preview-trigger aria-label="预览 · '+esc(title)+'" title="在右侧查看详情">'+paneIcon+'</button>'
}

export function mountPreview({frame, toggle, heading, describe, esc}) {
  clearPreview()
  active = new AbortController()
  const {signal} = active
  const panel = document.createElement('aside')
  panel.className = 'peek-panel'
  panel.setAttribute('aria-label', heading)
  panel.hidden = true
  frame.classList.add('peek-frame')
  frame.append(panel)
  let selected, tab = 0
  const visible = () => Array.from(frame.querySelectorAll('[data-peek-key]')).filter(row =>
    !row.closest('[hidden],.hidden,details:not([open])'))
  function updateToggle() {
    toggle.innerHTML = paneIcon + (panel.hidden ? '详情栏' : '收起详情')
    toggle.setAttribute('aria-expanded', String(!panel.hidden))
    toggle.disabled = !visible().length
  }
  function hide() {
    if (panel.contains(document.activeElement)) toggle.focus({preventScroll:true})
    panel.hidden = true
    panel.replaceChildren()
    frame.classList.remove('is-open')
    selected?.classList.remove('peek-active')
    selected?.classList.add('peek-last')
    updateToggle()
  }
  function show(row, scroll = false) {
    const rows = visible()
    const index = rows.indexOf(row)
    if (index < 0) return
    const item = describe(row.dataset.peekKey)
    if (!item) return
    selected?.classList.remove('peek-active','peek-last')
    selected = row
    selected.classList.add('peek-active')
    frame.classList.add('is-open')
    if (panel.hidden || !item.tabs[tab]) tab = 0
    panel.hidden = false
    const facts = values => '<dl class="peek-facts">'+values.map(([key, value]) =>
      '<div><dt>'+esc(key)+'</dt><dd>'+esc(value == null || value === '' ? '—' : value)+'</dd></div>').join('')+'</dl>'
    const note = ([title, value]) => '<div class="peek-note"><strong>'+esc(title)+'</strong><div>'+esc(value)+'</div></div>'
    const current = item.tabs[tab]
    const keepFocus = panel.contains(document.activeElement) && document.activeElement.dataset.peek
    panel.innerHTML = '<div class="peek-head"><strong>'+esc(heading)+'</strong><span>'+(index+1)+' / '+rows.length+'</span>'+
      '<button type="button" data-peek="prev" aria-label="上一条" '+(index===0?'disabled':'')+'>⌃</button>'+
      '<button type="button" data-peek="next" aria-label="下一条" '+(index===rows.length-1?'disabled':'')+'>⌄</button>'+
      '<button type="button" data-peek="close" aria-label="关闭详情栏">×</button></div>'+
      '<div class="peek-content"><div class="peek-identity" aria-live="polite"><span aria-hidden="true">'+esc(item.title.slice(0,1))+'</span>'+
      '<div><h3>'+esc(item.title)+'</h3><small>'+esc(item.subtitle)+'</small></div>'+
      (item.badge?'<b>'+esc(item.badge)+'</b>':'')+'</div><div class="peek-tabs">'+
      item.tabs.map(({label},i)=>'<button type="button" data-peek="'+i+'" aria-pressed="'+(i===tab)+'">'+esc(label)+'</button>').join('')+
      '</div>'+(current.facts ? facts(current.facts) : '')+(current.notes || []).map(note).join('')+
      '</div><div class="peek-foot"><span>↑ ↓ 切换　Esc 收起</span><a href="'+esc(item.href)+'">'+esc(item.action)+'</a></div>'
    if (keepFocus) panel.querySelector('[data-peek="'+keepFocus+'"]')?.focus({preventScroll:true})
    updateToggle()
    if (scroll) {
      const box = row.closest('.peek-scroll,.table-wrap')
      const rect = row.getBoundingClientRect()
      if (box && box.scrollHeight > box.clientHeight) {
        const top = box.getBoundingClientRect().top
        const head = box.querySelector('thead')?.offsetHeight || 0
        if (rect.top < top + head) box.scrollTop -= Math.ceil(top + head - rect.top)
        else if (rect.bottom > top + box.clientHeight) box.scrollTop += Math.ceil(rect.bottom - top - box.clientHeight)
      } else if (rect.top < 72 || rect.bottom > window.innerHeight) row.scrollIntoView({block:'center',inline:'nearest'})
    }
  }
  function step(direction) {
    const rows = visible()
    const target = rows[rows.indexOf(selected) + direction]
    if (target) show(target,true)
  }
  toggle.addEventListener('click', () => {
    if (!panel.hidden) return hide()
    const rows = visible()
    show(rows.includes(selected) ? selected : rows.find(n => n.getBoundingClientRect().top >= (n.closest('.peek-scroll,.table-wrap')?.getBoundingClientRect().top || 60)) || rows[0], true)
  }, {signal})
  frame.addEventListener('click', e => {
    const button = e.target.closest('[data-peek]')
    if (button) {
      const value = button.dataset.peek
      if (value==='close') hide()
      else if (value==='next' || value==='prev') step(value==='next' ? 1 : -1)
      else { tab = Number(value); show(selected) }
      return
    }
    const row = e.target.closest('[data-peek-key]')
    if (!row || e.defaultPrevented || e.shiftKey || e.ctrlKey || e.metaKey || e.altKey) return
    if (!e.target.closest('[data-preview-trigger]') &&
        (e.target.closest('a,button,input,select,summary,label,[role=button]') || window.getSelection()?.type==='Range')) return
    show(row)
  }, {signal})
  window.addEventListener('keydown', e => {
    if (panel.hidden || !frame.isConnected || e.isComposing || e.defaultPrevented || e.shiftKey || e.ctrlKey || e.metaKey || e.altKey ||
        e.target.closest('input,select,textarea,[contenteditable=true]') || document.querySelector('.modal,dialog[open],[aria-modal=true]')) return
    if (!['Escape','ArrowUp','ArrowDown'].includes(e.key)) return
    e.preventDefault()
    if (e.key==='Escape') hide()
    else step(e.key==='ArrowDown' ? 1 : -1)
  }, {signal})
  updateToggle()
  return () => {
    if (signal.aborted) return
    if (selected && !visible().includes(selected)) { hide(); selected.classList.remove('peek-last'); selected = undefined }
    else if (selected && !panel.hidden) show(selected)
    updateToggle()
  }
}
