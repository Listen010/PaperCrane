// This reader also runs from a single offline HTML file. It has no account,
// cookies, editor, analytics, library or external dependencies.
;(() => {
  'use strict'
  const get = (id) => document.getElementById(id)
  const node = (tag, value, cls = '') => {
    const el = document.createElement(tag)
    el.textContent = value
    if (cls) el.className = cls
    return el
  }
  const packet = get('offline')
  const token = packet ? '' : location.hash.slice(1)
  let view,
    active = -1,
    editing = -1,
    sent = '',
    notes = []
  const paper = get('paper'),
    message = get('message'),
    edit = get('edit'),
    sheet = get('sheet')
  const field = get('comment'),
    author = get('name')
  const send = get('send'),
    notice = get('notice')
  let pending = false
  async function request(path, feedback) {
    if (packet || !/^[A-Za-z0-9_-]{43}$/.test(token)) throw Error('请使用编辑发来的完整阅稿链接。')
    const response = await fetch('/api/' + path, {
      method: 'POST',
      credentials: 'omit',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json', 'X-Papercrane': '1' },
      body: JSON.stringify({ token, feedback }),
    })
    const data = await response.json().catch(() => null)
    if (!data || !response.ok) throw Error(data?.error || '无法连接阅稿服务，请稍后重试。')
    return data
  }
  function refresh() {
    get('amount').textContent = String(notes.length)
    for (const el of paper.querySelectorAll('[data-annotation]'))
      el.classList.toggle(
        'marked',
        notes.some((n) => n.row === Number(el.dataset.annotation)),
      )
    const area = get('notes')
    area.replaceChildren()
    if (!notes.length) area.append(node('p', '还没有意见。可以点击文章中的段落，或写一条总评。'))
    notes.forEach((n, i) => {
      const item = node('section', '', 'item')
      const bar = node('div', '')
      bar.append(node('small', n.row < 0 ? '总评' : '第 ' + (n.row + 1) + ' 段'))
      const group = node('span', '')
      const change = node('button', '修改')
      change.onclick = () => {
        open(n.row, i)
      }
      const remove = node('button', '移除')
      remove.onclick = () => {
        notes.splice(i, 1)
        notice.textContent = ''
        refresh()
      }
      group.append(change, remove)
      bar.append(group)
      item.append(bar)
      if (n.row >= 0) item.append(node('div', n.label, 'quote'))
      item.append(node('span', n.comment))
      area.append(item)
    })
    get('save').disabled = !notes.length
    send.disabled = pending || !notes.length || JSON.stringify([author.value, notes]) === sent
  }
  function open(row, index = -1) {
    if (index === -1 && notes.length >= 40) {
      notice.textContent = '每份批注最多 40 条，可以先修改或移除一条。'
      sheet.showModal()
      return
    }
    editing = index
    active = row
    get('editor-title').textContent =
      index >= 0 ? '修改批注' : row < 0 ? '写总评' : '批注 · 第 ' + (row + 1) + ' 段'
    get('quote').textContent = row < 0 ? view.title : view.labels[row]
    field.value = index >= 0 ? notes[index].comment : ''
    edit.showModal()
    field.focus()
  }
  function report() {
    return {
      format: 'papercrane-feedback',
      version: 1,
      title: view.title,
      name: author.value.trim() || '匿名',
      created: Date.now(),
      notes,
    }
  }
  function showError(err) {
    message.hidden = false
    message.textContent = err.message || '阅稿链接失效，请联系编辑。'
    paper.hidden = true
    paper.replaceChildren()
    get('controls').hidden = true
  }
  function display(data) {
    view = data
    document.title = data.title + ' · 纸鹤阅稿'
    const template = document.createElement('template')
    template.innerHTML = data.html
    for (const el of template.content.querySelectorAll('*')) {
      if (
        ![
          'P',
          'H1',
          'H2',
          'H3',
          'H4',
          'H5',
          'H6',
          'LI',
          'UL',
          'OL',
          'BR',
          'IMG',
          'A',
          'STRONG',
          'EM',
          'S',
          'CODE',
          'PRE',
          'SECTION',
          'BLOCKQUOTE',
          'TABLE',
          'TBODY',
          'TR',
          'TD',
          'TH',
          'SPAN',
          'HR',
          'DIV',
          'MARK',
        ].includes(el.tagName)
      ) {
        el.remove()
        continue
      }
      for (const name of el.getAttributeNames()) {
        if (
          ![
            'style',
            'title',
            'aria-label',
            'data-annotation',
            'alt',
            'src',
            'rowspan',
            'colspan',
            'start',
            'tabindex',
          ].includes(name)
        )
          el.removeAttribute(name)
      }
      if (
        el.hasAttribute('src') &&
        (el.tagName !== 'IMG' ||
          !/^data:image\/(?:png|jpe?g|gif|webp|avif);base64,|^\/art\/[a-z]+\.jpg$/i.test(
            el.getAttribute('src'),
          ))
      )
        el.removeAttribute('src')
      if (/url\s*\(|@import/i.test(el.getAttribute('style') || '')) el.removeAttribute('style')
    }
    paper.replaceChildren(template.content)
    paper.style.backgroundColor = data.page
    paper.hidden = false
    message.hidden = true
    get('controls').hidden = false
    get('expiry').textContent = packet
      ? '离线副本'
      : '有效至 ' +
        new Date(data.expires).toLocaleString('zh-CN', {
          month: '2-digit',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
        })
    get('hint').textContent = packet
      ? '批注只在本页暂存。下载后把文件交给编辑，关闭页面前请保存。'
      : '只有点击“发给编辑”才会提交这份意见。也可下载批注文件自行交给编辑。'
    send.hidden = !!packet
    refresh()
  }
  paper.addEventListener('click', (ev) => {
    ev.preventDefault()
    if (window.getSelection()?.toString().trim()) return
    const el = ev.target.closest('[data-annotation]')
    if (el) open(Number(el.dataset.annotation))
  })
  get('whole').onclick = () => open(-1)
  for (const btn of document.querySelectorAll('[data-close]'))
    btn.onclick = () => btn.closest('dialog').close()
  get('note').onsubmit = (ev) => {
    ev.preventDefault()
    if (!field.value.trim()) {
      field.focus()
      return
    }
    const entry = {
      row: active,
      label: active === -1 ? '全文与标题' : view.labels[active],
      comment: field.value.trim(),
    }
    if (editing >= 0) notes[editing] = entry
    else notes.push(entry)
    edit.close()
    notice.textContent = ''
    refresh()
  }
  get('feedback').onclick = () => {
    refresh()
    sheet.showModal()
  }
  author.oninput = () => {
    notice.textContent = ''
    refresh()
  }
  get('save').onclick = () => {
    if (!notes.length) return
    const link = document.createElement('a')
    link.href = URL.createObjectURL(
      new Blob([JSON.stringify(report(), null, 2)], { type: 'application/json' }),
    )
    link.download = '纸鹤批注-' + view.title.replace(/[\\/:*?"<>|\x00-\x1f]/g, '_').slice(0, 52) + '.json'
    document.body.append(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(link.href), 30000)
    notice.textContent = '请将下载的 JSON 文件交给编辑。'
  }
  send.onclick = async () => {
    if (!notes.length || pending) return
    const key = JSON.stringify([author.value, notes])
    pending = true
    send.disabled = true
    notice.textContent = '正在提交…'
    try {
      await request('feedback', report())
      sent = key
      notice.textContent =
        sent === JSON.stringify([author.value, notes])
          ? '已提交给编辑。感谢你的意见！'
          : '已提交上一份意见，当前修改仍未发送。'
    } catch (e) {
      notice.textContent = e.message + ' 也可以先下载批注文件。'
    } finally {
      pending = false
      refresh()
    }
  }
  if (packet) {
    try {
      display(JSON.parse(packet.textContent))
    } catch {
      showError(Error('离线文件损坏，请重新获取。'))
    }
  } else {
    request('view').then(display).catch(showError)
    window.addEventListener('hashchange', () => location.reload())
    window.addEventListener('pageshow', (e) => {
      if (e.persisted) location.reload()
    })
  }
})()
