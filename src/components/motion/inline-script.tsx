"use client";

/**
 * Renders a synchronous inline `<script>` during SSR so pre-hydration guards run
 * before first paint, while switching `type` to `"text/plain"` on the client so
 * React 19 treats it as a non-executable data block and does not log the
 * "Encountered a script tag while rendering React component" dev error on
 * Strict Mode remounts or client re-renders.
 *
 * Pattern from Next.js 16 docs: `app/guides/preventing-flash-before-hydration.md`.
 */
export function InlineScript({ id, html }: { id?: string; html: string }) {
  return (
    <script
      id={id}
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
