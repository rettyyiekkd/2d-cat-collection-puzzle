import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App";
import { loadProgress } from "./store/progress";
import { applyTheme } from "./theme";

const saved = loadProgress();
applyTheme(saved.theme, saved.accent);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
