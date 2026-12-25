import { MotionConfig } from "motion/react";
import { Component, type ReactNode, StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./styles/app.css";

class ErrorBoundary extends Component<{ children: ReactNode }, { broken: boolean }> {
  state = { broken: false };
  static getDerivedStateFromError() { return { broken: true }; }
  componentDidCatch(error: unknown) { console.error("HUSS admin:", error); }
  render() {
    if (!this.state.broken) return this.props.children;
    return (
      <main className="container page">
        <div className="state" role="alert">
          <h1>The admin stopped working</h1>
          <p>Nothing in HUSS was changed. Reload the page to go on.</p>
          <button type="button" className="btn btn--primary" onClick={() => location.reload()}>Reload the page</button>
        </div>
      </main>
    );
  }
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ErrorBoundary>
      <MotionConfig reducedMotion="user"><App /></MotionConfig>
    </ErrorBoundary>
  </StrictMode>,
);
