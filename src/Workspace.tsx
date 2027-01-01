import { useMemo, useRef, useState } from "react";
import type { Health, Run } from "./App.tsx";
import { useClientLines, WhoIsClient } from "./ClientLines.tsx";
import { Consent, MAX, TooLong, Waiting } from "./Ask.tsx";
import { sendReview, withReply } from "./lib/api.ts";
import { briefLines, briefToText, changes, checklistToText, chosen, counts, deliverables, fieldsOf, historyToText, live, nameOf, questions, questionsToText, statusOf, stopped, TBC, TOP, verdict } from "./lib/brief.ts";
import { copy } from "./lib/copy.ts";
import { answerLink, correctionIn } from "./lib/link.ts";
import { mask } from "./lib/mask.ts";
import type { Claim, Field, Project, Status } from "./lib/types.ts";

const LABEL: Record<Status, string> = { confirmed: "Confirmed", unclear: "Unclear", missing: "Missing", added: "Added by you" };
const AI_TROUBLE: Record<string, string> = {
  busy: "Google Gemini has no free calls left right now.",
  down: "Google Gemini did not answer.",
  bad_answer: "Google Gemini gave an answer we could not read.",
  not_configured: "The AI check is not set up on this server.",
};

/** The message with every quoted part marked. Plain text only, so nothing in it can run. */
function Message({ text, claims, picked, onPick }: { text: string; claims: Claim[]; picked: string; onPick: (field: string) => void }) {
  const cuts = [...new Set([0, text.length, ...claims.flatMap((c) => [c.start, c.end])])].sort((a, b) => a - b);
  return (
    <p className="message">
      {cuts.slice(0, -1).map((a, i) => {
        const part = text.slice(a, cuts[i + 1]);
        const here = claims.filter((c) => c.start <= a && c.end >= cuts[i + 1]);
        if (!here.length) return <span key={a}>{part}</span>;
        const on = here.find((c) => c.field === picked);
        const c = on ?? here.reduce((x, y) => (y.end - y.start < x.end - x.start ? y : x));
        return <mark key={a} className={`${c.status}${on ? " on" : ""}`} onClick={() => onPick(c.field)}>{part}</mark>;
      })}
    </p>
  );
}

interface DecisionProps { project: Project; field: Field; picked: boolean; onPick: () => void; change: (p: Partial<Project>) => void }

function Decision({ project, field, picked, onPick, change }: DecisionProps) {
  const status = statusOf(project, field.id);
  const claims = live(project, field.id);
  const settled = project.claims.filter((c) => c.field === field.id && c.status === "resolved");
  const [typed, setTyped] = useState(project.added[field.id] ?? "");
  const setClaim = (id: string, status: Claim["status"] | null) =>
    change({ claims: status ? project.claims.map((c) => (c.id === id ? { ...c, status, reasons: ["lowered"] } : c)) : project.claims.filter((c) => c.id !== id) });
  const save = (value: string) => {
    const added = { ...project.added };
    if (value.trim()) added[field.id] = value.trim();
    else delete added[field.id];
    setTyped(value.trim());
    change({ added });
  };
  const line = status === "added" ? project.added[field.id] : claims.length ? [...new Set(claims.map((c) => (c.status === "unclear" ? `“${c.quote}”` : c.scope === "exclude" ? `no ${nameOf(c)}` : nameOf(c))))].join(", ") : "Nothing said";

  return (
    <li className={`decision${picked ? " picked" : ""}`} id={`d-${field.id}`}>
      <button type="button" className="head" aria-expanded={picked} onClick={onPick}>
        <span className={`tag ${status}`}>{LABEL[status]}</span>
        <span className="what"><b>{field.label}</b><span>{line}</span></span>
      </button>
      {picked && (
        <div className="detail">
          {claims.map((c) => (
            <div key={c.id} className="claim">
              <p><q>{c.quote}</q>{c.entry > 0 && <small> from reply {c.entry}</small>}</p>
              <p className="mute"><span className={`dot ${c.status}`} />{c.status === "confirmed" ? "The words are in the message and passed both checks." : [...c.reasons.map((r) => project.reasonTexts[r]), c.note && `AI note: ${c.note}`].filter(Boolean).join(" ")}</p>
              <p className="row">
                {c.status === "confirmed" && <button type="button" onClick={() => setClaim(c.id, "unclear")}>Lower to Unclear</button>}
                {c.status === "unclear" && <button type="button" onClick={() => save([project.added[field.id], nameOf(c)].filter(Boolean).join(", "))}>I checked, use these words</button>}
                <button type="button" className="link" onClick={() => setClaim(c.id, null)}>Not about {field.label.toLowerCase()}, remove</button>
              </p>
            </div>
          ))}
          {settled.map((c) => <p key={c.id} className="mute">Settled by another answer: <q>{c.quote}</q></p>)}
          <form className="own" onSubmit={(e) => { e.preventDefault(); save(typed); }}>
            <label htmlFor={`own-${field.id}`}>Know the answer? Type it. It will be marked as added by you.</label>
            <span className="row">
              <input id={`own-${field.id}`} value={typed} maxLength={300} onChange={(e) => setTyped(e.target.value)} />
              <button>Save</button>
              {status === "added" && <button type="button" className="link" onClick={() => save("")}>Take it out</button>}
            </span>
          </form>
        </div>
      )}
    </li>
  );
}

