import { useEffect, useRef, useState } from "react";
import type { Health } from "./App.tsx";
import { useClientLines, WhoIsClient } from "./ClientLines.tsx";
import { SAMPLES } from "./samples.ts";
import { countHidden, mask } from "./lib/mask.ts";
import type { Kind } from "./lib/types.ts";

export const MAX = 4000;
/** Nothing is cut in silence. A lost last line could be the budget. */
export const TooLong = ({ text }: { text: string }) => text.length > MAX
  ? <p className="alert" role="alert">This is {(text.length - MAX).toLocaleString("en-IN")} characters too long. Nothing was cut. Please keep only the part about the project, and paste the rest later as a reply.</p> : null;

export function Consent({ ok, setOk }: { ok: boolean; setOk: (v: boolean) => void }) {
  return (
    <label className="consent">
      <input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} />
      <span>
        I have removed names and secrets, and I agree to send this text to <b>Google Gemini</b>. On the free plan Google may use it to improve its products, and people may read it (<a href="https://ai.google.dev/gemini-api/terms" target="_blank" rel="noreferrer">Google's terms</a>). I am 18 or older and not in the EEA, the UK or Switzerland.
      </span>
    </label>
  );
}

export function Waiting() {
  const [s, setS] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setS((x) => x + 1), 1000);
    return () => clearInterval(t);
  }, []);
  return <p className="waiting" role="status">{s < 4 ? "Reading the message…" : s < 12 ? "Checking each quote…" : "Still working. The free AI can be slow…"}</p>;
}

interface Props {
  text: string;
  setText: (t: string) => void;
  busy: boolean;
  problem: { text: string; unsupported?: boolean } | null;
  health: Health;
  onStart: (text: string, mode: "ai" | "basic", kind?: Kind) => void;
  onExample: (name: "bakery" | "tamil" | "poster") => void;
}

export function Ask({ text, setText, busy, problem, health, onStart, onExample }: Props) {
  const [preview, setPreview] = useState(false);
  const [ok, setOk] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const lines = useClientLines(text);
  const safe = mask(lines.clean);
  const hidden = countHidden(lines.clean);
  const noAI = health !== null && !health.ai_ready;
  const show = (v: boolean) => { setPreview(v); if (v) requestAnimationFrame(() => heading.current?.focus()); };

  return (
    <>
      <header className="hero">
        <div>
        <p className="brand">BriefReady</p>
        <h1>Which parts of a client request are safe to put in a quote?</h1>
        <p className="lead">Paste the message. See what the client really confirmed, what is unclear and what nobody has decided. Then send up to five questions. For websites, apps, designs, videos and other freelance work.</p>
        <p className="row examples"><button type="button" className="ghost" onClick={() => onExample("bakery")}>See a finished example</button>
          <button type="button" className="link" onClick={() => onExample("tamil")}>Finished, in Tamil and English</button>
          <button type="button" className="link" onClick={() => onExample("poster")}>Finished, for a poster</button></p>
        </div>
        <figure className="idea" aria-label="An example of the idea">
          <p className="mute">The client wrote</p>
          <q>Our last site cost 20,000.</q>
          <p className="mute">A quick guess</p>
          <p><s>Budget: 20,000</s></p>
          <p className="mute">BriefReady</p>
          <p><b>Budget: to be confirmed</b> <span className="tag unclear">Unclear</span></p>
          <figcaption>The words are real, but that was the price of the old site. So you get a question to ask, not a false fact.</figcaption>
        </figure>
      </header>
      <main className="paste">
        {problem && (
          <div className="alert" role="alert">
            <p>{problem.text}</p>
            {problem.unsupported && <p className="row">Is it a project after all? Do a basic check as:
              <button type="button" onClick={() => onStart(safe, "basic", "website")}>Website</button>
              <button type="button" onClick={() => onStart(safe, "basic", "design")}>Logo or poster</button>
              <button type="button" onClick={() => onStart(safe, "basic", "project")}>App, video or other</button></p>}
          </div>
        )}
        {!preview ? (
          <form onSubmit={(e) => { e.preventDefault(); show(true); }}>
            <label htmlFor="message"><h2>The client's message</h2></label>
            <textarea id="message" rows={9} value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste the WhatsApp message or email here. English, or mixed with Tamil or Hindi." aria-describedby="count" />
            <div className="row spread">
              <p className="samples"><span>Try a made-up one:</span>{SAMPLES.map((s) => <button type="button" key={s.name} className="link" onClick={() => setText(s.text)}>{s.name}</button>)}</p>
              <p id="count" className="mute">{lines.clean.length.toLocaleString("en-IN")} of 4,000</p>
            </div>
            <WhoIsClient lines={lines} />
            <TooLong text={lines.clean} />
            <button className="main" disabled={!lines.clean.trim() || lines.clean.length > MAX}>Preview what will be sent</button>
          </form>
        ) : (
          <section>
            <h2 ref={heading} tabIndex={-1}>This is exactly what will be sent</h2>
            <p className="mute">{hidden ? `${hidden} phone number${hidden > 1 ? "s or emails are" : " or email is"} hidden.` : "No phone number or email was found."} {lines.chat ? `Names, times and ${lines.leftOut} other ${lines.leftOut === 1 ? "line" : "lines"} of the chat were left out. ` : ""}Names inside the text are not hidden. Please remove them yourself.</p>
            <blockquote className="sheet">{safe}</blockquote>
            {noAI ? <p className="alert">The AI check is not set up on this server yet. You can use the basic check.</p> : <Consent ok={ok} setOk={setOk} />}
            <div className="row">
              {!noAI && <button type="button" className="main" disabled={!ok || busy} onClick={() => onStart(safe, "ai")}>Check this request</button>}
              <button type="button" className={noAI ? "main" : ""} disabled={busy} onClick={() => onStart(safe, "basic")}>Basic check without AI</button>
              <button type="button" className="link" disabled={busy} onClick={() => show(false)}>Edit message</button>
            </div>
            {busy && <Waiting />}
            <p className="mute">The basic check is a word search on our server. Nothing goes to Google, and nothing gets confirmed. We store no messages.</p>
          </section>
        )}
      </main>
      <section className="how" aria-label="How it works">
        <div><span className="tag confirmed">Confirmed</span><p>The client's exact words settle this point, for this project.</p></div>
        <div><span className="tag unclear">Unclear</span><p>The client mentions it, but the meaning, the date or the amount is open.</p></div>
        <div><span className="tag missing">Missing</span><p>Nobody said anything about it. You get a question to ask.</p></div>
      </section>
    </>
  );
}
