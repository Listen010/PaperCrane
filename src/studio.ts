import { createContext, useContext, type ReactNode } from 'react'
import type { Editor } from '@tiptap/core'
import type { Article, Card, Node } from './content/article'
import type { Layout } from './content/themes'
import type { DraftSession, Status } from './lib/store'
import type { Library } from './lib/packs'
export type ModalName =
  | 'tryLayout'
  | 'tryLayoutKeep'
  | 'today'
  | 'gallery'
  | 'webPhotos'
  | 'stock'
  | 'match'
  | 'hot'
  | `edition:${string}`
  | 'capture'
  | 'photos'
  | 'graphics'
  | 'ai'
  | 'preview'
  | 'review'
  | 'review-notes'
  | 'import'
  | 'drafts'
  | 'history'
  | 'find'
  | 'link'
  | 'image'
  | 'qr'
  | 'help'
  | 'newTemplate'
  | 'packs'
  | 'publish'
  | 'designCover'
  | 'cover'
  | 'markdown'
  | 'check'
  | 'proof'
  | 'makePack'
  | 'fields'
  | 'details'
  | 'batch'
  | null
export type Panel = 'themes' | 'styles' | 'pictures' | 'layouts' | 'outline' | 'saved' | null
export type Notice = { text: string; action?: string; run?: () => void; error?: boolean }
export type Studio = {
  editor: Editor
  article: Article
  session: DraftSession
  status: Status
  panel: Panel
  show: (p: Panel) => void
  open: (m: ModalName) => void
  close: () => void
  notify: (text: string, action?: string, run?: () => void) => void
  error: (err: unknown) => void
  perform: (op: () => unknown | Promise<unknown>, success?: string) => void
  update: (props: Partial<Layout>, isolate?: boolean) => void
  apply: (article: Article, label: string, design?: import('./lib/cover').CoverRecipe) => Promise<void>
  create: (a?: Article, design?: import('./lib/cover').CoverRecipe) => Promise<void>
  pick: (card: Card) => Promise<void>
  insert: (nodes: Node[]) => void
  upload: (replace?: boolean) => void
  library: Library
  saveLibrary: (patch: Partial<Library>) => Promise<void>
  focus: boolean
  toggleFocus: () => void
  copy: (header?: boolean, expandSwipe?: boolean) => void
  confirm: (title: string, message: ReactNode, label?: string) => Promise<boolean>
}
export const StudioContext = createContext<Studio | null>(null)
export function useStudio() {
  const context = useContext(StudioContext)
  if (!context) throw Error('缺少编辑器上下文')
  return context
}
