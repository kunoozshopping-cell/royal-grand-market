import { COPYRIGHT_BLOCK_MESSAGE } from '../copyrightScan'
import { Overlay, Sheet } from './ui'

export function CopyrightWarning({ onClose }: { onClose: () => void }) {
  return (
    <Overlay>
      <Sheet title="Copyright warning" onClose={onClose}>
        <p className="lede auth-lock">{COPYRIGHT_BLOCK_MESSAGE}</p>
        <p className="lede tight">Remove trademarked brand names from the title, description, tags, and file name, then list original work only.</p>
        <button type="button" className="btn-primary btn-block" onClick={onClose}>
          I understand
        </button>
      </Sheet>
    </Overlay>
  )
}
