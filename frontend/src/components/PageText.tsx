export const DRAFT_MARKER = "[DRAFT - REVIEW WITH LAWYER]";

/** Turns plain text into paragraphs, headings and lists. Never renders HTML. */
export function PageText({ content }: { content: string }) {
  const blocks = content
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean);

  return blocks.map((block, index) => {
    const lines = block
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);

    if (lines.length === 1 && lines[0] === DRAFT_MARKER) {
      return (
        <p
          key={index}
          className="inline-block border border-champagne bg-champagne/25 px-3 py-1.5 text-xs font-medium text-midnight"
        >
          {lines[0]}
        </p>
      );
    }

    if (lines.length === 1 && lines[0].startsWith("## ")) {
      return (
        <h2 key={index} className="pt-5 font-display text-2xl leading-tight text-midnight">
          {lines[0].slice(3)}
        </h2>
      );
    }

    if (lines.every((line) => /^\d+\. /.test(line))) {
      return (
        <ol key={index} className="list-decimal space-y-2 pl-5">
          {lines.map((line, lineIndex) => (
            <li key={lineIndex}>{line.replace(/^\d+\. /, "")}</li>
          ))}
        </ol>
      );
    }

    if (lines.length > 0 && lines.every((line) => line.startsWith("- "))) {
      return (
        <ul key={index} className="list-disc space-y-2 pl-5">
          {lines.map((line, lineIndex) => (
            <li key={lineIndex}>{line.slice(2)}</li>
          ))}
        </ul>
      );
    }

    return (
      <p key={index}>
        {lines.map((line, lineIndex) => (
          <span key={lineIndex}>
            {lineIndex > 0 && <br />}
            {line}
          </span>
        ))}
      </p>
    );
  });
}
