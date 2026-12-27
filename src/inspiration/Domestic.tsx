import { useState } from 'react'
import { PencilLine, Sparkles } from 'lucide-react'
import {
  beijing,
  delayed,
  isPlatform,
  platforms,
  platformNames,
  indexDocs,
  backupDocs,
  type Platform,
} from './china'
import { browserOnly } from '../lib/store'
import { useToday } from './Today'
import { asIdea, idOf, type Idea } from './compose'
import type { Trend } from './trends'

export function DomesticStatus() {
  const { china, connected, checking } = useToday()
  return (
    <>
      {platforms.map((p) => {
        const snapshot = china?.boards[p]
        return (
          <div className="feed-row" key={p}>
            <div>
              <strong>{platformNames[p]}热榜</strong>
              <small>
                {!snapshot ? (
                  '公开标题索引'
                ) : (
                  <>
                    {snapshot.source === 'backup' ? 'UApiPro · 备用' : '抖音火热榜 · 公开索引'} ·{' '}
                    {snapshot.items.length} 条
                  </>
                )}
              </small>
            </div>
            <div className="feed-detail">
              <strong>
                {!connected
                  ? '已停用'
                  : checking
                    ? '更新中'
                    : !snapshot
                      ? '暂不可用'
                      : delayed(snapshot, Date.now())
                        ? '较早快照'
                        : '已获取'}
              </strong>
              {snapshot && <small>{beijing(snapshot.updated)} 北京时间</small>}
            </div>
          </div>
        )
      })}
      <div className="inspire-notice domestic-explainer">
        <p>
          由第三方{' '}
          <a href={indexDocs} target="_blank" rel="noreferrer">
            抖音火热榜
          </a>{' '}
          提供标题索引，每 30 分钟检查一次。
          {!browserOnly && (
            <>
              自托管版可用{' '}
              <a href={backupDocs} rel="noreferrer" target="_blank">
                UApiPro
              </a>{' '}
              匿名免费额度补缺。
            </>
          )}
          仅在本页查看，点标题回原站核实。文章不带入榜单标题、原帖或封面。
        </p>
        <p>超过两小时的榜单仅供查阅，十二小时后下线。模板使用本地主题词和可商用配图。</p>
      </div>
    </>
  )
}

export function DomesticList({
  platform,
  current,
  pick,
}: {
  platform: Platform
  current: Idea
  pick: (i: Idea) => void
}) {
  const { index, date, china } = useToday()
  const board = china?.boards[platform]
  if (!board) return null
  const older = delayed(board, Date.now())
  return (
    <div className="cn-entries" aria-label={platformNames[platform] + '热榜'}>
      <p>
        {board.source === 'index' ? '抖音火热榜' : 'UApiPro 备用'} · {beijing(board.updated).slice(5)}{' '}
        北京时间{older ? ' · 较早快照' : ''}
      </p>
      {index
        .filter((e) => e.platform === platform)
        .map(({ item, trend }) => {
          const idea = trend && !older ? asIdea(trend, date) : undefined
          const selected = !!idea && idOf(current) === idOf(idea)
          return (
            <div key={item.rank} className={'cn-entry' + (selected ? ' current' : '')}>
              <b className={item.rank <= 3 ? 'top' : ''}>{String(item.rank).padStart(2, '0')}</b>
              <div>
                <a href={item.url} target="_blank" rel="noreferrer" title={item.title}>
                  {item.title}
                </a>
                {idea ? (
                  <button
                    type="button"
                    aria-pressed={selected}
                    aria-label={'预览' + platformNames[platform] + '第' + item.rank + '条选题'}
                    onClick={() => pick(idea)}
                  >
                    <Sparkles size={12} />
                    {trend?.category === '观察' ? '自拟选题' : idea.name}
                  </button>
                ) : (
                  <small>仅查看原站</small>
                )}
              </div>
            </div>
          )
        })}
    </div>
  )
}

export function DomesticSource({ item, rename }: { item: Trend; rename: (name: string) => void }) {
  const { index } = useToday()
  const [editing, setEditing] = useState(false)
  const [value, setValue] = useState(item.label)
  if (!isPlatform(item.board)) return null
  const entry = index.find((r) => r.platform === item.board && r.trend?.sourceId === item.sourceId)
  if (!entry) return null
  const raw = value.trim()
  const safe = !!raw && !/[<>{}\u0000-\u001f]/.test(raw) && raw !== entry.item.title
  return (
    <div className="daily-source cn-source">
      <div className="cn-origin">
        <span>
          {platformNames[item.board]} · 第 {item.rank} 位 · {beijing(item.posted!).slice(5)} 北京时间
        </span>
        {!editing && (
          <button
            className="mini-link"
            onClick={() => {
              setValue(item.label)
              setEditing(true)
            }}
          >
            <PencilLine size={13} />
            自拟选题
          </button>
        )}
      </div>
      <a href={entry.item.url} target="_blank" rel="noreferrer" title={entry.item.title}>
        <span>{entry.item.title}</span>
      </a>
      {editing && (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (safe) {
              rename(raw)
              setEditing(false)
            }
          }}
        >
          <input
            aria-label="自拟选题"
            placeholder="用自己的话概括选题"
            autoFocus
            maxLength={18}
            value={value}
            onFocus={(e) => e.target.select()}
            onChange={(e) => setValue(e.target.value)}
          />
          <button type="submit" className="mini-link" disabled={!safe}>
            更新模板
          </button>
          <button type="button" className="mini-link" onClick={() => setEditing(false)}>
            取消
          </button>
        </form>
      )}
      {editing && raw === entry.item.title && <small>请自行概括主题，避免复制原题。</small>}
    </div>
  )
}

export function TopicInput({ initial, add }: { initial: string; add: (label: string) => void }) {
  const [value, change] = useState(initial)
  const { index } = useToday()
  const label = value.trim()
  const duplicate = !!label && index.some((entry) => entry.item.title === label)
  const valid =
    label.length >= 2 && !/[<>{}\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(label) && !duplicate
  return (
    <form
      className="topic-input"
      onSubmit={(e) => {
        e.preventDefault()
        if (valid) add(label)
      }}
    >
      <div>
        <input
          type="text"
          maxLength={18}
          aria-label="输入自己的选题"
          value={value}
          onChange={(e) => change(e.target.value)}
          placeholder="输入自己的选题，如校园篮球赛"
        />
        <button type="submit" disabled={!valid} className="outline-btn">
          生成模板
        </button>
      </div>
      {duplicate && <small>请用自己的话概括主题，避免直接使用榜单原题。</small>}
    </form>
  )
}
