import { renderInline } from "@/components/public/inline-text";
import { cn } from "@/lib/utils";

const INLINE = {
  strongClassName: "font-semibold text-foreground",
  linkClassName: "font-medium text-[#3d8fce] hover:underline",
};

/**
 * Pure-React Markdown block renderer for admin-authored CMS copy (FAQs, travel guides and
 * site content). Supports `##`/`###` headings, `- ` lists, paragraphs, `**bold**` and
 * `[links](/path)`. Never uses dangerouslySetInnerHTML, so HTML injection is structurally
 * impossible.
 */
export function SafeMarkdown({ content, className }: { content: string; className?: string }) {
  const blocks = content
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean);

  return (
    <div className={cn("space-y-4 text-base leading-7 text-foreground/90", className)}>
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
                <li key={i}>{renderInline(line.trim().slice(2), INLINE)}</li>
              ))}
            </ul>
          );
        }

        return <p key={index}>{renderInline(block, INLINE)}</p>;
      })}
    </div>
  );
}

/**
 * Splits a policy document on `## ` headings into numbered sections, matching the legal
 * page layout.
 */
export function LegalDocument({ content }: { content: string }) {
  const sections: { heading: string | null; body: string }[] = [];
  for (const chunk of content.split(/^## /m)) {
    if (!chunk.trim()) continue;
    const startsWithHeading = sections.length > 0 || content.trimStart().startsWith("## ");
    if (startsWithHeading) {
      const [heading, ...rest] = chunk.split("\n");
      sections.push({ heading: heading.trim(), body: rest.join("\n").trim() });
    } else {
      sections.push({ heading: null, body: chunk.trim() });
    }
  }

  return (
    <div className="mt-8 divide-y divide-border text-sm leading-7 text-foreground/90">
      {sections.map((s, i) => (
        <section key={i} className="py-6 first:pt-0">
          {s.heading ? (
            <h2 className="font-display text-2xl font-normal text-[#1f2b4d]">{s.heading}</h2>
          ) : null}
          {s.body ? (
            <SafeMarkdown
              content={s.body}
              className={cn("space-y-3 text-sm leading-7", s.heading && "mt-2.5")}
            />
          ) : null}
        </section>
      ))}
    </div>
  );
}
