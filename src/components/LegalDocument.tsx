import { useEffect } from 'react'
import { legalPages, type LegalPage } from '../legal'

const publicPages = ['privacy', 'terms', 'refund'] as const

export function legalRoute(): LegalPage | null {
  const path = window.location.pathname.replace(/\/$/, '') || '/'
  if (path === '/privacy') return 'privacy'
  if (path === '/terms') return 'terms'
  if (path === '/refund') return 'refund'
  return null
}

export function LegalCopy({ page }: { page: LegalPage }) {
  return (
    <>
      {legalPages[page].sections.map((paragraph, index) => (
        <p key={index} className="lede">{paragraph}</p>
      ))}
    </>
  )
}

export function LegalDocument({ page }: { page: LegalPage }) {
  const doc = legalPages[page]
  useEffect(() => {
    document.title = `${doc.title} — Royal Grand Market`
  }, [doc.title])
  return (
    <main className="legal-page">
      <article className="legal-page-inner">
        <p className="stage-kicker">RGM</p>
        <h1>{doc.title}</h1>
        <LegalCopy page={page} />
        <nav className="legal-links" aria-label="Policies">
          {publicPages.map((key) => (
            <a key={key} href={key === 'privacy' ? '/privacy' : key === 'terms' ? '/terms' : '/refund'} aria-current={key === page ? 'page' : undefined}>
              {legalPages[key].title}
            </a>
          ))}
          <a href="/">Royal Grand Market</a>
        </nav>
      </article>
    </main>
  )
}
