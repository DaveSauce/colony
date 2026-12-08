// The web UI is built in stage 4 (docs/designs/barn_spike.md, files 53–61). Until then, the runner is the front end.
import { createRoot } from "react-dom/client";

const root = document.getElementById("app");
if (root) {
  createRoot(root).render(
    <p style={{ fontFamily: "monospace" }}>
      Colony: the web UI arrives in stage 4. Until then, use <code>npm run sim</code>.
    </p>,
  );
}
