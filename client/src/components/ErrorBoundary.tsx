import React from "react";
export default class ErrorBoundary extends React.Component<React.PropsWithChildren, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  render() { return this.state.error ? <main className="min-h-screen bg-[#07100d] p-8 text-[#f4ecd8]"><h1 className="text-2xl font-semibold">Workspace error</h1><p className="mt-4 text-[#a9b8ae]">{this.state.error.message}</p></main> : this.props.children; }
}
