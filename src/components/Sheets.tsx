import { useState } from 'react'
import type { Uploaded } from '../data'
import { Sheet } from './ui'

const niches = ['Wedding', 'Brand', 'Social', 'Print', 'Resume']

export function SellerSheet({
  existing,
  onClose,
  onCreate,
}: {
  existing: { name: string; niche: string; about: string } | null
  onClose: () => void
  onCreate: (studio: string, niche: string, about: string) => void
}) {
  const [name, setName] = useState('')
  const [about, setAbout] = useState('')
  const [niche, setNiche] = useState('Brand')

  if (existing) {
    return (
      <Sheet title="Seller studio" onClose={onClose}>
        <p className="lede">
          {existing.name} is live in {existing.niche}. Buyers meet your files in Buy templates.
        </p>
        {existing.about && <p className="lede">{existing.about}</p>}
        <button type="button" className="btn-primary btn-block" onClick={onClose}>
          Done
        </button>
      </Sheet>
    )
  }

  return (
    <Sheet title="Create seller account" onClose={onClose}>
      <p className="lede">A studio name, a niche, and you can sell files on RGM.</p>
      <form
        onSubmit={(event) => {
          event.preventDefault()
          if (!name.trim()) return
          onCreate(name.trim(), niche, about.trim())
        }}
      >
        <label className="field">
          <span>Studio name</span>
          <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Atelier Reza" />
        </label>
        <label className="field">
          <span>About the studio</span>
          <input
            value={about}
            onChange={(event) => setAbout(event.target.value)}
            placeholder="Print and short films"
          />
        </label>
        <div className="field">
          <span>Niche</span>
          <div className="choice-row">
            {niches.map((item) => (
              <button
                key={item}
                type="button"
                className={`choice ${niche === item ? 'on' : ''}`}
                onClick={() => setNiche(item)}
              >
                {item}
              </button>
            ))}
          </div>
        </div>
        <button type="submit" className="btn-primary btn-block" disabled={!name.trim()}>
          Create seller account
        </button>
      </form>
    </Sheet>
  )
}

export function UploadSheet({
  onClose,
  onPublish,
}: {
  onClose: () => void
  onPublish: (video: Uploaded) => void
}) {
  const [title, setTitle] = useState('')
  const [kind, setKind] = useState<Uploaded['kind']>('Short')

  return (
    <Sheet title="Upload a video" onClose={onClose}>
      <p className="lede">Short or long. Give it a title and it joins your profile.</p>
      <form
        onSubmit={(event) => {
          event.preventDefault()
          if (!title.trim()) return
          onPublish({ id: `up-${Date.now()}`, title: title.trim(), kind })
        }}
      >
        <label className="field">
          <span>Title</span>
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Evening cards, in the hand"
          />
        </label>
        <div className="field">
          <span>Length</span>
          <div className="seg">
            {(['Short', 'Long'] as const).map((item) => (
              <button
                key={item}
                type="button"
                className={kind === item ? 'on' : ''}
                onClick={() => setKind(item)}
              >
                {item}
              </button>
            ))}
          </div>
        </div>
        <button type="submit" className="btn-primary btn-block" disabled={!title.trim()}>
          Publish
        </button>
      </form>
    </Sheet>
  )
}

export function PromoteSheet({
  videos,
  onClose,
  onLaunch,
}: {
  videos: Uploaded[]
  onClose: () => void
  onLaunch: (title: string, budget: number) => void
}) {
  const options = videos.length
    ? videos.map((video) => video.title)
    : ['How a menu becomes a brand', 'Story frames, filmed', 'Royal Wedding Suite']
  const [pick, setPick] = useState(options[0])
  const [budget, setBudget] = useState(15)
  const [goal, setGoal] = useState('Template sales')

  return (
    <Sheet title="Brand promotion" onClose={onClose}>
      <p className="lede">Choose a film and a daily amount. Buyers in your niche see it first.</p>
      <div className="field">
        <span>Promote</span>
        <div className="choice-row">
          {options.map((item) => (
            <button
              key={item}
              type="button"
              className={`choice ${pick === item ? 'on' : ''}`}
              onClick={() => setPick(item)}
            >
              {item}
            </button>
          ))}
        </div>
      </div>
      <div className="field">
        <span>Daily amount</span>
        <div className="budgets">
          {[8, 15, 30].map((amount) => (
            <button
              key={amount}
              type="button"
              className={`budget ${budget === amount ? 'on' : ''}`}
              onClick={() => setBudget(amount)}
            >
              ${amount}
              <small>a day</small>
            </button>
          ))}
        </div>
      </div>
      <div className="field">
        <span>Goal</span>
        <div className="seg">
          {['Views', 'Template sales'].map((item) => (
            <button
              key={item}
              type="button"
              className={goal === item ? 'on' : ''}
              onClick={() => setGoal(item)}
            >
              {item}
            </button>
          ))}
        </div>
      </div>
      <button type="button" className="btn-primary btn-block" onClick={() => onLaunch(pick, budget)}>
        Launch promotion
      </button>
    </Sheet>
  )
}
