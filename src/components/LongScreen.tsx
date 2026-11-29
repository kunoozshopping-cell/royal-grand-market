import { useEffect, useMemo, useRef, useState } from 'react'
import { defaultFeed, deletedVideosKey, emptyIds, feedKey, filmsKey, liveFeed, rankFeed, subscriptionsKey, toggleSubscription, useLive, type ChannelSubscription } from '../control'
import { accountRequiredMessage, addVideoComment, emptyVideoComments, videoCommentsKey } from '../videoTalk'
import { initials, longVideos, toneFor, videoTopics, type LongVideo, type Uploaded, type VideoTopic } from '../data'
import { publicVideosKey, type SharedVideo } from '../mediaSync'
import { downloadFilm } from '../filmStore'
import { recordWatch, useWatchLog, viewsFor } from '../watchLog'
import { liveOfficialLong, useGovernance } from '../governance'
import { FilmClip, OfficialMark, RgmBadge } from './FilmClip'
import { BlueTick, Icon, PageH1, Photo } from './ui'
import { sitePath } from '../siteUrl'

type Size = 'small' | 'normal' | 'large'

const sizes: { id: Size; label: string }[] = [
  { id: 'small', label: 'Small' },
  { id: 'normal', label: 'Fit' },
  { id: 'large', label: 'Large' },
]

export function LongScreen({
  hidden,
  uploads = [],
  channelName = 'Creator',
  viewerEmail = '',
  channelQuery = '',
  watchId,
  onOpen,
  onBack,
  onToast,
}: {
  hidden: boolean
  uploads?: Uploaded[]
  channelName?: string
  viewerEmail?: string
  channelQuery?: string
  watchId: string | null
  onOpen: (id: string) => void
  onBack: () => void
  onToast: (text: string) => void
}) {
  const [searchOpen, setSearchOpen] = useState(channelQuery.length > 0)
  const [query, setQuery] = useState(channelQuery)
  const [topic, setTopic] = useState<VideoTopic | 'All'>('All')
  const [size, setSize] = useState<Size>('normal')
  const rootRef = useRef<HTMLElement>(null)
  useEffect(() => {
    if (!hidden) return
    rootRef.current?.querySelectorAll('video').forEach((video) => {
      video.pause()
      video.muted = true
    })
  }, [hidden])
  const deletedIds = useLive(deletedVideosKey, [] as string[])
  const subscriptions = useLive(subscriptionsKey, [] as ChannelSubscription[])
  const gone = new Set(Array.isArray(deletedIds) ? deletedIds : [])
  const videoComments = useLive(videoCommentsKey, emptyVideoComments)
  const hiddenFilms = useLive(filmsKey, emptyIds)
  const sharedVideos = useLive(publicVideosKey, [] as SharedVideo[])
  const feedRank = liveFeed(useLive(feedKey, defaultFeed))
  const { videos, closedChannels, verified, films: official, copyrights } = useGovernance()
  const blocked = new Set(videos.filter((item) => item.status !== 'live').map((item) => item.id))
  const uploadedLong: LongVideo[] = uploads
    .filter((item) => item.kind === 'Long')
    .map((item) => ({
      id: item.id,
      title: item.title,
      channel: channelName,
      views: `${item.views ?? 0}`,
      when: item.uploadedAt || 'Today',
      duration: item.chapters?.at(-1)?.at || '',
      image: item.thumb || '',
      tone: toneFor(channelName),
      description: item.description || item.title,
      topic: 'Enjoyment',
      videoKey: item.videoKey,
      videoUrl: item.videoUrl,
    }))
  const sharedLong: LongVideo[] = (Array.isArray(sharedVideos) ? sharedVideos : [])
    .filter((item) => item.kind === 'Long' && item.videoUrl)
    .map((item) => ({
      id: item.id,
      title: item.title,
      channel: item.channel,
      views: '0',
      when: 'Today',
      duration: '',
      image: item.thumb,
      tone: toneFor(item.channel),
      description: item.description || item.title,
      topic: 'Enjoyment',
      videoUrl: item.videoUrl,
    }))
  const seenLong = new Set<string>()
  const hits = useWatchLog()
  const films = rankFeed(
    [...uploadedLong, ...sharedLong, ...liveOfficialLong(official), ...longVideos].filter((item) => {
      if (seenLong.has(item.id)) return false
      seenLong.add(item.id)
      return !gone.has(item.id) && !hiddenFilms.includes(item.id) && !blocked.has(item.id) && !copyrights.has(item.id) && !closedChannels.includes(item.channel.toLowerCase())
    }),
    feedRank,
  ).map((item) => ({ ...item, views: `${viewsFor(item.id, hits)}` }))
  const video = films.find((item) => item.id === watchId) ?? null
  const videoId = video?.id
  useEffect(() => {
    if (hidden || !videoId) return
    recordWatch(videoId)
  }, [hidden, videoId])

  const needle = query.trim().toLowerCase()
  const results = useMemo(
    () =>
      films.filter((item) => {
        const inTopic = topic === 'All' || item.topic === topic
        if (!inTopic) return false
        if (!needle) return true
        return `${item.title} ${item.channel} ${item.description} ${item.topic}`.toLowerCase().includes(needle)
      }),
    [films, needle, topic],
  )

  return (
    <section className="screen" hidden={hidden} ref={rootRef}>
      {!video && (
        <>
          <header className="topbar">
            {searchOpen ? (
              <div className="search inbar">
                <Icon name="search" size={18} />
                <input
                  value={query}
                  autoFocus
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search films or channels"
                  aria-label="Search long videos"
                />
                <button
                  type="button"
                  className="search-clear"
                  aria-label="Close search"
                  onClick={() => {
                    setQuery('')
                    setSearchOpen(false)
                  }}
                >
                  <Icon name="close" size={16} />
                </button>
              </div>
            ) : (
              <>
                <PageH1 active={!hidden} className="page-title">
                  Long videos
                </PageH1>
                <button type="button" className="icon-btn" aria-label="Search" onClick={() => setSearchOpen(true)}>
                  <Icon name="search" size={18} />
                </button>
              </>
            )}
          </header>
          <div className="chips" role="tablist" aria-label="Video filters">
            <button type="button" className={`chip ${topic === 'All' ? 'on' : ''}`} onClick={() => setTopic('All')}>
              All
            </button>
            {videoTopics.map((item) => (
              <button
                key={item}
                type="button"
                className={`chip ${topic === item ? 'on' : ''}`}
                onClick={() => setTopic(item)}
              >
                {item}
              </button>
            ))}
          </div>
          <div className="count-row">
            <span>
              {results.length} {results.length === 1 ? 'film' : 'films'}
              {topic !== 'All' ? ` · ${topic}` : ''}
            </span>
          </div>
          {results.length === 0 ? (
            <div className="notice">No film in this filter. Try another, or clear the search.</div>
          ) : (
            <div className="long-grid">
              {results.map((item) => (
                <VideoCard key={item.id} item={item} verified={verified.has(item.channel.toLowerCase())} onOpen={onOpen} />
              ))}
            </div>
          )}
        </>
      )}
      {video && (
        <Watch
          video={video}
          marks={verified}
          active={!hidden}
          size={size}
          onSize={setSize}
          subscribed={(Array.isArray(subscriptions) ? subscriptions : []).some(
            (item) => item.channel.toLowerCase() === video.channel.toLowerCase() && item.email === viewerEmail.toLowerCase(),
          )}
          onSubscribe={() => {
            if (video.channel.toLowerCase() === channelName.toLowerCase()) {
              onToast('Other users subscribe to you from their own account.')
              return
            }
            void toggleSubscription(video.channel, viewerEmail).then((next) => {
              onToast(next ? `Subscribed to ${video.channel}` : `Left ${video.channel}`)
            })
          }}
          comments={(Array.isArray(videoComments) ? videoComments : []).filter((item) => item.filmId === video.id)}
          onComment={(text) => {
            if (!viewerEmail.trim()) {
              onToast(accountRequiredMessage)
              return
            }
            void addVideoComment(video.id, viewerEmail, channelName, text)
          }}
          onOpen={onOpen}
          onBack={onBack}
          onToast={onToast}
        />
      )}
    </section>
  )
}

