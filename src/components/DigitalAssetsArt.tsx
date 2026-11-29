function CatMini({ tone }: { tone: string }) {
  switch (tone) {
    case 'plan':
      return (
        <div className="rgm-mini rgm-mini-plan">
          <b>PLAN</b>
          <i />
          <i />
          <em />
        </div>
      )
    case 'temp':
      return (
        <div className="rgm-mini rgm-mini-temp">
          <span className="rgm-mini-phone">
            <i />
            <strong>New</strong>
          </span>
        </div>
      )
    case 'tee':
      return (
        <div className="rgm-mini rgm-mini-tee">
          <span className="rgm-mini-tee-body">
            <b>GV</b>
          </span>
        </div>
      )
    case 'mug':
      return (
        <div className="rgm-mini rgm-mini-mug">
          <span className="rgm-mini-mug-handle" />
          <span className="rgm-mini-mug-face">
            <b>DB</b>
          </span>
        </div>
      )
    case 'art':
      return (
        <div className="rgm-mini rgm-mini-art">
          <span className="rgm-mini-car" />
        </div>
      )
    case 'ui':
      return (
        <div className="rgm-mini rgm-mini-ui">
          <i />
          <i />
          <i />
        </div>
      )
    default:
      return null
  }
}

const CATEGORIES = [
  { label: 'Planners', tone: 'plan' },
  { label: 'Templates', tone: 'temp' },
  { label: 'T-Shirts', tone: 'tee' },
  { label: 'Mugs', tone: 'mug' },
  { label: 'Wall Art', tone: 'art' },
  { label: 'UI Kits', tone: 'ui' },
] as const

/**
 * Premium marketplace showcase — photoreal product hero + mini product category tiles.
 */
export function DigitalAssetsArt({
  compact = false,
  className = '',
}: {
  compact?: boolean
  className?: string
}) {
  return (
    <div
      className={`rgm-premium${compact ? ' is-compact' : ''} ${className}`.trim()}
      aria-hidden="true"
    >
      <div className="rgm-premium-hero">
        <img
          className="rgm-premium-photo"
          src="/hero/rgm-showcase-premium.jpg"
          alt=""
          width={1600}
          height={900}
          loading="eager"
          decoding="async"
        />
        <div className="rgm-premium-fade" />
        <div className="rgm-premium-chip">
          <strong>R</strong>
          <span>Premium digital files</span>
        </div>
        <div className="rgm-premium-pill">Instant download</div>
      </div>

      <div className="rgm-premium-cats">
        {CATEGORIES.map((cat) => (
          <div key={cat.label} className={`rgm-premium-cat rgm-premium-cat--${cat.tone}`}>
            <CatMini tone={cat.tone} />
            <span>{cat.label}</span>
          </div>
        ))}
      </div>

      <div className="rgm-premium-trust">
        <span className="rgm-trust--pink">Free downloads</span>
        <span className="rgm-trust--lilac">Secure checkout</span>
        <span className="rgm-trust--peach">Worldwide</span>
        <span className="rgm-trust--mint">Commercial use</span>
      </div>
    </div>
  )
}
