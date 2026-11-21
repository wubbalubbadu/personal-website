import type { ReactNode } from "react";
import { InlineText } from "./inline";
import { Math } from "./math";

/**
 * Inline markup with real KaTeX math, for the reader, slides and blocks. The parser lives in `inline.tsx`; pages
 * that never show a formula (the hub, the course landing) import from there to skip KaTeX.
 *   **bold**    *italic*    `code`    $math$
 */
export function RichText({ children }: { children: string }): ReactNode {
  return <InlineText math={Math}>{children}</InlineText>;
}

/** Prose with blank-line-separated paragraphs. */
export function Prose({ text }: { text: string }): ReactNode {
  return (
    <>
      {text.split(/\n{1,}/).map((para, i) => (
        <p key={i}>
          <RichText>{para}</RichText>
        </p>
      ))}
    </>
  );
}
