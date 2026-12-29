import { imageRef, imageUrl } from './assets'
import { Extension, Node as ExtensionNode, type Editor, type Attributes } from '@tiptap/core'
import { Plugin, PluginKey, TextSelection, NodeSelection } from '@tiptap/pm/state'
import type { Node as PMNode } from '@tiptap/pm/model'
import { Decoration, DecorationSet } from '@tiptap/pm/view'
import { closeHistory } from '@tiptap/pm/history'
import { StarterKit } from '@tiptap/starter-kit'
import Image from '@tiptap/extension-image'
import { TableKit } from '@tiptap/extension-table'
import { Highlight } from '@tiptap/extension-highlight'
import { TextStyle, Color, FontSize } from '@tiptap/extension-text-style'
import { TextAlign } from '@tiptap/extension-text-align'
import Placeholder from '@tiptap/extension-placeholder'
import { cleanCredits } from '../inspiration/sources'
import { renderPhotos } from './render'
import { captionOf, focusAt, photoOptions, photoLayouts } from './photos'
import { nodeStyle, type Ornament } from './styles'
import { featureAccent } from './direction'
import {
  blockSummary,
  flowFor,
  suiteReset,
  trialPatch,
  transitionMarkup,
  type Block,
  type Flow,
} from './decoration'
import { clamp, defaults, type Layout } from '../content/themes'
import { safeLink, toDocument, type Meta, type Article, type Node, para, bodyOf } from '../content/article'

const fields = (keys: string[]): Attributes =>
  Object.fromEntries(
    keys.map((k) => [k, { default: null, rendered: false, keepOnSplit: false, parseHTML: () => null }]),
  )
