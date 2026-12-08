import type { ReactNode } from "react";

const headings = /^(?:My recommendation|Policy review.*|Policy findings.*|Coverage concerns.*|Coverage and pricing actions|Suggested (?:actions|changes).*|Before a final recommendation|Quote review|Uploaded quote findings|Markets (?:I suggest approaching|to consider)|Next steps.*|What I will review|Suggested next steps|Markets to consider|Coverage tradeoffs.*|Coverage findings.*)$/i;
function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|https:\/\/[^\s]+)/g).filter(Boolean).map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) return <strong key={i}>{part.slice(2, -2)}</strong>;
    if (part.startsWith("https://")) return <a href={part} key={i} target="_blank" rel="noreferrer">{part.replace(/^https:\/\//, "")}</a>;
    return part;
  });
}
export function AdvisorAnswer({ content }: { content: string }) {
  const blocks: ReactNode[] = [];
  let items: string[] = [];
  const flush = () => { if (items.length) { blocks.push(<ul key={blocks.length}>{items.map((item, i) => <li key={i}>{inline(item)}</li>)}</ul>); items = []; } };
  for (const line of content.split("\n")) {
    const trimmed = line.trim();
    if (/^(?:[•*-]|\d+[.)])\s+/.test(trimmed)) { items.push(trimmed.replace(/^(?:[•*-]|\d+[.)])\s+/, "")); continue; }
    flush();
    if (!trimmed) continue;
    const title = trimmed.replace(/^#{1,4}\s+/, "").replace(/^\*\*|\*\*$/g, "").replace(/:$/, "");
    if (headings.test(title) || /^#{1,4}\s+/.test(trimmed) || /^\*\*[^*]+\*\*:?$/.test(trimmed)) blocks.push(<h4 key={blocks.length}>{inline(title)}</h4>);
    else blocks.push(<p key={blocks.length}>{inline(trimmed)}</p>);
  }
  flush();
  return <div className="advisor-answer">{blocks}</div>;
}
