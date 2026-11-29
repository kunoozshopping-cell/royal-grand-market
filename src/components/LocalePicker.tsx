import { useEffect, useState } from 'react'
import {
  CURRENCY_OPTIONS,
  LANGUAGE_OPTIONS,
  preferCurrencyFromIp,
  setBuyerCurrency,
  setBuyerLanguage,
  t,
  useBuyerLocale,
  type BuyerCurrency,
  type BuyerLanguage,
} from '../buyerLocale'

/** Floating language + currency controls for worldwide buyers. */
export function LocalePicker() {
  const locale = useBuyerLocale()
  const [open, setOpen] = useState(false)

  useEffect(() => {
    void preferCurrencyFromIp()
  }, [])

  return (
    <div className={`locale-picker${open ? ' is-open' : ''}`}>
      <button
        type="button"
        className="locale-picker-toggle"
        aria-expanded={open}
        aria-controls="rgm-locale-panel"
        onClick={() => setOpen((value) => !value)}
      >
        <span>{locale.language.toUpperCase()}</span>
        <span aria-hidden="true">·</span>
        <span>{locale.currency}</span>
      </button>
      {open ? (
        <div id="rgm-locale-panel" className="locale-picker-panel" role="dialog" aria-label={t('common.locale')}>
          <label className="locale-field">
            <span>{t('common.language')}</span>
            <select
              value={locale.language}
              onChange={(event) => setBuyerLanguage(event.target.value as BuyerLanguage)}
            >
              {LANGUAGE_OPTIONS.map((row) => (
                <option key={row.code} value={row.code}>
                  {row.label}
                </option>
              ))}
            </select>
          </label>
          <label className="locale-field">
            <span>{t('common.currency')}</span>
            <select
              value={locale.currency}
              onChange={(event) => setBuyerCurrency(event.target.value as BuyerCurrency)}
            >
              {CURRENCY_OPTIONS.map((row) => (
                <option key={row.code} value={row.code}>
                  {row.label}
                </option>
              ))}
            </select>
          </label>
          <p className="locale-note">{t('pay.note')}</p>
          <button type="button" className="locale-done" onClick={() => setOpen(false)}>
            OK
          </button>
        </div>
      ) : null}
    </div>
  )
}
