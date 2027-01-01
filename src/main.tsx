import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { Answer } from "./Answer.tsx";
import { App } from "./App.tsx";
import { readLink, START } from "./lib/link.ts";
import "./style.css";

function Root() {
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const change = () => setHash(location.hash);
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, []);
  return hash.startsWith(START) ? <Answer key={hash} asked={readLink(hash)} /> : <App />;
}

createRoot(document.getElementById("root")!).render(<StrictMode><Root /></StrictMode>);
