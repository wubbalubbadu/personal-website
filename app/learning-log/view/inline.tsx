import { Fragment, type ComponentType, type ReactNode } from "react";

/**
 * The inline markup parser, without KaTeX. Supported, nestable one level deep:
 *   **bold**    *italic*    `code`    $math$
 * `code` and `$math$` are leaves; bold/italic recurse.
 *
 * Math is drawn by the `math` component you pass in. `rich.tsx` passes the KaTeX one; the Learning Log hub and the
 * course landing use this file directly so KaTeX (about 270 kB) stays out of their first load. Nothing on those pages
 * holds a formula today (checked Nov 20); if one is ever added there, it shows as its plain TeX until you switch that
 * page to `rich.tsx`.
 */

const TOKEN = /(\*\*[^*]+?\*\*|\*[^*\n]+?\*|`[^`]+?`|\$[^$\n]+?\$)/g;

type MathComponent = ComponentType<{ tex: string }>;

function PlainMath({ tex }: { tex: string }) {
  return <span className="ll-math-inline">{tex}</span>;
}

export function InlineText({ children, math: MathView = PlainMath }: { children: string; math?: MathComponent }): ReactNode {
  const parts = children.split(TOKEN);
  return (
    <>
      {parts.map((part, i) => {
        if (!part) return null;
        if (part.startsWith("**") && part.endsWith("**")) {
          return (
            <strong key={i}>
              <InlineText math={MathView}>{part.slice(2, -2)}</InlineText>
            </strong>
          );
        }
        if (part.startsWith("`") && part.endsWith("`")) {
          return <code key={i}>{part.slice(1, -1)}</code>;
        }
        if (part.startsWith("$") && part.endsWith("$")) {
          return <MathView key={i} tex={part.slice(1, -1)} />;
        }
        if (part.startsWith("*") && part.endsWith("*")) {
          return (
            <em key={i}>
              <InlineText math={MathView}>{part.slice(1, -1)}</InlineText>
            </em>
          );
        }
        return <Fragment key={i}>{part}</Fragment>;
      })}
    </>
  );
}
