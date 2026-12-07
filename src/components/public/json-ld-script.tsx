import type { JsonLdObject } from "@/lib/json-ld";

/**
 * Renders structured JSON-LD safely without allowing `</script>` breakout.
 */
export function JsonLdScript({ data }: { data: JsonLdObject }) {
  const serialized = JSON.stringify(data).replaceAll("<", "\\u003c");
  return <script type="application/ld+json">{serialized}</script>;
}