interface Props {
  project: Project;
  setProject: (p: Project) => void;
  run: Run;
  setRun: (r: Run) => void;
  keep: boolean;
  setKeep: (k: boolean) => void;
  onNew: () => void;
  health: Health;
  problemText: (code: string) => string;
}

export function Workspace({ project, setProject, run, setRun, keep, setKeep, onNew, health, problemText }: Props) {
  const [picked, setPicked] = useState("");
  const [onlyOpen, setOnlyOpen] = useState(false);
  const [withQuotes, setWithQuotes] = useState(false);
  const [editing, setEditing] = useState<"" | "questions">("");
  const [said, setSaid] = useState("");
  const timer = useRef(0);
  const change = (p: Partial<Project>) => setProject({ ...project, ...p });
  const tell = (t: string) => { setSaid(t); clearTimeout(timer.current); timer.current = window.setTimeout(() => setSaid(""), 3500); };

  const n = counts(project);
  const fields = fieldsOf(project).filter((f) => !onlyOpen || ["unclear", "missing"].includes(statusOf(project, f.id)));
  const groups = useMemo(() => [...new Set(fieldsOf(project).map((f) => f.group))], [project.kind]);
  const all = questions(project);
  const five = chosen(project);
  const rest = all.filter((q) => !five.includes(q) && !five.some((x) => x.field.id === q.field.id));
  const list = deliverables(project);
  const lines = briefLines(project);

  const put = async (name: string, text: string) => tell(!text ? "There are no open questions to copy." : (await copy(text)) ? `${name} copied. Paste it where you need it.` : "Copying is blocked in this browser. Please select the text by hand.");
  const pick = (field: string) => {
    setOnlyOpen(false);
    setPicked(field);
    requestAnimationFrame(() => document.getElementById(`d-${field}`)?.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }));
  };
  const share = () => navigator.share?.({ text: questionsToText(project) }).catch(() => {});

  return (
    <>
      <header className="bar">
        <p className="brand">BriefReady</p>
        <input className="title" aria-label="Project name" value={project.title} maxLength={60} onChange={(e) => change({ title: e.target.value })} />
        <div className="copies">
          <button type="button" onClick={() => put("Brief", briefToText(project, withQuotes))}>Copy brief</button>
          <button type="button" onClick={() => put("Checklist", checklistToText(project))}>Copy checklist</button>
          <button type="button" className="mint" onClick={() => put("Questions", questionsToText(project))}>Copy questions</button>
        </div>
      </header>
      <p className={`toast${said ? " show" : ""}`} role="status">{said}</p>

      <main className="work">
        {run.saved && <p className="note"><b>Saved example.</b> This request is made up, and no AI ran. We wrote the AI answers by hand, and the real checks judged them. Everything on this page works, so try it.</p>}
        {run.mode === "basic" && <p className="alert"><b>Basic check.</b> {AI_TROUBLE[run.ai_error] ?? ""} This is a word search. It can miss things, and it confirms nothing. Please read each point yourself.</p>}
        {run.mode === "ai" && !run.second_check && <p className="alert"><b>The second check did not run,</b> so nothing is confirmed. Please read each point yourself, or try again later.</p>}
        {run.instructions_found && <p className="alert">The message contains orders to an AI tool. We read them as text only, and nothing in that sentence can be confirmed.</p>}

        <Verdict project={project} run={run} onPick={pick} />

        <section className="review" aria-label="Review">
          <div className="paper">
            <h2>Client message</h2>
            {project.entries.map((t, i) => (
              <div key={i}>
                {i > 0 && <h3>Reply {i}</h3>}
                <Message text={t} claims={project.claims.filter((c) => c.entry === i && c.status !== "resolved")} picked={picked} onPick={pick} />
              </div>
            ))}
            <p className="row">
              <button type="button" className="link" onClick={onNew}>New request</button>
              <button type="button" className="link" aria-pressed={onlyOpen} onClick={() => setOnlyOpen(!onlyOpen)}>{onlyOpen ? "Show all items" : "Review open items"}</button>
            </p>
            {!run.saved && run.mode === "ai" && <p className="mute small">Read by {run.model} in {(run.ms / 1000).toFixed(1)} seconds.{run.dropped > 0 && ` ${run.dropped} suggestion${run.dropped > 1 ? "s were" : " was"} thrown away because the quote is not in the message.`}</p>}
          </div>
          <div className="decisions">
            <div className="row spread"><h2>{fieldsOf(project).length} decisions</h2>
              <p className="counts">{(["confirmed", "unclear", "missing", "added"] as Status[]).filter((s) => s !== "added" || n.added).map((s) => <span key={s} data-count={s}>{n[s]} {LABEL[s].toLowerCase()}</span>)}</p></div>
            <p className="mute">Pick a decision to see its words in the message.</p>
            {groups.map((g) => {
              const inGroup = fields.filter((f) => f.group === g);
              return inGroup.length > 0 && (
                <div key={g}><h3>{g}</h3><ul>{inGroup.map((f) => <Decision key={f.id} project={project} field={f} picked={picked === f.id} onPick={() => setPicked(picked === f.id ? "" : f.id)} change={change} />)}</ul></div>
              );
            })}
            {!fields.length && <p>Nothing is open. Every decision has an answer.</p>}
          </div>
        </section>

        <section className="outputs" aria-label="What you can copy">
          <div className="paper">
            <h2>Project brief</h2>
            <dl className="brief">
              {lines.map((l) => (
                <div key={l.field.id}>
                  <dt>{l.field.label}</dt>
                  <dd className={l.open && l.text === TBC ? "tbc" : ""}>{l.text}{l.status === "added" && <em className="tag added">added by you</em>}
                    {withQuotes && l.quotes.map((q) => <q key={q}>{q}</q>)}</dd>
                  <button type="button" className="link" aria-label={`Edit ${l.field.label}`} onClick={() => { pick(l.field.id); requestAnimationFrame(() => requestAnimationFrame(() => document.getElementById(`own-${l.field.id}`)?.focus())); }}>Edit</button>
                </div>
              ))}
            </dl>
            <label className="check"><input type="checkbox" checked={withQuotes} onChange={(e) => setWithQuotes(e.target.checked)} />Add the client's words as proof</label>
            <h2>Deliverables</h2>
            {list.length ? (
              <ul className="todo">{list.map((d) => (
                <li key={d.key}><span className="box" aria-hidden="true" /><div><b>{d.name}</b>{d.byYou && <em className="tag added">added by you</em>}
                  <label>We both agree it is done when<input value={project.doneWhen[d.key] ?? ""} maxLength={200} placeholder="To be confirmed" onChange={(e) => change({ doneWhen: { ...project.doneWhen, [d.key]: e.target.value } })} /></label></div></li>
              ))}</ul>
            ) : <p className="mute">Nothing is confirmed yet, so there is nothing to promise.</p>}
            {!!project.history?.length && (
              <section aria-labelledby="changed">
                <div className="row spread"><h2 id="changed">What the replies changed</h2><button type="button" className="link" onClick={() => put("Change record", historyToText(project))}>Copy changes</button></div>
                <ul className="changes">{project.history.map((h) => (
                  <li key={`${h.reply}-${h.field}`}><p className="mute small">Reply {h.reply}, {h.date}</p>
                    <p><b>{h.label}:</b> <s>{h.before}</s> → {h.after}</p>{h.quote && <p className="mute">Client: <q>{h.quote}</q></p>}</li>
                ))}</ul>
              </section>
            )}
          </div>
          <div className="ask">
            <div className="row spread"><h2>Questions for the client</h2>{all.length > 0 && <button type="button" className="link" aria-pressed={!!editing} onClick={() => setEditing(editing ? "" : "questions")}>{editing ? "Done" : "Edit"}</button>}</div>
            {five.length ? (
              <ol className="questions">{five.map((q) => (
                <li key={q.field.id}>
                  {editing ? (
                    <><textarea aria-label={`Question about ${q.field.label}`} rows={3} maxLength={500} value={q.text} onChange={(e) => change({ questions: { ...project.questions, [q.field.id]: e.target.value } })} />
                      <button type="button" className="link" onClick={() => change({ skipped: [...project.skipped, q.field.id] })}>Leave this one out</button></>
                  ) : q.text}
                </li>
              ))}</ol>
            ) : <p>{all.length ? "You left out every question." : "No open questions. Every decision has an answer."}</p>}
            {five.length > 0 && (
              <div className="send">
                <p className="row"><button type="button" onClick={() => put("Answer link", answerLink(project, location.href))}>Copy answer link</button>
                  {"share" in navigator && <button type="button" onClick={share}>Share the questions</button>}</p>
                <p className="mute small">Your client opens the link, types short answers, can correct what you noted, and sends you one reply. The questions and the confirmed points are inside the link, so send it only to your client.</p>
              </div>
            )}
            {rest.length > 0 && (
              <details><summary>{rest.length} more question{rest.length > 1 ? "s" : ""} for later</summary>
                <ul className="later">{rest.map((q) => <li key={q.field.id}>{q.text} {project.skipped.includes(q.field.id) && <button type="button" className="link" onClick={() => change({ skipped: project.skipped.filter((x) => x !== q.field.id) })}>Put it back</button>}</li>)}</ul></details>
            )}
            <details><summary>Why this order?</summary><p className="mute">A question gets 3 points if work cannot start without the answer, 2 if the answer changes the price or the date, and 1 if other decisions depend on it. The top {TOP} are shown. These points are our own guess.</p></details>
            <Reply project={project} setProject={setProject} run={run} setRun={setRun} health={health} problemText={problemText} tell={tell} />
          </div>
        </section>

        <section className="end row">
          <label className="check"><input type="checkbox" checked={keep} onChange={(e) => setKeep(e.target.checked)} />Keep this draft on this device</label>
          <button type="button" onClick={() => window.print()}>Print or save as PDF</button>
        </section>
      </main>
    </>
  );
}

