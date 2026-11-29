import { FOOTER_LINKS } from '../trustContent'

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <p className="footer-brand">
        <a href="/">Royal Grand Market</a>
      </p>
      <nav aria-label="Site">
        {FOOTER_LINKS.map((row, index) => (
          <span key={row.href}>
            {index > 0 ? ' · ' : null}
            <a href={row.href}>{row.label}</a>
          </span>
        ))}
      </nav>
      <p className="footer-meta">Privacy &amp; policies → Profile → Account settings</p>
    </footer>
  )
}
