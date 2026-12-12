/**
 * Field types for CMS-managed site content. Field definitions are plain data so the
 * admin editor (client) and the validator (server) share one source of truth.
 */

export type ImageValue = { url: string; alt: string };
export type LinkValue = { label: string; href: string };

type Base = { label: string; help?: string };

export type TextField = Base & { kind: "text"; max: number; optional: boolean };
export type TextareaField = Base & { kind: "textarea"; max: number; rows: number; optional: boolean };
export type MarkdownField = Base & { kind: "markdown"; max: number; rows: number };
export type ImageField = Base & { kind: "image" };
export type LinkField = Base & { kind: "link" };
export type LinesField = Base & { kind: "lines"; maxItems: number; maxLength: number };

export type ScalarField =
  | TextField
  | TextareaField
  | MarkdownField
  | ImageField
  | LinkField
  | LinesField;

export type ListField<I extends Record<string, ScalarField> = Record<string, ScalarField>> = Base & {
  kind: "list";
  itemLabel: string;
  minItems: number;
  maxItems: number;
  fields: I;
};

export type Field = ScalarField | ListField;
export type FieldMap = Record<string, Field>;

type ScalarValue<F> = F extends { kind: "text" | "textarea" | "markdown" }
  ? string
  : F extends { kind: "image" }
    ? ImageValue
    : F extends { kind: "link" }
      ? LinkValue
      : F extends { kind: "lines" }
        ? string[]
        : never;

type FieldValue<F> =
  F extends ListField<infer I> ? Array<{ [K in keyof I]: ScalarValue<I[K]> }> : ScalarValue<F>;

export type SectionValue<Fs extends FieldMap> = { [K in keyof Fs]: FieldValue<Fs[K]> };

type TextOpts = { max?: number; help?: string; optional?: boolean };

/** Field builders. */
export const f = {
  text: (label: string, opts: TextOpts = {}): TextField => ({
    kind: "text",
    label,
    max: opts.max ?? 160,
    optional: opts.optional ?? false,
    help: opts.help,
  }),
  textarea: (label: string, opts: TextOpts & { rows?: number } = {}): TextareaField => ({
    kind: "textarea",
    label,
    max: opts.max ?? 600,
    rows: opts.rows ?? 3,
    optional: opts.optional ?? false,
    help: opts.help,
  }),
  markdown: (label: string, opts: { max?: number; rows?: number; help?: string } = {}): MarkdownField => ({
    kind: "markdown",
    label,
    max: opts.max ?? 20_000,
    rows: opts.rows ?? 16,
    help: opts.help,
  }),
  image: (label: string, help?: string): ImageField => ({ kind: "image", label, help }),
  link: (label: string, help?: string): LinkField => ({ kind: "link", label, help }),
  lines: (
    label: string,
    opts: { maxItems?: number; maxLength?: number; help?: string } = {},
  ): LinesField => ({
    kind: "lines",
    label,
    maxItems: opts.maxItems ?? 8,
    maxLength: opts.maxLength ?? 80,
    help: opts.help,
  }),
  list: <I extends Record<string, ScalarField>>(
    label: string,
    fields: I,
    opts: { itemLabel: string; minItems?: number; maxItems?: number; help?: string },
  ): ListField<I> => ({
    kind: "list",
    label,
    fields,
    itemLabel: opts.itemLabel,
    minItems: opts.minItems ?? 0,
    maxItems: opts.maxItems ?? 10,
    help: opts.help,
  }),
};

/** Replaces `{token}` placeholders with live values; unknown tokens are left as typed. */
export function fillTokens(text: string, tokens: Record<string, string | number>): string {
  return text.replace(/\{([a-zA-Z]+)\}/g, (match, name: string) =>
    Object.hasOwn(tokens, name) ? String(tokens[name]) : match,
  );
}

/** Applies {@link fillTokens} to every string inside a section value. */
export function fillSectionTokens<T>(value: T, tokens: Record<string, string | number>): T {
  if (typeof value === "string") return fillTokens(value, tokens) as T;
  if (Array.isArray(value)) return value.map((v) => fillSectionTokens(v, tokens)) as T;
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, fillSectionTokens(v, tokens)]),
    ) as T;
  }
  return value;
}