function Verdict({ project, run, onPick }: { project: Project; run: Run; onPick: (field: string) => void }) {
  const v = verdict(project, run.mode);
  const held = stopped(project);
  return (
    <section className={`verdict${v.ready ? " ready" : ""}`} aria-label="Can you quote now?">
      <h2>{v.ready ? "Ready to quote" : "Not ready to quote yet"}</h2>
      {v.blocking.length > 0
        ? <p>{v.blocking.length === 1 ? "One answer still blocks" : `${v.blocking.length} answers still block`} the start: {v.blocking.map((f, i) => <span key={f.id}>{i > 0 && (i === v.blocking.length - 1 ? " and " : ", ")}<button type="button" className="link" onClick={() => onPick(f.id)}>{f.label.toLowerCase()}</button></span>)}.</p>
        : <p>{v.ready ? "Everything that blocks the start is settled." : "A basic check confirms nothing, so please read each point yourself."}{v.smaller > 0 && ` ${v.smaller} smaller point${v.smaller > 1 ? "s are" : " is"} open. Ask, or write them into the quote as open.`}</p>}
      {held.length > 0 && (
        <details open={run.saved}>
          <summary>{held.length === 1 ? "1 point looks like a fact, but is not" : `${held.length} points look like facts, but are not`}</summary>
          <table>
            <thead><tr><th scope="col">Decision</th><th scope="col">If every quote were trusted</th><th scope="col">BriefReady writes</th><th scope="col">Why</th></tr></thead>
            <tbody>{held.map((h) => <tr key={h.field.id}><th scope="row">{h.field.label}</th><td data-head="If every quote were trusted"><s>{h.trusted}</s></td><td data-head="BriefReady writes"><b>{h.ours}</b></td><td data-head="Why">{h.why}</td></tr>)}</tbody>
          </table>
          <p className="mute small">{run.saved ? "In this saved example, we wrote the first suggestions by hand." : "“If every quote were trusted” shows what the AI picked up before our checks. We ask it to list doubtful words too."} The checks then decide.</p>
        </details>
      )}
    </section>
  );
}

