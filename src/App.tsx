import { useEffect, useRef, useState } from "react";
import { Ask } from "./Ask.tsx";
import { Workspace } from "./Workspace.tsx";
import { sendReview, toProject } from "./lib/api.ts";
import type { Kind, Project, Review } from "./lib/types.ts";
import poster from "./example-poster.json";
import tamil from "./example-tamil.json";
import saved from "./example.json";

const EXAMPLES = { bakery: saved, tamil, poster } as unknown as Record<"bakery" | "tamil" | "poster", Review>;

const DRAFT = "briefready-draft";
export type Run = Pick<Review, "mode" | "ai_error" | "second_check" | "dropped" | "instructions_found" | "model" | "ms"> & { saved?: boolean };
export type Health = { ai_ready: boolean } | null;

const readDraft = (): { project: Project; run: Run } | null => {
  try {
    const d = JSON.parse(localStorage.getItem(DRAFT) ?? "null");
    return d?.project?.claims && d?.run ? d : null;
  } catch {
    return null;
  }
};

export const PROBLEMS: Record<string, string> = {
  too_short: "This is very short. Please paste the client's full message.",
  too_many: "That was more than five checks in a minute. Please wait a minute and try again.",
  too_long: "This is longer than 4,000 characters. Please paste the part about the project.",
  offline: "You are offline. Your text is still here. Try again when you are connected.",
  server: "The server did not answer. Your text is still here. Please try again.",
};
const problemText = (code: string) => PROBLEMS[code] ?? PROBLEMS.server;

export function App() {
  const [draft] = useState(readDraft);
  const [project, setProject] = useState<Project | null>(draft?.project ?? null);
  const [run, setRun] = useState<Run | null>(draft?.run ?? null);
  const [keep, setKeep] = useState(!!draft);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<{ text: string; unsupported?: boolean } | null>(null);
  const [health, setHealth] = useState<Health>(null);
  const top = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch("/api/health").then((r) => r.json()).then(setHealth).catch(() => setHealth(null));
  }, []);
  useEffect(() => {
    try {
      if (keep && project && run) localStorage.setItem(DRAFT, JSON.stringify({ project, run }));
      else localStorage.removeItem(DRAFT);
    } catch {
      /* The browser does not allow saving. The page works without it. */
    }
  }, [keep, project, run]);

  // Real work that is not kept as a draft would be lost on a refresh, so the browser asks first.
  const unsaved = !!project && !!run && !run.saved && !keep;
  useEffect(() => {
    if (!unsaved) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsaved]);

  const open = (r: Review, isSaved = false) => {
    setProject(toProject(r));
    setRun({ mode: r.mode, ai_error: r.ai_error, second_check: r.second_check, dropped: r.dropped, instructions_found: r.instructions_found, model: r.model, ms: r.ms, saved: isSaved });
    setProblem(null);
    requestAnimationFrame(() => { window.scrollTo(0, 0); top.current?.focus(); });
  };

  const start = async (message: string, mode: "ai" | "basic", kind?: Kind) => {
    setBusy(true);
    setProblem(null);
    const r = await sendReview({ entries: [message], mode, consent: mode === "ai", kind });
    setBusy(false);
    if (r.outcome === "reviewed") open(r);
    else if (r.outcome === "unsupported") setProblem({ text: "This does not look like a request for a piece of work, so BriefReady stopped before writing a brief.", unsupported: true });
    else setProblem({ text: problemText(r.outcome === "error" ? r.code : r.outcome) });
  };

  const leave = () => {
    if (!window.confirm("Start a new request? This brief will be removed from the page.")) return;
    setProject(null);
    setRun(null);
    setKeep(false);
    setText("");
  };

  return (
    <div ref={top} tabIndex={-1} className="app">
      {project && run ? (
        <Workspace project={project} setProject={setProject} run={run} setRun={setRun} keep={keep} setKeep={setKeep} onNew={leave} health={health} problemText={problemText} />
      ) : (
        <Ask text={text} setText={setText} busy={busy} problem={problem} health={health} onStart={start} onExample={(name) => open(EXAMPLES[name], true)} />
      )}
      <footer className="foot">
        <p>BriefReady never contacts a client and never sets a price. Check everything before you send it.</p>
        <p>Made by Team CodersnextDoor for BuildWithBold India 2026. <a href="https://github.com/Mitun-S/BriefReady">Code and test notes</a></p>
      </footer>
    </div>
  );
}
