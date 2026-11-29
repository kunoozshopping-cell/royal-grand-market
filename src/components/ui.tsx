import { useEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import {
  CARD_WIDTH,
  DETAIL_WIDTH,
  cardSizes,
  cardSrcSet,
  detailSizes,
  detailSrcSet,
  resizedMediaUrl,
} from '../mediaUrl'

export type IconName =
  | 'home'
  | 'short'
  | 'long'
  | 'bag'
  | 'user'
  | 'back'
  | 'search'
  | 'heart'
  | 'heartFill'
  | 'play'
  | 'pause'
  | 'bell'
  | 'plus'
  | 'chat'
  | 'share'
  | 'download'
  | 'bookmark'
  | 'bookmarkFill'
  | 'repost'
  | 'flag'
  | 'expand'
  | 'compress'
  | 'close'
  | 'layers'

/** Only the active screen may expose an H1 — hidden tabs demote to <p> so client nav never stacks headings. */
export function PageH1({
  active,
  className,
  children,
}: {
  active: boolean
  className?: string
  children: ReactNode
}) {
  if (active) return <h1 className={className}>{children}</h1>
  return <p className={className}>{children}</p>
}

export function Icon({ name, size = 22 }: { name: IconName; size?: number }) {
  if (name === 'heartFill') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
        <path
          fill="currentColor"
          d="M12 20s-7-4.6-7-9.2A3.9 3.9 0 0 1 12 8a3.9 3.9 0 0 1 7 2.8C19 15.4 12 20 12 20z"
        />
      </svg>
    )
  }
  if (name === 'bookmarkFill') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
        <path fill="currentColor" d="M7 4h10a1 1 0 0 1 1 1v15l-6-3.4L6 20V5a1 1 0 0 1 1-1z" />
      </svg>
    )
  }
  if (name === 'play') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
        <path fill="currentColor" d="M8 5.2v13.6L19 12 8 5.2z" />
      </svg>
    )
  }
  if (name === 'pause') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
        <path fill="currentColor" d="M7 5h3.2v14H7zm6.8 0H17v14h-3.2z" />
      </svg>
    )
  }

  const common = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.7,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true as const,
  }

  switch (name) {
    case 'home':
      return (
        <svg {...common}>
          <path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1z" />
        </svg>
      )
    case 'short':
      return (
        <svg {...common}>
          <rect x="8" y="3" width="8" height="18" rx="2.5" />
        </svg>
      )
    case 'long':
      return (
        <svg {...common}>
          <rect x="3" y="6" width="18" height="12" rx="2" />
          <path d="m10 9 5 3-5 3z" fill="currentColor" stroke="none" />
        </svg>
      )
    case 'bag':
      return (
        <svg {...common}>
          <path d="M6.5 8h11l-.8 11.2a1 1 0 0 1-1 .8H8.3a1 1 0 0 1-1-.8z" />
          <path d="M9 8V7a3 3 0 0 1 6 0v1" />
        </svg>
      )
    case 'user':
      return (
        <svg {...common}>
          <circle cx="12" cy="8" r="3.1" />
          <path d="M5.2 19.2c1.4-3 3.6-4.4 6.8-4.4s5.4 1.4 6.8 4.4" />
        </svg>
      )
    case 'back':
      return (
        <svg {...common}>
          <path d="M15 5 8 12l7 7" />
        </svg>
      )
    case 'search':
      return (
        <svg {...common}>
          <circle cx="11" cy="11" r="6" />
          <path d="m16 16 4 4" />
        </svg>
      )
    case 'heart':
      return (
        <svg {...common}>
          <path d="M12 19.2s-6.6-4.1-6.6-8.4a3.7 3.7 0 0 1 6.6-1.9 3.7 3.7 0 0 1 6.6 1.9c0 4.3-6.6 8.4-6.6 8.4z" />
        </svg>
      )
    case 'bell':
      return (
        <svg {...common}>
          <path d="M6 16V10a6 6 0 1 1 12 0v6l1.4 2H4.6z" />
          <path d="M10 19a2 2 0 0 0 4 0" />
        </svg>
      )
    case 'plus':
      return (
        <svg {...common}>
          <path d="M12 5v14M5 12h14" />
        </svg>
      )
    case 'chat':
      return (
        <svg {...common}>
          <path d="M6.5 16.5 4.5 20l3.8-1.4A7.5 7.5 0 1 0 6.5 16.5z" />
        </svg>
      )
    case 'download':
      return (
        <svg {...common}>
          <path d="M12 4v10" />
          <path d="m8 10 4 4 4-4" />
          <path d="M5 19h14" />
        </svg>
      )
    case 'share':
      return (
        <svg {...common}>
          <path d="M12 4v10" />
          <path d="m8.5 7.5 3.5-3.5 3.5 3.5" />
          <path d="M6 13.5V19h12v-5.5" />
        </svg>
      )
    case 'bookmark':
      return (
        <svg {...common}>
          <path d="M7 4.5h10a1 1 0 0 1 1 1V20l-6-3.5L6 20V5.5a1 1 0 0 1 1-1z" />
        </svg>
      )
    case 'repost':
      return (
        <svg {...common}>
          <path d="M17 8v3h-3" />
          <path d="M17 11a6 6 0 0 0-10-2" />
          <path d="M7 16v-3h3" />
          <path d="M7 13a6 6 0 0 0 10 2" />
        </svg>
      )
    case 'flag':
      return (
        <svg {...common}>
          <path d="M6 4.5v15" />
          <path d="M6 5.5h11l-2 3.2 2 3.3H6" />
        </svg>
      )
    case 'expand':
      return (
        <svg {...common}>
          <path d="M9 5H5v4M15 5h4v4M19 15v4h-4M5 15v4h4" />
        </svg>
      )
    case 'compress':
      return (
        <svg {...common}>
          <path d="M9 5v4H5M15 5v4h4M19 15h-4v4M5 15h4v4" />
        </svg>
      )
    case 'close':
      return (
        <svg {...common}>
          <path d="M6 6 18 18M18 6 6 18" />
        </svg>
      )
    case 'layers':
      return (
        <svg {...common}>
          <path d="m12 4 8 4-8 4-8-4z" />
          <path d="m4 12 8 4 8-4" />
          <path d="m4 16 8 4 8-4" />
        </svg>
      )
  }
}

