import { t, useBuyerLocale } from '../../buyerLocale'
import { DigitalAssetsArt } from '../DigitalAssetsArt'

type BuyMarketIntroProps = {
  listingCount: number
  officialCount: number
  freeCount: number
  previews?: { id: string; title: string; image: string }[]
}

/** Buy tab — premium international marketplace intro. */
export function BuyMarketIntro({ listingCount, officialCount, freeCount }: BuyMarketIntroProps) {
  useBuyerLocale()
  return (
    <section className="buy-splash buy-splash--premium" aria-label="RGM digital file marketplace">
      <div className="buy-splash-main">
        <div className="buy-splash-copy">
          <p className="buy-splash-eyebrow">{t('buy.eyebrow')}</p>
          <h2 className="buy-splash-title">{t('buy.title')}</h2>
          <p className="buy-splash-lead">{t('buy.lead')}</p>
          <ul className="buy-splash-checks">
            <li>{t('buy.point1')}</li>
            <li>{t('buy.point2')}</li>
            <li>{t('buy.point3')}</li>
          </ul>
        </div>
        <div className="buy-splash-art">
          <DigitalAssetsArt compact />
        </div>
      </div>
      <dl className="buy-splash-metrics">
        <div>
          <dt>On shelf</dt>
          <dd>{listingCount}</dd>
        </div>
        <div>
          <dt>RGM Official</dt>
          <dd>{officialCount}</dd>
        </div>
        <div>
          <dt>Free files</dt>
          <dd>{freeCount}</dd>
        </div>
      </dl>
    </section>
  )
}
