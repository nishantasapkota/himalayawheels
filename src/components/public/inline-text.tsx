import Link from "next/link";
import type { ReactNode } from "react";
import { isSafeHref } from "@/lib/site-content/schema";

/**
 * Renders admin-authored inline text with `**bold**` and `[label](href)` support. Builds
 * React elements only (no HTML injection), and drops any link whose href is not safe.
 */
export function InlineText({
  text,
  strongClassName = "font-semibold",
  linkClassName = "font-medium text-[#3d8fce] hover:underline",
}: {
  text: string;
  strongClassName?: string;
  linkClassName?: string;
}) {
  return <>{renderInline(text, { strongClassName, linkClassName })}</>;
}

type InlineOpts = { strongClassName: string; linkClassName: string };

const TOKEN = /\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g;

export function renderInline(text: string, opts: InlineOpts): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  let i = 0;
  for (const match of text.matchAll(TOKEN)) {
    const start = match.index ?? 0;
    if (start > last) out.push(text.slice(last, start));
    const [whole, bold, label, href] = match;
    if (bold !== undefined) {
      out.push(
        <strong key={i++} className={opts.strongClassName}>
          {bold}
        </strong>,
      );
    } else if (label !== undefined && href !== undefined && isSafeHref(href)) {
      out.push(
        href.startsWith("/") ? (
          <Link key={i++} href={href} className={opts.linkClassName}>
            {label}
          </Link>
        ) : (
          <a
            key={i++}
            href={href}
            className={opts.linkClassName}
            {...(href.startsWith("https://") ? { target: "_blank", rel: "noopener noreferrer" } : {})}
          >
            {label}
          </a>
        ),
      );
    } else {
      out.push(label ?? whole);
    }
    last = start + whole.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}
