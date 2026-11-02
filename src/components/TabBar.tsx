import { Icon, type IconName } from './ui'

export type Tab = 'home' | 'shorts' | 'long' | 'shop' | 'profile'

const items: { id: Tab; label: string; icon: IconName }[] = [
  { id: 'home', label: 'Home', icon: 'home' },
  { id: 'shorts', label: 'Shorts', icon: 'short' },
  { id: 'long', label: 'Long', icon: 'long' },
  { id: 'shop', label: 'Buy', icon: 'bag' },
  { id: 'profile', label: 'Profile', icon: 'user' },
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
          <span>{item.label}</span>
        </button>
      ))}
    </nav>
  )
}
