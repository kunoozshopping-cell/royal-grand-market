import { useEffect, useRef, useState, type DragEvent, type MouseEvent } from 'react'
import { parseDemoSource } from '../demoPlayer'
import { RgmBadge } from './FilmClip'

type Props = {
  src: string
  poster?: string
  title?: string
  className?: string
  /** Loop watermarked preview by default for faceless demos */
  loop?: boolean
  compact?: boolean
}

/**
 * Buyer-facing demo / watermarked preview.
 * Best-effort copy protection: no download control, no context menu, no PiP.
 * Third-party embeds (YouTube/Vimeo) cannot fully block saves.
 * Audio stays on: muted is never hardcoded. Buyers get native controls plus Unmute.
 */
export function DemoPlayer({ src, poster, title = 'Demo preview', className = '', loop = true, compact = false }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [muted, setMuted] = useState(false)
  const source = parseDemoSource(src)

  function blockMenu(event: MouseEvent | DragEvent) {
    event.preventDefault()
    event.stopPropagation()
  }

  useEffect(() => {
    const node = videoRef.current
    if (!node) return
    node.defaultMuted = false
    node.muted = false
    node.volume = 1
    setMuted(false)
  }, [src])

  function toggleSound() {
    const node = videoRef.current
    if (!node) return
    node.muted = !node.muted
    if (!node.muted) node.volume = 1
    setMuted(node.muted || node.volume === 0)
    if (!node.muted) void node.play().catch(() => undefined)
  }

  if (source.kind === 'youtube' || source.kind === 'vimeo') {
    return (
      <div
        className={`demo-player demo-embed ${compact ? 'compact' : ''} ${className}`.trim()}
        onContextMenu={blockMenu}
        onDragStart={blockMenu}
      >
        <iframe
          src={source.playUrl}
          title={title}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
        />
        <RgmBadge />
        <span className="watermark">Preview</span>
      </div>
    )
  }

  if (source.kind === 'mp4' || src.startsWith('blob:') || src.startsWith('data:')) {
    const playSrc = source.kind === 'mp4' ? source.playUrl : src
    return (
      <div
        className={`demo-player demo-html5 ${compact ? 'compact' : ''} ${className}`.trim()}
        onContextMenu={blockMenu}
        onDragStart={blockMenu}
      >
        <video
          ref={videoRef}
          src={playSrc}
          poster={poster || undefined}
          controls
          playsInline
          loop={loop}
          preload="metadata"
          controlsList="nodownload noplaybackrate noremoteplayback"
          disablePictureInPicture
          disableRemotePlayback
          onContextMenu={blockMenu}
          onVolumeChange={(event) => {
            const node = event.currentTarget
            setMuted(node.muted || node.volume === 0)
          }}
        />
        <button type="button" className="sound-btn demo-sound" onClick={toggleSound} aria-pressed={!muted}>
          {muted ? 'Unmute' : 'Mute'}
        </button>
        <RgmBadge />
        <span className="watermark">Preview</span>
      </div>
    )
  }

  return (
    <div className={`demo-player demo-empty ${className}`.trim()}>
      <p>Demo preview is not available for this link.</p>
    </div>
  )
}
