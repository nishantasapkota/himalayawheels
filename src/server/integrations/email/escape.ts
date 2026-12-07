/**
 * Escapes text for interpolation into HTML email bodies. Every user- or
 * staff-controlled value placed inside an `html:` template MUST go through this.
 */
export function escapeHtml(value: string | number | null | undefined): string {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/** Strips CR/LF so user input cannot break out of a single-line field such as a subject. */
export function singleLine(value: string): string {
  return value.replace(/[\r\n]+/g, " ").trim();
}
