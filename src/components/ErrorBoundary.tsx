import { Component, type ReactNode } from 'react';
import { clearSavedGame } from '../logic/useGame';

/** Last-resort screen so a broken saved game never leaves a blank page mid-presentation. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <main className="screen screen--center">
        <h1>Something went wrong</h1>
        <p className="muted">{this.state.error.message}</p>
        <button
          className="btn btn--ink btn--lg"
          onClick={() => {
            clearSavedGame();
            window.location.reload();
          }}
        >
          Reset the game
        </button>
      </main>
    );
  }
}
