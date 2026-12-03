import { t, useBuyerLocale } from '../buyerLocale'
import { Icon, type IconName } from './ui'

export type Tab = 'home' | 'affiliate' | 'shorts' | 'long' | 'shop' | 'profile'

const items: { id: Tab; labelKey: string; icon: IconName }[] = [
  { id: 'home', labelKey: 'nav.home', icon: 'home' },
  { id: 'affiliate', labelKey: 'nav.affiliate', icon: 'layers' },
  { id: 'shorts', labelKey: 'nav.shorts', icon: 'short' },
  { id: 'long', labelKey: 'nav.long', icon: 'long' },
  { id: 'shop', labelKey: 'nav.shop', icon: 'bag' },
  { id: 'profile', labelKey: 'nav.profile', icon: 'user' },
]

export function TabBar({
  tab,
  dark,
  onChange,
}: {
  tab: Tab
  dark: boolean
  onChange: (tab: Tab) => void
}) {
  useBuyerLocale()
  return (
    <nav className={`tabbar ${dark ? 'tabbar-dark' : ''}`} aria-label="Main">
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          className={tab === item.id ? 'active' : ''}
          aria-current={tab === item.id ? 'page' : undefined}
          onClick={() => onChange(item.id)}
        >
          <Icon name={item.icon} />
          <span>{t(item.labelKey)}</span>
        </button>
      ))}
    </nav>
  )
}
