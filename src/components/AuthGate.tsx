import { useRef, useState } from 'react'
import { recordJoin, takeReferrer } from '../affiliate'
import { legalPages, loadAccount, saveAccount, sessionStale, type LegalPage, type RgmAccount } from '../legal'
import { LegalCopy } from './LegalDocument'
import { applySignupPassword, emailAccountNote, emailLooksUsable, lockoutMessage, passwordAccepted, requestEmailOtp, requestPasswordReset, requestSellerPassword, verifyEmailOtp, changeAccountPassword } from '../security'
import { Overlay, Sheet } from './ui'

type Step = 'email' | 'password' | 'form' | 'code' | 'reset'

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
  const [code, setCode] = useState('')
  const [note, setNote] = useState(() => (sessionStale() ? 'This session has been inactive for 2 months. Sign in again.' : ''))
  const [locked, setLocked] = useState(false)
  const [passwordChecked, setPasswordChecked] = useState(false)
  const [again, setAgain] = useState('')
  const [busy, setBusy] = useState(false)
  const [step, setStep] = useState<Step>('form')
  const verified = useRef(false)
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
    setEmail(emailValue)
    setBusy(true)
    try {
      const label = displayName(emailValue, name)
      const result = await requestSellerPassword(emailValue, password, label, true)
      if (!result.ok) {
        show(result)
        if (result.message.includes('already has an account') || result.message.includes('Confirm the email')) {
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

  async function sendOtp() {
    setBusy(true)
    const result = await requestEmailOtp(email)
    setBusy(false)
    setPasswordChecked(false)
    show(result)
    if (result.otp) setStep('code')
  }

  async function recover() {
    setBusy(true)
    const result = await requestPasswordReset(email)
    setBusy(false)
    show(result)
    if (result.otp) setStep('code')
  }

  async function confirmCode() {
    setBusy(true)
    try {
      let chosen = name
      if (!verified.current) {
        if (!/^\d{6}$/.test(code.trim())) {
          setNote('Enter the code from your email.')
          return
        }
        const result = await verifyEmailOtp(email, code)
        if (!result.ok) {
          show(result)
          return
        }
        verified.current = true
        chosen = result.name || name
        if (result.name) setName(result.name)
      }
      if (forgot) {
        setStep('reset')
        setNote('Email code confirmed. Choose a new password.')
        setLocked(false)
        return
      }
      const accountLabel = displayName(email, chosen)
      if (!signingIn && password && passwordChecked) {
        const saved = await applySignupPassword(password, accountLabel)
        if (!saved.ok) {
          show(saved)
          return
        }
      }
      finish(passwordChecked ? password : '', accountLabel)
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
      <h1>{step === 'code' ? 'Email code' : step === 'password' ? 'Password' : step === 'reset' ? 'New password' : forgot ? 'Forgot password' : signingIn ? 'Sign in' : 'Create your account'}</h1>
      <p className="lede">
        {step === 'code'
          ? `Enter the 6-digit code sent to ${email.trim().toLowerCase()}.`
          : step === 'password'
            ? 'After this password, a code is sent to your email. The account opens when that code is confirmed.'
            : step === 'reset'
            ? 'The email stays the one you added the first time. Add the current password, then the new one.'
            : forgot
              ? 'Password recovery sends an email code. It stays closed during a 12-hour lock.'
              : signingIn
                ? existing?.email
                  ? 'This email already has an RGM account. Add the password to sign in.'
                  : 'Sign in with your RGM email and password. Free files still download without an account.'
                : 'Use a real email (Gmail, Yahoo, Outlook, or your company mail) and a password. Temporary mail is not accepted. If this email already has an account, use Login instead.'}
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
      {step === 'code' && (
        <label className="field">
          <span>Email code</span>
          <input value={code} inputMode="numeric" autoComplete="one-time-code" maxLength={6} onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))} />
        </label>
      )}
      {step === 'reset' && (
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
      {signingIn && step === 'form' && (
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
      <button
        type="button"
        className="btn-primary btn-block"
        disabled={busy}
        onClick={() => void (step === 'code' ? confirmCode() : step === 'reset' ? saveReset() : step === 'email' ? continueEmail() : step === 'password' ? (signingIn ? signIn() : signUp()) : forgot ? recover() : signingIn ? signIn() : signUp())}
      >
        {step === 'code' ? 'Confirm code' : step === 'reset' ? 'Save new password' : step === 'email' || step === 'password' ? 'Continue' : forgot ? 'Send email code' : signingIn ? 'Sign in' : 'Create account'}
      </button>
      {locked && step === 'form' && (
        <button type="button" className="btn-line btn-block" disabled={busy} onClick={() => void sendOtp()}>
          Use email OTP
        </button>
      )}
      {signingIn && (step === 'email' || step === 'password') && (
        <button
          type="button"
          className="auth-forgot"
          disabled={busy}
          onClick={() => {
            setCurrentPassword('')
            setNextPassword('')
            setAgain('')
            setNote('')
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
      {step === 'form' && signingIn && !forgot && (
        <button
          type="button"
          className="auth-forgot"
          disabled={busy}
          onClick={() => {
            setForgot(true)
            setNote('')
            setLocked(false)
          }}
        >
          Forgot password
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
            setCode('')
            setNote('')
            verified.current = false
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
  const [creating, setCreating] = useState(!accountEmail)
  const [email, setEmail] = useState(accountEmail)
  const [password, setPassword] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)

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
    try {
      const label = displayName(emailValue, '')
      const result = await requestSellerPassword(emailValue, password, label, creating)
      if (!result.ok) {
        setNote(result.message)
        if (result.message.includes('already has an account')) setCreating(false)
        return
      }
      const previous = loadAccount()
      const account: RgmAccount = {
        name: (result.name || label).trim(),
        email: emailValue,
        password,
        ...(previous?.email === emailValue && previous.referredBy ? { referredBy: previous.referredBy } : {}),
      }
      saveAccount(account)
      onGranted(account)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Overlay>
      <Sheet title="Seller dashboard" onClose={onCancel}>
        <p className="lede">{creating ? 'Use a real email and a password. Temporary mail is not accepted.' : accountEmail ? 'The email is already on this account. Add the password.' : 'Add the email and password for this seller account. The dashboard opens when they match.'}</p>
        {creating || !accountEmail ? (
          <label className="field">
            <span>Email</span>
            <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="username" />
          </label>
        ) : (
          <p className="lede tight">{accountEmail}</p>
        )}
        <label className="field">
          <span>Password</span>
          <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete={creating ? 'new-password' : 'current-password'} />
        </label>
        {note && <p className="lede">{note}</p>}
        <button type="button" className="btn-primary btn-block" disabled={busy} onClick={() => void openDashboard()}>
          {creating ? 'Create account' : 'Open seller dashboard'}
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
      </Sheet>
    </Overlay>
  )
}
