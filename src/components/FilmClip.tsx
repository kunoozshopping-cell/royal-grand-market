import { useEffect, useRef, useState } from 'react'
import { loadFilmFile } from '../filmStore'
import { Icon, Photo } from './ui'

export function OfficialMark() {
  return <span className="mark-r">R</span>
}

export function RgmBadge() {
  return <span className="rgm-badge">RGM</span>
}

export function FilmClip({
  filmId,
  videoUrl,
  poster,
  mode,
  active = true,
}: {
  filmId?: string
  videoUrl?: string
  poster: string
  mode: 'short' | 'long'
  active?: boolean
}) {
  const clip = useRef<HTMLVideoElement>(null)
  const held = useRef(false)
  const [src, setSrc] = useState(videoUrl || '')
  const [muted, setMuted] = useState(false)
  const [paused, setPaused] = useState(false)

  useEffect(() => {
    if (videoUrl) {
      setSrc(videoUrl)
      return
    }
    if (!filmId) return
    let url = ''
    let stop = false
    loadFilmFile(filmId).then((blob) => {
      if (!blob || stop) return
      url = URL.createObjectURL(blob)
      if (!stop) setSrc(url)
    })
    return () => {
      stop = true
      if (url) URL.revokeObjectURL(url)
    }
  }, [filmId, videoUrl])

  useEffect(() => {
    const node = clip.current
    if (!node) return
    let stop = false
    const halt = () => {
      stop = true
      node.pause()
      node.muted = true
    }
    if (!active) {
      held.current = false
      setPaused(false)
      node.dataset.live = '0'
      halt()
      return halt
    }
    if (mode === 'short' && held.current) {
      node.dataset.live = '0'
      node.pause()
      return halt
    }
    if (mode !== 'short') {
      node.dataset.live = '1'
      node.muted = false
      return halt
    }
    node.dataset.live = '1'
    node.muted = false
    setMuted(false)
    const started = node.play()
    if (started) {
      void started
        .then(() => {
          if (stop || node.dataset.live !== '1') halt()
        })
        .catch(() => {
          if (stop || node.dataset.live !== '1') return
          node.muted = true
          setMuted(true)
          void node.play().then(() => {
            if (stop || node.dataset.live !== '1') halt()
          }).catch(() => undefined)
        })
    }
    return halt
  }, [active, mode, src])

  function toggleHold() {
    const node = clip.current
    if (!node || mode !== 'short') return
    if (node.paused) {
      held.current = false
      node.dataset.live = '1'
      setPaused(false)
      void node.play().catch(() => undefined)
      return
    }
    held.current = true
    node.dataset.live = '0'
    setPaused(true)
    node.pause()
  }

  function toggleSound() {
    const node = clip.current
    if (!node) return
    node.muted = !node.muted
    setMuted(node.muted)
    if (!node.muted) void node.play().catch(() => undefined)
  }

  if (!src) return <Photo src={poster} alt="" />
  if (mode === 'short') {
    return (
      <>
        <video
          ref={clip}
          src={src}
          poster={poster}
          autoPlay={active && !paused}
          loop
          playsInline
          muted={muted || !active}
          onClick={toggleHold}
          onPlay={(event) => {
            const node = event.currentTarget
            if (node.dataset.live === '1') return
            node.pause()
            node.muted = true
          }}
        />
        {paused && (
          <span className="hold-mark">
            <Icon name="play" />
          </span>
        )}
        <button type="button" className="sound-btn" onClick={toggleSound}>
          {muted ? 'Sound' : 'Mute'}
        </button>
      </>
    )
  }
  return <video ref={clip} src={src} poster={poster} controls playsInline />
}