type ReplyProps = Pick<Props, "project" | "setProject" | "run" | "setRun" | "health" | "problemText"> & { tell: (t: string) => void };

function Reply({ project, setProject, run, setRun, health, problemText, tell }: ReplyProps) {
  const [text, setText] = useState("");
  const [ok, setOk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [result, setResult] = useState("");
  const noAI = health !== null && !health.ai_ready;
  const lines = useClientLines(text);
  const safe = mask(lines.clean);
  if (project.entries.length >= 6) return <p className="mute">This project has five replies. Please start a new request.</p>;

  const send = async (mode: "ai" | "basic") => {
    setBusy(true);
    setProblem("");
    const r = await sendReview({
      entries: [...project.entries, safe], mode, consent: mode === "ai", kind: project.kind, previous: project.claims,
      asked: chosen(project).map((q) => ({ field: q.field.id, question: q.text })),
    });
    setBusy(false);
    if (r.outcome !== "reviewed") return setProblem(problemText(r.outcome === "error" ? r.code : r.outcome));
    const before = counts(project);
    const next = withReply(project, r);
    const closed = fieldsOf(project).filter((f) => ["unclear", "missing"].includes(statusOf(project, f.id)) && statusOf(next.project, f.id) === "confirmed").map((f) => f.label.toLowerCase());
    const after = counts(next.project);
    const today = new Date().toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
    setProject({ ...next.project, history: [...(project.history ?? []), ...changes(project, next.project, today)] });
    setRun({ mode: r.mode, ai_error: r.ai_error, second_check: r.second_check, dropped: r.dropped, instructions_found: r.instructions_found, model: r.model, ms: r.ms });
    setResult([
      closed.length ? `This reply settled: ${closed.join(", ")}.` : "This reply settled nothing by itself.",
      `${before.unclear + before.missing} open decisions before, ${after.unclear + after.missing} now.`,
      correctionIn(safe) ? `The client sent a correction: “${correctionIn(safe)}”. Please check that point yourself.` : "",
      next.replaced.length ? `The client's answer took the place of your own note on: ${next.replaced.join(", ")}.` : "",
    ].filter(Boolean).join(" "));
    setText("");
    tell("Reply added.");
  };

  return (
    <div className="reply">
      <h2>Did the client reply?</h2>
      <label htmlFor="reply" className="mute">Paste the reply. Each new answer closes only its own decision.</label>
      <textarea id="reply" rows={4} value={text} onChange={(e) => setText(e.target.value)} />
      <WhoIsClient lines={lines} />
      <TooLong text={safe} />
      {safe.trim() && safe.length <= MAX && (
        <>
          {safe !== text && <p className="mute">Will be sent as: <q>{safe}</q></p>}
          {!noAI && <p className="mute">Your first message is sent again with it.</p>}
          {!noAI && <Consent ok={ok} setOk={setOk} />}
          <p className="row">
            {!noAI && <button type="button" className="main" disabled={!ok || busy} onClick={() => send("ai")}>Check the reply</button>}
            <button type="button" className={noAI ? "main" : ""} disabled={busy} onClick={() => send("basic")}>Basic check without AI</button>
          </p>
        </>
      )}
      {busy && <Waiting />}
      {problem && <p className="alert" role="alert">{problem}</p>}
      {result && <p className="note" role="status">{result}{run.mode === "basic" ? " A basic check never confirms." : ""}</p>}
    </div>
  );
}