function VideoCard({ item, verified, onOpen }: { item: LongVideo; verified: boolean; onOpen: (id: string) => void }) {
  return (
    <button type="button" className="vcard" onClick={() => onOpen(item.id)}>
      <div className="vthumb" style={{ background: item.tone }}>
        <Photo src={item.image} alt="" />
        <em className="duration">{item.duration}</em>
        <em className="topic-flag">{item.topic}</em>
      </div>
      <div className="vmeta">
        <span className="channel-dp sm" style={{ background: toneFor(item.channel) }}>
          {item.channel === 'RGM Official' ? <OfficialMark /> : <Photo src={item.image} alt="" />}
        </span>
        <span>
          <strong>{item.title}</strong>
          <span>
            {item.channel}
            <BlueTick on={verified} /> · {item.views} {item.views === '1' ? 'view' : 'views'} · {item.when}
          </span>
        </span>
      </div>
    </button>
  )
}

function Watch({
  video,
  marks,
  active,
  size,
  onSize,
  subscribed,
  onSubscribe,
  comments,
  onComment,
  onOpen,
  onBack,
  onToast,
}: {
  video: LongVideo
  marks: Set<string>
  active: boolean
  size: Size
  onSize: (size: Size) => void
  subscribed: boolean
  onSubscribe: () => void
  comments: { name: string; text: string }[]
  onComment: (text: string) => void
  onOpen: (id: string) => void
  onBack: () => void
  onToast: (text: string) => void
}) {
  const [playing, setPlaying] = useState(false)
  const [descOpen, setDescOpen] = useState(true)
  const [draft, setDraft] = useState('')
  const related = longVideos.filter((item) => item.id !== video.id)

  useEffect(() => {
    setPlaying(false)
    setDraft('')
    setDescOpen(true)
  }, [video.id])

  async function copyLink() {
    const link = sitePath(`/watch/${video.id}`)
    try {
      await navigator.clipboard.writeText(link)
    } catch {
      /* the toast still confirms the action in this preview */
    }
    onToast('Link copied')
  }

  return (
    <div className="watch">
      <div className={`player size-${size}`} style={{ background: video.tone }}>
        {video.videoUrl || video.videoKey ? (
          <FilmClip filmId={video.videoKey} videoUrl={video.videoUrl} poster={video.image} mode="long" active={active} />
        ) : (
          <Photo src={video.image} alt="" />
        )}
        <RgmBadge />
        <button type="button" className="float-btn" onClick={onBack} aria-label="Back">
          <Icon name="back" size={18} />
        </button>
        {!video.videoKey && !video.videoUrl && (
          <>
            <button
              type="button"
              className="play-hit"
              aria-label={playing ? 'Pause' : 'Play'}
              onClick={() => setPlaying((value) => !value)}
            />
            {!playing && (
              <span className="play-btn">
                <Icon name="play" size={26} />
              </span>
            )}
            <div className="scrub">
              <span className={playing ? 'go' : ''} />
            </div>
          </>
        )}
      </div>
      <div className="size-bar" role="group" aria-label="Video size">
        {sizes.map((item) => (
          <button
            key={item.id}
            type="button"
            className={size === item.id ? 'on' : ''}
            onClick={() => onSize(item.id)}
          >
            <Icon name={item.id === 'small' ? 'compress' : item.id === 'large' ? 'expand' : 'long'} size={14} />
            {item.label}
          </button>
        ))}
      </div>
      <div className="watch-body">
        <PageH1 active={active}>{video.title}</PageH1>
        <p className="view-line">
          <strong>{video.views}</strong>
          <span>{video.when}</span>
          <span>{video.duration}</span>
        </p>
        <div className="channel-row">
          <span className="channel-dp" style={{ background: toneFor(video.channel) }}>
            {video.channel === 'RGM Official' ? <OfficialMark /> : <Photo src={video.image} alt="" />}
            {video.channel !== 'RGM Official' && <span className="sr">{initials(video.channel)}</span>}
          </span>
          <p>
            <strong>
              {video.channel}
              <BlueTick on={marks.has(video.channel.toLowerCase())} />
            </strong>
            <span>Channel</span>
          </p>
          <button type="button" className={`sub ${subscribed ? 'on' : ''}`} onClick={onSubscribe}>
            {subscribed ? 'Subscribed' : 'Subscribe'}
          </button>
        </div>
        <div className="watch-actions">
          <button type="button" onClick={() => onToast(`Share ${video.title}`)}>
            <Icon name="share" size={16} />
            Share
          </button>
          <button
            type="button"
            onClick={() => {
              void downloadFilm(video.title, video.videoUrl, video.videoKey).then((ok) => {
                onToast(ok ? 'Download started' : 'This video is not ready to download.')
              })
            }}
          >
            <Icon name="download" size={16} />
            Download
          </button>
          <button type="button" onClick={copyLink}>
            <Icon name="plus" size={16} />
            Copy link
          </button>
        </div>
        <section className="desc-block">
          <button type="button" className="desc-toggle" onClick={() => setDescOpen((open) => !open)}>
            Description
            <span>{descOpen ? 'Hide' : 'Show'}</span>
          </button>
          {descOpen && <p className="desc">{video.description}</p>}
        </section>
        <section className="comments-block">
          <h2>Comments · {comments.length}</h2>
          <form
            className="comment-form"
            onSubmit={(event) => {
              event.preventDefault()
              const text = draft.trim()
              if (!text) return
              onComment(text)
              setDraft('')
            }}
          >
            <input
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Add a comment"
              aria-label="Add a comment"
            />
            <button type="submit" className="btn-primary" disabled={!draft.trim()}>
              Post
            </button>
          </form>
          <ul className="watch-comments">
            {comments.length === 0 && <li>No comments yet.</li>}
            {comments.map((comment, index) => (
              <li key={`${comment.name}-${index}`}>
                <span className="avatar-sm" style={{ background: toneFor(comment.name) }}>
                  {initials(comment.name)}
                </span>
                <p>
                  <strong>{comment.name}</strong>
                  {comment.text}
                </p>
              </li>
            ))}
          </ul>
        </section>
        <h2 className="upnext">Up next</h2>
        {related.map((item) => (
          <VideoCard key={item.id} item={item} verified={marks.has(item.channel.toLowerCase())} onOpen={onOpen} />
        ))}
      </div>
    </div>
  )
}
