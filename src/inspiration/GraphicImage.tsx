import { imageUrl } from '../lib/assets'
import { useEffect, useState } from 'react'
import { artwork, inlineGraphic } from './illustrate'
import type { Graphic } from './graphic'

export function GraphicImage({
  item,
  alt = '',
  fallback,
  compact = false,
  title,
}: {
  item: Graphic
  alt?: string
  fallback?: string
  compact?: boolean
  title?: string
}) {
  const [uri, set] = useState<string>()
  useEffect(() => {
    let active = true
    const request = title ? inlineGraphic(item, title) : artwork(item)
    request
      .then((v) => {
        if (active) set(v)
      })
      .catch(() => {
        if (active) set(fallback)
      })
    return () => {
      active = false
    }
  }, [item.provider, item.id, item.tint, item.look, fallback, title])
  return <img loading={compact ? 'lazy' : 'eager'} src={uri || (fallback && imageUrl(fallback))} alt={alt} />
}
