import type { Metadata } from "next";
import { LegalDocument } from "@/components/public/safe-markdown";
import { getPageContent } from "@/server/services/site-content.service";

type LegalKey = "legal.privacy" | "legal.terms" | "legal.cancellation";

export async function legalMetadata(key: LegalKey): Promise<Metadata> {
  const c = await getPageContent(key);
  return { title: c.metaTitle, description: c.metaDescription };
}

export async function LegalPage({ sectionKey }: { sectionKey: LegalKey }) {
  const c = await getPageContent(sectionKey);

  return (
    <article className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <header className="border-b border-border pb-8">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#3d8fce]">
          {c.eyebrow}
        </p>
        <h1 className="mt-2 font-display text-4xl font-normal leading-[1.08] tracking-[-0.02em] text-[#1f2b4d]">
          {c.title}
        </h1>
        {c.subtitle ? (
          <p className="mt-3 text-sm text-muted-foreground tabular-nums">{c.subtitle}</p>
        ) : null}
      </header>
      <LegalDocument content={c.body} />
    </article>
  );
}
