import { DESK_SECRET_WORD, DESK_UNLOCK_STORE } from './deskPath'

type Props = {
  onUnlock: () => void
}

/**
 * Public-looking English status page. Login / QR never appear here.
 * Owner unlocks by clicking one normal word: diagnostics
 */
export function DeskCover({ onUnlock }: Props) {
  function unlock() {
    try {
      sessionStorage.setItem(DESK_UNLOCK_STORE, '1')
    } catch {
      /* ignore */
    }
    onUnlock()
  }

  return (
    <main className="desk-cover">
      <div className="desk-cover-glow" aria-hidden="true" />
      <div className="desk-cover-card">
        <p className="desk-cover-kicker">System notice</p>
        <h1>Service status</h1>
        <p className="desk-cover-lede">
          This endpoint is reserved for internal{' '}
          <button type="button" className="cover-secret" onClick={unlock}>
            {DESK_SECRET_WORD}
          </button>
          . Public storefront traffic should use the main marketplace site.
        </p>
        <ul className="desk-cover-list">
          <li>
            Build pipeline: <strong>healthy</strong>
          </li>
          <li>
            Edge cache: <strong>warm</strong>
          </li>
          <li>
            Content sync: <strong>idle</strong>
          </li>
        </ul>
        <p className="desk-cover-copy">
          Nothing on this page is interactive for visitors. If you reached this URL by mistake, return to the shop
          homepage.
        </p>
        <p className="desk-cover-foot">English only · no customer tools on this host path</p>
      </div>
    </main>
  )
}