export function Photo({
  src,
  alt = '',
  eager = false,
  priority = false,
  width = 400,
  height = 300,
  sizes,
  srcSet,
  variant = 'card',
}: {
  src: string
  alt?: string
  eager?: boolean
  /** First-screen / LCP: eager + fetchpriority high. */
  priority?: boolean
  width?: number
  height?: number
  sizes?: string
  srcSet?: string
  /** card → ~480px transform; detail → ~1200px; raw → no transform. */
  variant?: 'card' | 'detail' | 'hero' | 'raw'
}) {
  const boot = eager || priority
  let href = src
  let set = srcSet
  let layoutSizes = sizes
  if (variant !== 'raw' && src) {
    if (variant === 'hero') {
      href = resizedMediaUrl(src, { width: width || 1200, quality: 70 })
    } else if (variant === 'detail') {
      href = resizedMediaUrl(src, { width: DETAIL_WIDTH, quality: 75 })
      set = set || detailSrcSet(src)
      layoutSizes = layoutSizes || detailSizes()
    } else {
      href = resizedMediaUrl(src, { width: CARD_WIDTH, quality: 72 })
      set = set || cardSrcSet(src)
      layoutSizes = layoutSizes || cardSizes()
    }
  }
  return (
    <img
      src={href}
      alt={alt}
      width={width}
      height={height}
      sizes={layoutSizes || undefined}
      srcSet={set || undefined}
      loading={boot ? 'eager' : 'lazy'}
      fetchPriority={priority ? 'high' : 'auto'}
      decoding="async"
      referrerPolicy="no-referrer"
      className="rgm-photo"
      onError={(event) => {
        // Fall back once to the original URL if the transform endpoint fails.
        const node = event.currentTarget
        if (node.dataset.rgmFallback === '1') {
          node.style.display = 'none'
          return
        }
        if (src && node.src !== src) {
          node.dataset.rgmFallback = '1'
          node.src = src
          node.removeAttribute('srcset')
          return
        }
        node.style.display = 'none'
      }}
    />
  )
}

export function Stars({ value }: { value: number }) {
  const full = Math.round(value)
  return (
    <span className="stars" aria-label={`${value} out of 5`}>
      {'★★★★★'.slice(0, full)}
      <span>{'★★★★★'.slice(full)}</span>
    </span>
  )
}

export function Sheet({
  title,
  onClose,
  children,
}: {
  title: string
  onClose: () => void
  children: ReactNode
}) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="sheet-root" onMouseDown={onClose}>
      <div
        className="sheet"
        role="dialog"
        aria-label={title}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="grab" />
        <div className="sheet-head">
          <h2>{title}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <Icon name="close" size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

export function BlueTick({ on }: { on: boolean }) {
  if (!on) return null
  return (
    <i className="blue-tick" aria-label="Verified">
      ✓
    </i>
  )
}

export function Overlay({ children }: { children: ReactNode }) {
  const [node, setNode] = useState<HTMLElement | null>(null)
  useEffect(() => {
    setNode(document.getElementById('rgm-overlay'))
  }, [])
  if (!node) return null
  return createPortal(children, node)
}
