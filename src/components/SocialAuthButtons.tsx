import { SOCIAL_LOGIN_OPTIONS, startSocialSignIn, type SocialProvider } from '../authGoogle'

export function SocialAuthButtons({
  busy,
  onBusy,
  onNote,
}: {
  busy: boolean
  onBusy: (next: boolean) => void
  onNote: (text: string) => void
}) {
  async function run(provider: SocialProvider, label: string) {
    onBusy(true)
    onNote('')
    try {
      const result = await startSocialSignIn(provider)
      if (!result.ok) {
        onNote(result.message)
        return
      }
      onNote(`Opening ${label}…`)
    } catch {
      onNote(`${label} sign-in did not start. Try again.`)
    } finally {
      onBusy(false)
    }
  }

  return (
    <div className="social-auth-stack">
      {SOCIAL_LOGIN_OPTIONS.map((item) => (
        <button
          key={item.id}
          type="button"
          className={`${item.className} btn-block`}
          disabled={busy}
          onClick={() => void run(item.id, item.label)}
        >
          <span className={`${item.className}-icon`} aria-hidden="true">
            {item.mark}
          </span>
          Continue with {item.label}
        </button>
      ))}
      <p className="auth-or" aria-hidden="true">
        or
      </p>
    </div>
  )
}
