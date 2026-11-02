import { useState, type ReactNode } from 'react'
import { fileReport } from '../../governance'
import { Icon, Overlay, Sheet } from '../ui'

const reportReasons = ['Copyright violation', 'Spam', 'Inappropriate content', 'Scam'] as const

export function ShortsActionOverlay({
  avatar,
  filmId,
  title,
  liked,
  likeCount,
  commentCount,
  saved,
  saveCount,
  onLike,
  onComment,
  onSave,
  onDownload,
  onRepost,
  onCopy,
  onToast,
  viewerEmail = '',
  viewerName = '',
}: {
  avatar?: ReactNode
  filmId: string
  title: string
  liked: boolean
  likeCount: string
  commentCount: string
  saved: boolean
  saveCount: string
  onLike: () => void
  onComment: () => void
  onSave: () => void
  onDownload: () => void
  onRepost: () => void
  onCopy: () => void
  onToast: (text: string) => void
  viewerEmail?: string
  viewerName?: string
}) {
  const [shareOpen, setShareOpen] = useState(false)
  const [reportOpen, setReportOpen] = useState(false)
  const [reason, setReason] = useState<(typeof reportReasons)[number]>(reportReasons[0])
  const [burst, setBurst] = useState(0)

  return (
    <>
      <div className="rail">
        {avatar}
        <button
          type="button"
          className={`act${liked ? ' liked' : ''}`}
          aria-label="Like"
          onClick={() => {
            if (!liked) setBurst((value) => value + 1)
            onLike()
          }}
        >
          <span key={burst} className={liked ? 'heart-pop' : undefined}>
            <Icon name={liked ? 'heartFill' : 'heart'} />
          </span>
          <span>{likeCount}</span>
        </button>
        <button type="button" className="act" aria-label="Comments" onClick={onComment}>
          <Icon name="chat" />
          <span>{commentCount}</span>
        </button>
        <button type="button" className={`act${saved ? ' on' : ''}`} aria-label="Save" onClick={onSave}>
          <Icon name={saved ? 'bookmarkFill' : 'bookmark'} />
          <span>{saveCount}</span>
        </button>
        <button type="button" className="act" aria-label="Share" onClick={() => setShareOpen(true)}>
          <Icon name="share" />
          <span>Share</span>
        </button>
        <button type="button" className="act" aria-label="Download" onClick={onDownload}>
          <Icon name="download" />
          <span>Download</span>
        </button>
      </div>
      {shareOpen && (
        <Overlay>
          <Sheet
            title="Share"
            onClose={() => setShareOpen(false)}
          >
            <div className="sheet-list">
              <button
                type="button"
                onClick={() => {
                  onRepost()
                  setShareOpen(false)
                }}
              >
                Repost
              </button>
              <button
                type="button"
                onClick={() => {
                  onCopy()
                  setShareOpen(false)
                }}
              >
                Copy link
              </button>
              <button
                type="button"
                onClick={() => {
                  setShareOpen(false)
                  setReportOpen(true)
                }}
              >
                Report
              </button>
            </div>
          </Sheet>
        </Overlay>
      )}
      {reportOpen && (
        <Overlay>
          <Sheet title="Report" onClose={() => setReportOpen(false)}>
            <p className="lede">Why are you reporting this video?</p>
            <div className="choice-row">
              {reportReasons.map((item) => (
                <button key={item} type="button" className={`choice ${reason === item ? 'on' : ''}`} onClick={() => setReason(item)}>
                  {item}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="btn-primary btn-block"
              onClick={() => {
                void fileReport({
                  targetId: filmId,
                  target: title,
                  kind: 'video',
                  reason,
                  fromEmail: viewerEmail,
                  fromName: viewerName,
                })
                setReportOpen(false)
                onToast('Report sent')
              }}
            >
              Send report
            </button>
          </Sheet>
        </Overlay>
      )}
    </>
  )
}
