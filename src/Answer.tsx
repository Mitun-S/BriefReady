import { useState } from "react";
import { copy } from "./lib/copy.ts";
import { type Asked, replyText } from "./lib/link.ts";

/** The page a client sees. It calls no server and saves nothing: the client sends the reply themselves. */
export function Answer({ asked }: { asked: Asked | null }) {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [wrong, setWrong] = useState("");
  const [said, setSaid] = useState("");
  if (!asked) {
    return (
      <main className="answer"><p className="brand">BriefReady</p><h1>This link is not complete</h1>
        <p>Part of it is missing or changed. Please ask the person who sent it for a new link, or answer them in a normal message.</p></main>
    );
  }
  const text = replyText(asked, answers, open, wrong);
  const done = asked.questions.filter((q) => open[q.field] || answers[q.field]?.trim()).length;
  const total = asked.questions.length;
  const send = async () => setSaid((await copy(text)) ? "Copied. Now paste it into your chat or email and send it." : "Copying is blocked in this browser. Please select the text above by hand.");

  return (
    <main className="answer">
      <p className="brand">BriefReady</p>
      <h1>{total === 1 ? "One short question" : `${total} short questions`} about your project</h1>
      <p className="mute">Project: <b>{asked.title}</b></p>
      <p>Short answers are fine. This page sends and saves nothing. At the end you copy your reply and send it yourself.</p>
      <ol className="questions">
        {asked.questions.map((q) => (
          <li key={q.field}>
            <label htmlFor={`a-${q.field}`}>{q.text}</label>
            <textarea id={`a-${q.field}`} rows={2} maxLength={600} disabled={!!open[q.field]} value={open[q.field] ? "" : answers[q.field] ?? ""} onChange={(e) => { setSaid(""); setAnswers({ ...answers, [q.field]: e.target.value }); }} />
            <label className="check"><input type="checkbox" checked={!!open[q.field]} onChange={(e) => { setSaid(""); setOpen({ ...open, [q.field]: e.target.checked }); }} />Not decided yet</label>
          </li>
        ))}
      </ol>
      {asked.facts.length > 0 && (
        <section aria-labelledby="noted" className="noted">
          <h2 id="noted">What we understood so far</h2>
          <dl>{asked.facts.map((f) => <div key={f.label}><dt>{f.label}</dt><dd>{f.text}</dd></div>)}</dl>
          <label htmlFor="wrong">Is anything wrong here? Please correct it.</label>
          <textarea id="wrong" rows={2} maxLength={600} value={wrong} onChange={(e) => { setSaid(""); setWrong(e.target.value); }} />
        </section>
      )}
      <section className="paper" aria-label="Your reply">
        <div className="row spread"><h2>Your reply</h2><p className="mute">{done} of {total} answered</p></div>
        {text ? <p className="sheet">{text}</p> : <p className="mute">It appears here as you type.</p>}
        <p className="row"><button type="button" className="main" disabled={!text} onClick={send}>Copy my reply</button>
          {"share" in navigator && <button type="button" disabled={!text} onClick={() => navigator.share({ text }).catch(() => {})}>Share my reply</button>}</p>
        <p role="status" className="mute">{said}</p>
      </section>
      <p className="mute">Never type passwords, card numbers or bank details here. The questions were written by the person who sent you this link.</p>
    </main>
  );
}
