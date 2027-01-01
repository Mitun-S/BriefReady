import { useMemo, useState } from "react";
import { linesOf, readChat } from "./lib/chat.ts";

/** Normal text passes through. For a WhatsApp chat, only the lines of the chosen client are used. */
export function useClientLines(text: string) {
  const chat = useMemo(() => readChat(text), [text]);
  const [picked, setPicked] = useState("");
  const who = !chat ? "" : chat.speakers.length === 1 ? chat.speakers[0] : chat.speakers.includes(picked) ? picked : "";
  return { chat, who, setPicked, ready: !chat || !!who, clean: chat ? (who ? linesOf(chat, who) : "") : text, leftOut: chat && who ? chat.lines.filter((l) => l.who !== who).length : 0 };
}

export function WhoIsClient({ lines }: { lines: ReturnType<typeof useClientLines> }) {
  const { chat, who, setPicked, leftOut } = lines;
  if (!chat) return null;
  return (
    <fieldset className="who">
      <legend>This is a WhatsApp chat. Who is the client?</legend>
      <div className="row">{chat.speakers.map((s) => <label key={s} className="check"><input type="radio" name="who" checked={who === s} onChange={() => setPicked(s)} />{s}</label>)}</div>
      <p className="mute">{who ? `Only these lines will be used. Names, times and ${leftOut} other ${leftOut === 1 ? "line" : "lines"} stay in your browser. A bare “ok” to your own question is not counted.` : "Your own lines must not count as the client's words."}</p>
    </fieldset>
  );
}
