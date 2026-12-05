import { useState } from 'react'
import { recordJoin, takeReferrer } from '../affiliate'
import { startFacebookSignIn, startGoogleSignIn } from '../authGoogle'
import { legalPages, loadAccount, saveAccount, sessionStale, type LegalPage, type RgmAccount } from '../legal'
import { LegalCopy } from './LegalDocument'
import { emailAccountNote, emailLooksUsable, lockoutMessage, passwordAccepted, requestSellerPassword, changeAccountPassword } from '../security'
import { Overlay, Sheet } from './ui'

type Step = 'email' | 'password' | 'form' | 'reset'

function displayName(emailValue: string, given: string) {
  const trimmed = given.trim()
  if (trimmed) return trimmed
  const local = emailValue.split('@')[0]?.replace(/[._-]+/g, ' ').trim()
  return local || 'Creator'
}

export function AuthGate({ onEnter }: { onEnter: (account: RgmAccount) => void }) {
  const existing = loadAccount()
  const [signingIn, setSigningIn] = useState(Boolean(existing))
  const [name, setName] = useState(existing?.name ?? '')
  const [email, setEmail] = useState(existing?.email ?? '')
  const [password, setPassword] = useState('')
  const [agree, setAgree] = useState(false)
  const [currentPassword, setCurrentPassword] = useState('')
  const [nextPassword, setNextPassword] = useState('')
  const [note, setNote] = useState(() => (sessionStale() ? 'This session has been inactive for 2 months. Sign in again.' : ''))
  const [locked, setLocked] = useState(false)
  const [again, setAgain] = useState('')
  const [busy, setBusy] = useState(false)
  const [step, setStep] = useState<Step>('form')
  const [legal, setLegal] = useState<LegalPage | null>(null)
  const [forgot, setForgot] = useState(false)

  function show(result: { locked: boolean; message: string }) {
    setLocked(result.locked)
    setNote(result.locked ? lockoutMessage : result.message)
  }

  function continueEmail() {
    const emailValue = email.trim().toLowerCase()
    if (!emailLooksUsable(emailValue)) {
      setNote('Add your email.')
      return
    }
    setEmail(emailValue)
    setNote('')
    setStep('password')
  }

  async function signUp() {
    const emailValue = email.trim().toLowerCase()
    const blocked = emailAccountNote(emailValue)
    if (blocked) {
      setNote(blocked)
      return
    }
    if (!passwordAccepted(password)) {
      setNote('Use at least 8 characters, with a letter and a number.')
      return
    }
    const label = displayName(emailValue, name)
    if (label.trim().length < 2) {
      setNote('Add your name.')
      return
    }
    setEmail(emailValue)
    setName(label)
    setBusy(true)
    try {
      const result = await requestSellerPassword(emailValue, password, label, true)
      if (!result.ok) {
        show(result)
        if (result.message.includes('already has an account') || result.message.includes('Sign in')) {
          setSigningIn(true)
          setPassword('')
          setAgree(false)
        }
        return
      }
      finish(password, result.name || label)
    } catch {
      setNote('The account was not opened. Try again.')
    } finally {
      setBusy(false)
    }
  }

  async function signIn() {
    const emailValue = (email || existing?.email || '').trim().toLowerCase()
    if (!emailLooksUsable(emailValue)) {
      setNote('Add your email.')
      return
    }
    if (!password.trim()) {
      setNote('Add a password.')
      return
    }
    setEmail(emailValue)
    setBusy(true)
    try {
      const result = await requestSellerPassword(emailValue, password)
      if (!result.ok) {
        show(result)
        return
      }
      finish(password, result.name || displayName(emailValue, name))
    } catch {
      setNote('Sign in did not complete. Try again.')
    } finally {
      setBusy(false)
    }
  }

  async function continueWithSocial(kind: 'google' | 'facebook') {
    setBusy(true)
    setNote('')
    setLocked(false)
    const label = kind === 'google' ? 'Google' : 'Facebook'
    try {
      const result = kind === 'google' ? await startGoogleSignIn() : await startFacebookSignIn()
      if (!result.ok) {
        setNote(result.message)
        return
      }
      setNote(`Opening ${label}…`)
    } catch {
      setNote(`${label} sign-in did not start. Try again.`)
    } finally {
      setBusy(false)
    }
  }

  async function saveReset() {
    const emailValue = (email || existing?.email || '').trim().toLowerCase()
    if (!emailValue) {
      setNote('Add the email once, when you create the account.')
      return
    }
    if (!currentPassword.trim()) {
      setNote('Add the current password.')
      return
    }
    if (!passwordAccepted(nextPassword) || nextPassword !== again) {
      setNote('Use a new password of at least 8 characters, with a letter and a number, and enter it twice.')
      return
    }
    setEmail(emailValue)
    setBusy(true)
    const result = await changeAccountPassword(nextPassword, currentPassword, emailValue)
    setBusy(false)
    if (!result.ok) {
      // Allow local password change when remote session is unavailable.
      const previous = loadAccount()
      if (previous?.email === emailValue && previous.password === currentPassword) {
        finish(nextPassword, name || previous.name || '')
        return
      }
      show(result)
      return
    }
    finish(nextPassword, name || existing?.name || '')
  }

  function finish(next: string, confirmedName: string) {
    const emailValue = email.trim().toLowerCase()
    const previous = loadAccount()
    const kept = next || (previous?.email === emailValue ? previous.password : '')
    const referredBy = previous?.referredBy || (!existing ? takeReferrer(emailValue) : undefined)
    const account: RgmAccount = {
      name: (confirmedName || name || previous?.name || 'Creator').trim(),
      email: emailValue,
      password: kept,
      ...(referredBy ? { referredBy } : {}),
    }
    saveAccount(account)
    if (referredBy && !existing) void recordJoin(referredBy, emailValue)
    onEnter(account)
  }

  return (
    <div className="auth-screen">
      <p className="kicker dark">RGM</p>
      <h1>{step === 'password' ? 'Password' : step === 'reset' ? 'New password' : forgot ? 'Change password' : signingIn ? 'Sign in' : 'Create your account'}</h1>
      <p className="lede">
        {step === 'password'
          ? 'Add a password with at least 8 characters, one letter and one number.'
          : step === 'reset' || forgot
            ? 'Add the current password, then choose a new one. No email code is needed.'
            : signingIn
              ? existing?.email
                ? 'This email already has an RGM account. Add the password to sign in.'
                : 'Sign in with your email and password. Free templates download after you open an account.'
              : 'Use any real email from any country and a password. Temporary mail is not accepted. Then download free digital templates.'}
      </p>
      {step === 'email' && (
        <label className="field">
          <span>Email</span>
          <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="username" />
        </label>
      )}
      {step === 'password' && (
        <>
          <label className="field">
            <span>Password</span>
            <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete={signingIn ? 'current-password' : 'new-password'} />
          </label>
          {!signingIn && (
            <label className="auth-agree">
              <input type="checkbox" checked={agree} onChange={(event) => setAgree(event.target.checked)} />
              <span>
                I agree to the{' '}
                <button type="button" onClick={() => setLegal('privacy')}>
                  Privacy policy
                </button>{' '}
                and the{' '}
                <button type="button" onClick={() => setLegal('terms')}>
                  Policy
                </button>
                . A template payment can be returned within 24 hours.
              </span>
            </label>
          )}
        </>
      )}
      {step === 'form' && (
        <>
          {signingIn && existing?.email ? (
            <p className="lede tight">{existing.email}</p>
          ) : (
            <label className="field">
              <span>Email</span>
              <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="username" />
            </label>
          )}
          {!forgot && (
            <label className="field">
              <span>Password</span>
              <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete={signingIn ? 'current-password' : 'new-password'} />
            </label>
          )}
          {!forgot && !signingIn && (
            <p className="lede tight">
              Create account agrees to the{' '}
              <button type="button" className="auth-inline" onClick={() => setLegal('privacy')}>
                Privacy policy
              </button>{' '}
              and the{' '}
              <button type="button" className="auth-inline" onClick={() => setLegal('terms')}>
                Policy
              </button>
              .
            </p>
          )}
        </>
      )}
      {(step === 'reset' || (step === 'form' && forgot)) && (
        <>
          <label className="field">
            <span>Current password</span>
            <input type="password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} autoComplete="current-password" />
          </label>
          <label className="field">
            <span>New password</span>
            <input type="password" value={nextPassword} onChange={(event) => setNextPassword(event.target.value)} autoComplete="new-password" />
          </label>
          <label className="field">
            <span>Repeat new password</span>
            <input type="password" value={again} onChange={(event) => setAgain(event.target.value)} autoComplete="new-password" />
          </label>
        </>
      )}
      {signingIn && step === 'form' && !forgot && (
        <p className="auth-links">
          <button type="button" onClick={() => setLegal('privacy')}>
            Privacy policy
          </button>
          <button type="button" onClick={() => setLegal('terms')}>
            Policy
          </button>
          <button type="button" onClick={() => setLegal('refund')}>
            Refund policy
          </button>
        </p>
      )}
      {note && <p className={locked ? 'lede auth-lock' : 'lede'}>{note}</p>}
      {(step === 'form' || step === 'email') && !forgot && (
        <>
          <button
            type="button"
            className="btn-google btn-block"
            disabled={busy}
            onClick={() => void continueWithSocial('google')}
          >
            <span className="btn-google-icon" aria-hidden="true">
              G
            </span>
            Continue with Google
          </button>
          <button
            type="button"
            className="btn-facebook btn-block"
            disabled={busy}
            onClick={() => void continueWithSocial('facebook')}
          >
            <span className="btn-facebook-icon" aria-hidden="true">
              f
            </span>
            Continue with Facebook
          </button>
          <p className="auth-or" aria-hidden="true">
            or
          </p>
        </>
      )}
      <button
        type="button"
        className="btn-primary btn-block"
        disabled={busy}
        onClick={() =>
          void (step === 'reset' || (step === 'form' && forgot)
            ? saveReset()
            : step === 'email'
              ? continueEmail()
              : step === 'password'
                ? signingIn
                  ? signIn()
                  : signUp()
                : signingIn
                  ? signIn()
                  : signUp())
        }
      >
        {step === 'reset' || (step === 'form' && forgot)
          ? 'Save new password'
          : step === 'email' || step === 'password'
            ? 'Continue'
            : signingIn
              ? 'Sign in'
              : 'Create account'}
      </button>
      {signingIn && (step === 'email' || step === 'password' || (step === 'form' && !forgot)) && (
        <button
          type="button"
          className="auth-forgot"
          disabled={busy}
          onClick={() => {
            setCurrentPassword('')
            setNextPassword('')
            setAgain('')
            setNote('')
            setForgot(true)
            setStep('reset')
          }}
        >
          Change password
        </button>
      )}
      {(step === 'email' || step === 'password') && !signingIn && (
        <button
          type="button"
          className="btn-line btn-block"
          onClick={() => {
            setSigningIn(true)
            setStep('email')
            setForgot(false)
            setNote('')
            setLocked(false)
          }}
        >
          Sign in
        </button>
      )}
      {(step === 'email' || step === 'password') && signingIn && (
        <button
          type="button"
          className="btn-line btn-block"
          onClick={() => {
            setSigningIn(false)
            setStep('email')
            setForgot(false)
            setNote('')
            setLocked(false)
          }}
        >
          Create an account
        </button>
      )}
      {step === 'form' && !forgot && !signingIn && (
        <button
          type="button"
          className="btn-line btn-block"
          onClick={() => {
            setSigningIn(true)
            setForgot(false)
            setNote('')
            setLocked(false)
          }}
        >
          Login
        </button>
      )}
      {step === 'form' && !forgot && signingIn && (
        <button
          type="button"
          className="btn-line btn-block"
          onClick={() => {
            setSigningIn(false)
            setStep('form')
            setForgot(false)
            setNote('')
            setLocked(false)
          }}
        >
          Create account
        </button>
      )}
      {step !== 'form' && step !== 'email' && (
        <button
          type="button"
          className="auth-forgot"
          onClick={() => {
            setStep(step === 'reset' ? 'form' : step === 'password' ? 'email' : 'password')
            setForgot(false)
            setNote('')
          }}
        >
          Back
        </button>
      )}
      {legal && (
        <Sheet title={legalPages[legal].title} onClose={() => setLegal(null)}>
          <LegalCopy page={legal} />
        </Sheet>
      )}
    </div>
  )
}

