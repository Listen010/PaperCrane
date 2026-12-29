import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type CSSProperties,
  type ButtonHTMLAttributes,
} from 'react'
import { createPortal } from 'react-dom'
import { Check, ChevronDown, Minus, Plus, X, type LucideIcon } from 'lucide-react'
export function IconButton({
  icon: Icon,
  label,
  active,
  size = 17,
  className = '',
  ...props
}: {
  icon: LucideIcon
  label: string
  active?: boolean
  size?: number
} & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={'icon-btn ' + className + (active ? ' active' : '')}
      aria-label={label}
      aria-pressed={active}
      title={props.title ?? label}
      {...props}
    >
      <Icon size={size} />
    </button>
  )
}
export function Modal({
  title,
  headAction,
  children,
  icon: Icon,
  close,
  width = 500,
  footer,
  className = '',
}: {
  title: string
  headAction?: ReactNode
  children: ReactNode
  icon?: LucideIcon
  close: () => void
  width?: number
  footer?: ReactNode
  className?: string
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      className={'dialog ' + className}
      style={{ width }}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onMouseDown={(e) => {
        if (e.target !== ref.current) return
        const box = ref.current.getBoundingClientRect()
        if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom)
          close()
      }}
    >
      <div className="dialog-head">
        <h2>
          {Icon && <Icon size={20} />}
          {title}
        </h2>
        {headAction}
        <IconButton label="关闭" icon={X} onClick={close} />
      </div>
      <div className="dialog-body">{children}</div>
      {footer && <footer className="dialog-foot">{footer}</footer>}
    </dialog>
  )
}
export function Pop({
  trigger,
  children,
  align = 'left',
  width = 185,
  className = '',
}: {
  trigger: (toggle: () => void, open: boolean) => ReactNode
  children: (close: () => void) => ReactNode
  align?: 'left' | 'right'
  width?: number
  className?: string
}) {
  const [open, set] = useState(false)
  const anchor = useRef<HTMLSpanElement>(null),
    panel = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (!open) return
    const el = panel.current!
    const place = () => {
      const a = anchor.current!.getBoundingClientRect()
      const w = Math.min(width, window.innerWidth - 18)
      const h = el.getBoundingClientRect().height
      el.style.left =
        Math.min(Math.max(8, align === 'left' ? a.left : a.right - w), window.innerWidth - w - 9) + 'px'
      el.style.top =
        (a.bottom + h + 10 > window.innerHeight && a.top - h > 8
          ? a.top - h - 6
          : Math.max(9, Math.min(a.bottom + 6, window.innerHeight - h - 8))) + 'px'
      el.style.visibility = 'visible'
    }
    const outside = (e: Event) => {
      if (!anchor.current?.contains(e.target as Element) && !el.contains(e.target as Element)) set(false)
    }
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') set(false)
    }
    place()
    document.addEventListener('pointerdown', outside, true)
    document.addEventListener('keydown', key)
    window.addEventListener('resize', place)
    document.addEventListener('scroll', place, true)
    return () => {
      document.removeEventListener('pointerdown', outside, true)
      document.removeEventListener('keydown', key)
      window.removeEventListener('resize', place)
      document.removeEventListener('scroll', place, true)
    }
  }, [open, align, width])
  return (
    <span className={'pop-anchor ' + className} ref={anchor}>
      {trigger(() => set((v) => !v), open)}
      {open &&
        createPortal(
          <div className="popover" ref={panel} style={{ width, visibility: 'hidden' }}>
            {children(() => set(false))}
          </div>,
          anchor.current?.closest('dialog') ?? document.body,
        )}
    </span>
  )
}
export function MenuItem({
  icon: Icon,
  label,
  hint,
  onClick,
  danger = false,
  disabled = false,
}: {
  icon?: LucideIcon
  label: string
  hint?: string
  onClick: () => void
  danger?: boolean
  disabled?: boolean
}) {
  return (
    <button className={'menu-item' + (danger ? ' danger' : '')} onClick={onClick} disabled={disabled}>
      {Icon && <Icon size={16} />}
      <span>{label}</span>
      {hint && <small>{hint}</small>}
    </button>
  )
}
export function Select<T extends string>({
  label,
  value,
  onChange,
  options,
  className = '',
}: {
  label: string
  value: string
  onChange: (v: T) => void
  options: Record<T, string>
  className?: string
}) {
  return (
    <span className={'select ' + className}>
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value as T)}>
        {Object.entries(options).map(([value, label]) => (
          <option key={value} value={value}>
            {label as string}
          </option>
        ))}
      </select>
      <ChevronDown size={14} />
    </span>
  )
}
export function Switch({
  checked,
  onChange,
  label,
}: {
  checked: boolean
  onChange: (v: boolean) => void
  label: string
}) {
  return (
    <button
      className={'switch ' + (checked ? 'on' : '')}
      role="switch"
      type="button"
      aria-label={label}
      aria-checked={checked}
      onClick={() => onChange(!checked)}
    >
      <span />
    </button>
  )
}
export function Slider({
  label,
  min,
  max,
  step = 1,
  value,
  onChange,
  suffix = '',
}: {
  label: string
  min: number
  max: number
  step?: number
  value: number
  onChange: (v: number) => void
  suffix?: string
}) {
  return (
    <label className="option-row slider">
      <span>{label}</span>
      <input
        type="range"
        aria-label={label}
        min={min}
        max={max}
        step={step}
        value={value}
        style={{ '--range': ((value - min) / (max - min)) * 100 + '%' } as CSSProperties}
        onChange={(e) => onChange(+e.target.value)}
      />
      <input
        aria-label={label + '数值'}
        type="number"
        value={value}
        step={step}
        min={min}
        max={max}
        className="numfield"
        onChange={(e) => {
          if (e.target.value && e.target.validity.valid) onChange(+e.target.value)
        }}
      />
      {suffix}
    </label>
  )
}
export function Stepper({
  label,
  value,
  min,
  max,
  onChange,
  unit = 'px',
}: {
  label: string
  value: number
  min: number
  max: number
  onChange: (v: number) => void
  unit?: string
}) {
  const [input, set] = useState(String(value))
  useEffect(() => set(String(value)), [value])
  return (
    <div className="stepper">
      <IconButton
        label={'减小' + label}
        icon={Minus}
        size={14}
        onClick={() => onChange(value - 1)}
        disabled={value <= min}
      />
      <label>
        <input
          aria-label={label}
          type="text"
          inputMode="numeric"
          value={input}
          onChange={(e) => set(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur()
          }}
          onBlur={() => {
            const next = Number(input)
            if (Number.isFinite(next) && next >= min && next <= max) onChange(Math.round(next))
            else set(String(value))
          }}
        />
        {unit}
      </label>
      <IconButton
        label={'增大' + label}
        size={14}
        icon={Plus}
        onClick={() => onChange(value + 1)}
        disabled={value >= max}
      />
    </div>
  )
}
export function Swatches({
  colors,
  value,
  onChange,
  label = '主题色',
}: {
  colors: string[]
  value: string
  onChange: (c: string) => void
  label?: string
}) {
  return (
    <div className="swatches">
      {colors.map((c) => (
        <button
          key={c}
          title={c}
          aria-label={label + c}
          aria-pressed={value === c}
          onClick={() => onChange(c)}
          style={{ backgroundColor: c, '--swatch': c } as CSSProperties}
        >
          {value.toLowerCase() === c.toLowerCase() && <Check size={14} strokeWidth={3} />}
        </button>
      ))}
      <label className="rainbow" title={'自定义' + label}>
        <input
          type="color"
          aria-label={'自定义' + label}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      </label>
    </div>
  )
}
export function ColorField({
  label,
  value,
  onChange,
}: {
  label: string
  value: string
  onChange: (v: string) => void
}) {
  const [input, set] = useState(value)
  useEffect(() => set(value), [value])
  return (
    <div className="color-field">
      <label style={{ background: value }}>
        <input type="color" aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} />
      </label>
      <input
        aria-label={label + '色值'}
        type="text"
        maxLength={7}
        value={input.toUpperCase()}
        onChange={(e) => set(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur()
        }}
        onBlur={() => {
          const v = input.startsWith('#') ? input : '#' + input
          if (/^#[\da-f]{6}$/i.test(v)) onChange(v.toLowerCase())
          else set(value)
        }}
      />
    </div>
  )
}
export function Empty({
  icon: Icon,
  title,
  children,
}: {
  icon: LucideIcon
  title: string
  children?: ReactNode
}) {
  return (
    <div className="empty">
      <Icon size={28} />
      <b>{title}</b>
      {children}
    </div>
  )
}
