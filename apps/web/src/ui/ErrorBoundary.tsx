import { Component, type ReactNode } from 'react';

/** กันไม่ให้ overlay ที่พังลากทั้งห้องพังตาม */
export class ErrorBoundary extends Component<{ children: ReactNode; label: string }, { error: Error | null }> {
  override state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  override componentDidCatch(error: Error) {
    console.error(`[${this.props.label}]`, error);
  }
  override render() {
    return this.state.error ? null : this.props.children;
  }
}