export function SellerAccess({ email: accountEmail, onGranted, onCancel }: { email: string; onGranted: (account: RgmAccount) => void; onCancel: () => void }) {
  const alreadyIn = Boolean(accountEmail.trim())
  const [creating, setCreating] = useState(!alreadyIn)
  const [email, setEmail] = useState(accountEmail)
  const [password, setPassword] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)

  function grantLocal(emailValue: string, nextPassword: string, nameHint: string) {
    const previous = loadAccount()
    const label = (nameHint || displayName(emailValue, previous?.name || '')).trim()
    const account: RgmAccount = {
      name: label,
      email: emailValue,
      password: nextPassword || (previous?.email === emailValue ? previous.password : ''),
      ...(previous?.email === emailValue && previous.referredBy ? { referredBy: previous.referredBy } : {}),
    }
    saveAccount(account)
    onGranted(account)
  }

  async function continueSignedIn() {
    const emailValue = accountEmail.trim().toLowerCase()
    if (!emailLooksUsable(emailValue)) {
      setNote('Sign in with a real email first.')
      return
    }
    setBusy(true)
    setNote('')
    try {
      const previous = loadAccount()
      grantLocal(emailValue, previous?.password || '', previous?.name || displayName(emailValue, ''))
    } catch {
      setNote('Could not open the seller dashboard. Try again.')
    } finally {
      setBusy(false)
    }
  }

  async function openDashboard() {
    const emailValue = email.trim().toLowerCase()
    if (creating) {
      const blocked = emailAccountNote(emailValue)
      if (blocked) {
        setNote(blocked)
        return
      }
    } else if (!emailLooksUsable(emailValue)) {
      setNote('Add your email.')
      return
    }
    if (creating && !passwordAccepted(password)) {
      setNote('Use at least 8 characters, with a letter and a number.')
      return
    }
    if (!password.trim()) {
      setNote('Add your password.')
      return
    }
    setEmail(emailValue)
    setBusy(true)
    setNote('')
    try {
      const label = displayName(emailValue, '')
      const result = await requestSellerPassword(emailValue, password, label, creating)
      if (!result.ok) {
        setNote(result.locked ? lockoutMessage : result.message || 'That did not work. Try again.')
        if (result.message.includes('already has an account')) setCreating(false)
        return
      }
      grantLocal(emailValue, password, result.name || label)
    } catch {
      setNote('Sign-in did not complete. Check your connection and try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Overlay>
      <Sheet title="Seller dashboard" onClose={onCancel}>
        {alreadyIn && !creating ? (
          <>
            <p className="lede">Continue as <strong>{accountEmail}</strong> to open your seller tools.</p>
            {note && <p className="lede">{note}</p>}
            <button type="button" className="btn-primary btn-block" disabled={busy} onClick={() => void continueSignedIn()}>
              {busy ? 'Opening…' : 'Open seller dashboard'}
            </button>
            <button
              type="button"
              className="btn-line btn-block"
              disabled={busy}
              onClick={() => {
                setCreating(true)
                setNote('')
              }}
            >
              Use a different email
            </button>
          </>
        ) : (
          <>
            <p className="lede">
              {creating
                ? 'Use a real email and a password from any country. No email code. Temporary mail is not accepted.'
                : 'Add the email and password for this seller account.'}
            </p>
            <label className="field">
              <span>Email</span>
              <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="username" />
            </label>
            <label className="field">
              <span>Password</span>
              <input
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete={creating ? 'new-password' : 'current-password'}
              />
            </label>
            {note && <p className="lede">{note}</p>}
            <button
              type="button"
              className="btn-google btn-block"
              disabled={busy}
              onClick={() => {
                setBusy(true)
                setNote('')
                void startGoogleSignIn()
                  .then((result) => {
                    if (!result.ok) setNote(result.message)
                    else setNote('Opening Google…')
                  })
                  .catch(() => setNote('Google sign-in did not start. Try again.'))
                  .finally(() => setBusy(false))
              }}
            >
              <span className="btn-google-icon" aria-hidden="true">
                G
              </span>
              Continue with Google
            </button>
            <button
              type="button"
              className="btn-facebook btn-block"
              disabled={busy}
              onClick={() => {
                setBusy(true)
                setNote('')
                void startFacebookSignIn()
                  .then((result) => {
                    if (!result.ok) setNote(result.message)
                    else setNote('Opening Facebook…')
                  })
                  .catch(() => setNote('Facebook sign-in did not start. Try again.'))
                  .finally(() => setBusy(false))
              }}
            >
              <span className="btn-facebook-icon" aria-hidden="true">
                f
              </span>
              Continue with Facebook
            </button>
            <p className="auth-or" aria-hidden="true">
              or
            </p>
            <button type="button" className="btn-primary btn-block" disabled={busy} onClick={() => void openDashboard()}>
              {busy ? 'Please wait…' : creating ? 'Create account' : 'Login'}
            </button>
            <button
              type="button"
              className="btn-line btn-block"
              disabled={busy}
              onClick={() => {
                setCreating((value) => !value)
                setNote('')
              }}
            >
              {creating ? 'Login' : 'Create account'}
            </button>
          </>
        )}
      </Sheet>
    </Overlay>
  )
}
