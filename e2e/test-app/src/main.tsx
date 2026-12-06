import React from "react";
import ReactDOM from "react-dom/client";

// Placeholder app: the end-to-end test app is rebuilt on TanStack Table v9
// once the rewrite has a hook to exercise.
function App() {
  return <h1 data-testid="app-title">E2E test app</h1>;
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
