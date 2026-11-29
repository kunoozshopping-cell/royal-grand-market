import { Component, type ReactNode } from 'react'

type Props = { children: ReactNode; label?: string }
type State = { failed: boolean }

export class ErrorBoundary extends Component<Props, State> {
  state: State = { failed: false }

  static getDerivedStateFromError(): State {
    return { failed: true }
  }

  componentDidCatch(error: unknown) {
    console.error(error)
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="notice rgm-error-panel" role="alert">
        <p>{this.props.label ? `${this.props.label} hit a problem.` : 'This part hit a problem.'} The rest of RGM stays open.</p>
        <button
          type="button"
          className="btn-line"
          onClick={() => {
            this.setState({ failed: false })
            try {
              window.location.reload()
            } catch {
              /* stay on try-again without reload */
            }
          }}
        >
          Reload RGM
        </button>
      </div>
    )
  }
}
