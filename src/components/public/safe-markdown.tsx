import type * as React from "react";

/**
 * Pure-React Markdown block renderer for admin-authored CMS copy (FAQs and
 * travel guides). Never uses dangerouslySetInnerHTML, so HTML injection is
 * structurally impossible.
 */
export function SafeMarkdown({ content }: { content: string }) {
  const blocks = content
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean);

  return (
    <div className="space-y-4 text-base leading-7 text-foreground/90">
      {blocks.map((block, index) => {
        if (block.startsWith("### ")) {
          return (
            <h3 key={index} className="pt-2 text-lg font-semibold tracking-tight text-foreground">
              {block.slice(4).trim()}
            </h3>
          );
        }

        if (block.startsWith("## ")) {
          return (
            <h2 key={index} className="pt-3 text-xl font-semibold tracking-tight text-foreground">
              {block.slice(3).trim()}
            </h2>
          );
        }

        const lines = block.split("\n");
        const isList = lines.every((line) => line.trim().startsWith("- "));
        if (isList) {
          return (
            <ul key={index} className="list-disc space-y-1.5 pl-6">
              {lines.map((line, i) => (
                <li key={i}>{line.trim().slice(2)}</li>
              ))}
            </ul>
          );
        }

        return <p key={index}>{block}</p>;
      })}
    </div>
  );
}
