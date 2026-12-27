// Documents, templates and exports keep /art/* as portable identifiers.
// Resolve the deployment directory only when a browser displays or reads an asset.
const base =
  typeof document === 'undefined' ? '/' : new URL(import.meta.env.BASE_URL, document.baseURI).pathname

export function assetUrl(path: string): string {
  if (base === '/' || !path?.startsWith('/') || path.startsWith('//')) return path
  return base + path.slice(1)
}

export function imageUrl(src: string): string {
  return src?.startsWith('/art/') ? assetUrl(src) : src
}

// TipTap's HTML can be pasted back into the editor or converted to Markdown.
export function imageRef(src: string): string {
  return base !== '/' && src.startsWith(base + 'art/') ? src.slice(base.length - 1) : src
}