const separator = ExtensionNode.create({
  name: 'horizontalRule',
  group: 'block',
  atom: true,
  draggable: true,
  parseHTML() {
    return [{ tag: 'hr' }, { tag: 'section[data-separator]' }]
  },
  renderHTML() {
    return ['section', { 'data-separator': '', role: 'separator' }]
  },
  addNodeView() {
    return ({ node, view }) => {
      const dom = document.createElement('section')
      dom.setAttribute('data-separator', '')
      dom.setAttribute('role', 'separator')
      dom.contentEditable = 'false'
      function update(next: PMNode) {
        if (next.type !== node.type) return false
        const settings = view.state.doc.attrs.settings ?? defaults
        const design = nodeStyle(next.toJSON(), settings)
        if (design.ornament) dom.innerHTML = design.ornament
        else dom.textContent = design.rule ?? ''
        return true
      }
      update(node)
      return { dom, update, ignoreMutation: () => true }
    }
  },
})
const focusAttr = (key: 'focusX' | 'focusY', attr: string) => ({
  default: null,
  renderHTML: (a: Record<string, unknown>) => (a[key] != null ? { [attr]: focusAt(a[key]) } : {}),
  parseHTML: (el: HTMLElement) => (el.hasAttribute(attr) ? focusAt(Number(el.getAttribute(attr))) : null),
})
const photoSet = ExtensionNode.create({
  name: 'photoSet',
  group: 'block',
  content: 'image{2,12}',
  atom: true,
  draggable: true,
  selectable: true,
  isolating: true,
  addAttributes() {
    return fields(['layout', 'ratio', 'gutter', 'radius', 'frame'])
  },
  parseHTML() {
    return [
      {
        tag: 'section[data-photo-set]',
        getAttrs: (raw) => {
          const el = raw as HTMLElement
          return photoOptions({
            layout: el.dataset.photoSet,
            ratio: el.dataset.ratio,
            gutter: Number(el.dataset.gutter),
            radius: Number(el.dataset.radius),
          })
        },
      },
    ]
  },
  renderHTML({ node }) {
    const { layout, ratio, gutter, radius } = photoOptions(node.attrs)
    return [
      'section',
      { 'data-photo-set': layout, 'data-ratio': ratio, 'data-gutter': gutter, 'data-radius': radius },
      0,
    ]
  },
  addNodeView() {
    return ({ node, view }) => {
      const dom = document.createElement('section')
      dom.className = 'photo-set-node'
      dom.contentEditable = 'false'
      const s: Layout = view.state.doc.attrs.settings ?? defaults
      dom.innerHTML = renderPhotos(node.toJSON(), {}, s.color, s)
      const btn = document.createElement('button')
      btn.type = 'button'
      btn.setAttribute('aria-label', '编辑组图')
      btn.className = 'photo-set-edit'
      btn.textContent =
        '编辑组图 · ' +
        photoLayouts.find(([key]) => key === node.attrs.layout)?.[1] +
        ' ' +
        node.childCount +
        ' 张'
      dom.append(btn)
      return { dom, ignoreMutation: () => true, stopEvent: (e) => e.target === btn }
    }
  },
})
function widget(pos: number, ornament: Ornament, side: number) {
  return Decoration.widget(
    pos,
    () => {
      const el = document.createElement('span')
      el.style.cssText = ornament.style + 'user-select:none;'
      el.textContent = ornament.text
      el.setAttribute('aria-hidden', 'true')
      return el
    },
    { side, key: JSON.stringify([ornament, side]), ignoreSelection: true },
  )
}
function decorate(doc: PMNode) {
  const ornaments: Decoration[] = []
  const s: Layout = doc.attrs.settings ?? defaults
  const blocks: Block[] = []
  doc.forEach((n) =>
    blocks.push(n.isTextblock ? blockSummary(n.toJSON()) : { type: n.type.name, attrs: n.attrs }),
  )
  const flow = flowFor(blocks, s)
  // Keep both non-editable marks inside the heading. They must never become
  // selectable rows or change the correspondence between DOM rows and the draft.
  function transition(
    pos: number,
    kind: 'above' | 'below',
    heading?: Block,
    gap = 0,
    feature?: Flow['motif'],
  ) {
    const markup = transitionMarkup(s, kind, heading, feature)
    ornaments.push(
      Decoration.widget(
        pos,
        () => {
          const el = document.createElement('span')
          el.innerHTML = markup
          if (kind === 'below') el.style.top = 'calc(100% + ' + gap + 'px)'
          el.dataset.transition = kind
          el.setAttribute('aria-hidden', 'true')
          return el
        },
        { side: kind === 'above' ? -3 : -2, key: kind + gap + markup, ignoreSelection: true, marks: [] },
      ),
    )
  }
  let index = 0
  function visit(parent: PMNode, start: number, depth: number, grid: boolean) {
    parent.forEach((child, offset, i) => {
      if (!child.isBlock) return
      const pos = start + offset
      if (child.type.name === 'heading' && child.attrs.level === 2) index++
      const json =
        child.type.name === 'heading' ? child.toJSON() : { type: child.type.name, attrs: child.attrs }
      const context = !depth ? flow[i] : undefined
      const design = nodeStyle(json, s, { index, inside: parent.type.name, depth, grid, flow: context })
      const attrs: Record<string, string> = { style: design.css }
      if (!depth) attrs['data-position'] = String(i)
      if (context?.feature) {
        attrs['data-feature'] = context.feature
        const range = featureAccent(s, context, child.toJSON())
        if (range)
          ornaments.push(Decoration.inline(pos + 1 + range.from, pos + 1 + range.to, { style: range.style }))
      }
      if (context?.column) attrs['data-composition'] = context.column.kind
      if (context?.above || context?.below) attrs.style += 'position:relative;'
      if (context?.above) {
        attrs.style += 'margin-top:51px;'
        transition(pos + 1, 'above', blocks[i], 0, context.motif)
      }
      if (context?.below) {
        const gap = clamp(child.attrs.gap, 0, 64, 10)
        attrs.style += 'margin-bottom:' + (gap + 16) + 'px;'
        transition(pos + 1, 'below', blocks[i], gap)
      }
      // Atom views must also update when only the document's style changed.
      if (child.type.name === 'horizontalRule') attrs['data-rule'] = s.rule + s.accent
      if (child.type.name === 'photoSet') attrs['data-photo-theme'] = s.imageFrame + s.accent + s.color
      if (
        (child.type.name === 'blockquote' && (child.attrs.variant ?? s.quote) === 'bold') ||
        child.attrs.variant === 'tag'
      )
        attrs.class = 'invert-emphasis'
      if (child.type.name === 'image') attrs.draggable = 'true'
      ornaments.push(Decoration.node(pos, pos + child.nodeSize, attrs))
      if (design.before) ornaments.push(widget(pos + 1, design.before, -1))
      if (design.after) ornaments.push(widget(pos + child.nodeSize - 1, design.after, 1))
      if (child.childCount && !child.isTextblock && !child.isAtom)
        visit(child, pos + 1, depth + 1, grid || child.attrs.variant === 'grid')
    })
  }
  visit(doc, 0, 0, false)
  return DecorationSet.create(doc, ornaments)
}
const decorationKey = new PluginKey<DecorationSet>('papercrane')
const layoutExtension = Extension.create({
  name: 'papercrane',
  addGlobalAttributes() {
    return [
      {
        types: [
          'paragraph',
          'heading',
          'blockquote',
          'horizontalRule',
          'table',
          'image',
          'photoSet',
          'codeBlock',
          'bulletList',
          'orderedList',
        ],
        attributes: fields(['pcBand']),
      },
      {
        types: ['doc'],
        attributes: {
          settings: { default: defaults, rendered: false, parseHTML: () => defaults },
          title: { default: '', rendered: false, parseHTML: () => '' },
          digest: { default: '', rendered: false, parseHTML: () => '' },
          cover: { default: '', rendered: false, parseHTML: () => '' },
          coverCredits: { default: [], rendered: false, parseHTML: () => [] },
          author: { default: '', rendered: false, parseHTML: () => '' },
          date: { default: '', rendered: false, parseHTML: () => '' },
        },
      },
      {
        types: ['paragraph', 'heading', 'blockquote', 'horizontalRule', 'table', 'tableCell', 'tableHeader'],
        attributes: fields(['variant', 'ink', 'paper', 'fontPx', 'line', 'space', 'gap', 'pad', 'indent']),
      },
      {
        types: ['heading'],
        attributes: fields(['card']),
      },
      {
        types: ['paragraph'],
        attributes: { card: { ...fields(['card']).card, keepOnSplit: true } },
      },
      {
        types: ['image'],
        attributes: {
          ...fields(['percent', 'corner', 'gap', 'frame']),
          focusX: focusAttr('focusX', 'data-pc-x'),
          focusY: focusAttr('focusY', 'data-pc-y'),
          credits: {
            default: null,
            renderHTML: (a) =>
              a.credits?.length ? { 'data-pc-credits': JSON.stringify(cleanCredits(a.credits)) } : {},
            parseHTML: (el) => {
              const raw = el.getAttribute('data-pc-credits')
              if (!raw || raw.length > 96000 || !el.getAttribute('src')?.startsWith('data:image/'))
                return null
              try {
                return cleanCredits(JSON.parse(raw))
              } catch {
                return null
              }
            },
          },
          caption: {
            default: null,
            renderHTML: (a) => (captionOf(a.caption) ? { 'data-caption': captionOf(a.caption) } : {}),
            parseHTML: (el) => captionOf(el.getAttribute('data-caption')) || null,
          },
        },
      },
    ]
  },
  addProseMirrorPlugins() {
    return [
      new Plugin<DecorationSet>({
        key: decorationKey,
        state: {
          init: (_, state) => decorate(state.doc),
          apply: (tr, old) => (tr.docChanged ? decorate(tr.doc) : old),
        },
        props: { decorations: (state) => decorationKey.getState(state) },
      }),
    ]
  },
})
export function extensions() {
  return [
    StarterKit.configure({
      horizontalRule: false,
      trailingNode: false,
      link: {
        openOnClick: false,
        autolink: true,
        defaultProtocol: 'https',
        isAllowedUri: (url) => safeLink(url),
      },
    }),
    Image.extend({
      addAttributes() {
        return {
          ...this.parent?.(),
          src: {
            default: null,
            parseHTML: (el: HTMLElement) => imageRef(el.getAttribute('src') ?? ''),
            renderHTML: (attrs: Record<string, string>) => ({ src: imageUrl(attrs.src) }),
          },
        }
      },
    }).configure({ allowBase64: true }),
    Highlight.configure({ multicolor: true }),
    TableKit.configure({ table: { resizable: false, allowTableNodeSelection: true } }),
    TextAlign.configure({ types: ['paragraph', 'heading', 'image'], defaultAlignment: null }),
    TextStyle,
    Color,
    FontSize,
    separator,
    photoSet,
    layoutExtension,
    Placeholder.configure({
      placeholder: '在这里写下正文，或粘贴已有的文章…',
      showOnlyWhenEditable: true,
      showOnlyCurrent: false,
    }),
  ]
}
export function updateMeta(editor: Editor, patch: Partial<Meta>, isolate = false) {
  const tr = editor.state.tr
  if (isolate) closeHistory(tr)
  for (const [k, v] of Object.entries(patch)) tr.setDocAttribute(k, v)
  editor.view.dispatch(tr)
}
export function applySuite(
  editor: Editor,
  settings: Layout,
  keepLocal = false,
  choices?: ReadonlyMap<number, string>,
) {
  const { doc, selection } = editor.state
  const tr = closeHistory(editor.state.tr).setDocAttribute('settings', settings)
  if (!keepLocal || choices?.size)
    doc.descendants((n, pos, parent, index) => {
      if (!n.isBlock || n.attrs.pcBand) return false
      const block = { type: n.type.name, attrs: n.attrs }
      const attrs = keepLocal ? undefined : suiteReset(block)
      const patch = parent === doc ? trialPatch(block, choices?.get(index)) : undefined
      if (attrs || patch) tr.setNodeMarkup(pos, undefined, { ...(attrs ?? n.attrs), ...patch })
      return ['table', 'tableRow', 'tableHeader', 'tableCell', 'photoSet'].includes(n.type.name)
    })
  if (selection instanceof NodeSelection) tr.setSelection(NodeSelection.create(tr.doc, selection.from))
  editor.view.dispatch(tr)
}
export function setArticle(editor: Editor, article: Article) {
  const next = editor.schema.nodeFromJSON(toDocument(article))
  next.check()
  const tr = closeHistory(editor.state.tr)
  tr.replaceWith(0, tr.doc.content.size, next.content)
  for (const [k, v] of Object.entries(next.attrs)) tr.setDocAttribute(k, v)
  tr.setSelection(TextSelection.atStart(tr.doc))
  editor.view.dispatch(tr)
}
export function currentBlock(editor: Editor) {
  const { doc, selection } = editor.state
  const index = Math.min(selection.$from.index(0), doc.childCount - 1)
  const found = doc.childAfter(selection.$from.depth ? selection.$from.before(1) : selection.from)
  return { index, node: found.node ?? doc.child(index), pos: found.offset }
}
export function goTo(editor: Editor, index: number) {
  const { doc, tr } = editor.state
  if (index < 0 || index >= doc.childCount) return
  let pos = 0
  for (let n = 0; n < index; n++) pos += doc.child(n).nodeSize
  tr.setSelection(
    doc.child(index).isAtom ? NodeSelection.create(doc, pos) : TextSelection.near(doc.resolve(pos + 1)),
  )
  editor.view.dispatch(tr)
  editor.view.focus()
  const el = editor.view.nodeDOM(pos)
  if (el instanceof HTMLElement) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
}
export function blockAction(
  editor: Editor,
  index: number,
  action: 'delete' | 'duplicate' | 'up' | 'down' | 'before' | 'after' | number,
) {
  const { doc } = editor.state
  const arr = Array.from({ length: doc.childCount }, (_, i) => doc.child(i))
  if (!arr[index]) return
  let target = index
  if (action === 'duplicate') {
    arr.splice(index + 1, 0, arr[index])
    target++
  } else if (action === 'delete') {
    arr.splice(index, 1)
    target = Math.max(0, Math.min(index, arr.length - 1))
  } else if (action === 'after' || action === 'before') {
    if (action === 'after') target++
    arr.splice(target, 0, editor.schema.nodes.paragraph.create())
  } else {
    target = typeof action === 'number' ? action : index + (action === 'up' ? -1 : 1)
    if (target < 0 || target >= arr.length || target === index) return
    arr.splice(target, 0, ...arr.splice(index, 1))
  }
  const tr = closeHistory(editor.state.tr)
  tr.replaceWith(0, doc.content.size, arr.length ? arr : [editor.schema.nodes.paragraph.create()])
  editor.view.dispatch(tr)
  goTo(editor, target)
}
export function putBlocks(editor: Editor, nodes: Node[]) {
  const { node, pos } = currentBlock(editor)
  const empty = node.type.name === 'paragraph' && node.content.size === 0
  const index = editor.state.selection.$from.index(0) + (empty ? 0 : 1)
  const tr = closeHistory(editor.state.tr)
  const end = pos + node.nodeSize
  tr.replaceWith(
    empty ? pos : end,
    end,
    nodes.map((n) => editor.schema.nodeFromJSON(n)),
  )
  editor.view.dispatch(tr)
  goTo(editor, index)
}
export function patchBlock(editor: Editor, props: Record<string, unknown>, only?: string) {
  const { node, pos } = currentBlock(editor)
  const { selection } = editor.state
  const tr = only ? closeHistory(editor.state.tr) : editor.state.tr
  if (selection.empty || selection instanceof NodeSelection) {
    if (only && node.type.name !== only) return
    tr.setNodeMarkup(pos, undefined, { ...node.attrs, ...props })
    if (selection instanceof NodeSelection) tr.setSelection(NodeSelection.create(tr.doc, selection.from))
  } else {
    editor.state.doc.nodesBetween(selection.from, selection.to, (n, p, parent) => {
      if (parent?.type.name === 'doc') {
        if (only && n.type.name !== only) return false
        tr.setNodeMarkup(p, undefined, { ...n.attrs, ...props })
        return false
      }
    })
  }
  editor.view.dispatch(tr)
}
export function findText(editor: Editor, query: string) {
  const matches: { from: number; to: number }[] = []
  if (!query) return matches
  editor.state.doc.descendants((n, pos) => {
    if (!n.isTextblock) return
    const content = n.textBetween(0, n.content.size, '', '\n')
    let start = 0
    while (start < content.length) {
      const found = content.indexOf(query, start)
      if (found < 0) break
      const from = pos + 1 + found
      matches.push({ from, to: from + query.length })
      start = found + query.length
    }
  })
  return matches
}
export function replaceText(editor: Editor, query: string, replace: string, which?: number) {
  const matches = findText(editor, query)
  const tr = closeHistory(editor.state.tr)
  for (let i = matches.length - 1; i >= 0; i--) {
    if (which !== undefined && which !== i) continue
    tr.insertText(replace, matches[i].from, matches[i].to)
  }
  if (tr.docChanged) editor.view.dispatch(tr)
}
export function splitLines(input: string) {
  const blocks = input
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .filter((l) => l.trim().length > 0)
    .map((l) => para(l))
  return bodyOf(blocks)
}
