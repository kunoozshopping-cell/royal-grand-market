import { useEffect } from 'react'
import { SiteFooter } from './SiteFooter'
import { legalPages, type LegalPage } from '../legal'
import { TRUST_PAGES, trustRoute, type TrustSlug } from '../trustContent'

export function legalRoute(): TrustSlug | null {
  return trustRoute()
}

/** In-app policy sheets (AuthGate / Profile) — uses legal.ts copy. */
export function LegalCopy({ page }: { page: LegalPage }) {
  return (
    <>
      {legalPages[page].sections.map((paragraph, index) => (
        <p key={index} className="lede">
          {paragraph}
        </p>
      ))}
    </>
  )
}

export function LegalDocument({ page }: { page: TrustSlug }) {
  const doc = TRUST_PAGES[page]
  useEffect(() => {
    document.title = doc.title
  }, [doc.title])
  return (
    <div className="legal-page">
      <main className="legal-page-inner">
        <p className="stage-kicker">RGM</p>
        <h1>{doc.h1}</h1>
        {doc.sections.map((paragraph, index) => (
          <p key={index} className="lede">
            {paragraph}
          </p>
        ))}
        <nav className="legal-links" aria-label="Policies">
          {(Object.keys(TRUST_PAGES) as TrustSlug[]).map((key) => (
            <a key={key} href={`/${key}`} aria-current={key === page ? 'page' : undefined}>
              {TRUST_PAGES[key].h1}
            </a>
          ))}
          <a href="/">Royal Grand Market</a>
        </nav>
      </main>
      <SiteFooter />
    </div>
  )
}
