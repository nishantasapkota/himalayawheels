import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import { cacheLife, cacheTag } from "next/cache";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PublicClosingCta } from "@/components/public/public-closing-cta";
import { SafeMarkdown } from "@/components/public/safe-markdown";
import { formatNepalDate } from "@/lib/formatters";
import { getPublishedGuideBySlug, listPublishedGuides } from "@/server/services/cms.service";
import { slugParamSchema } from "@/server/validators/catalog";

export async function generateStaticParams() {
  const guides = await listPublishedGuides();
  if (guides.length === 0) {
    // Cache Components requires at least one static variant to validate against;
    // this never matches slugParamSchema, so it short-circuits to notFound() below.
    return [{ slug: "__placeholder__" }];
  }
  return guides.map((g) => ({ slug: g.slug }));
}

async function getCachedGuide(slug: string) {
  "use cache";
  cacheTag("guides", `guide:${slug}`);
  cacheLife("minutes");
  return getPublishedGuideBySlug(slug);
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const parsed = slugParamSchema.safeParse(slug);
  if (!parsed.success) return { title: "Article Not Found" };

  const post = await getCachedGuide(parsed.data);
  if (!post) return { title: "Article Not Found" };

  return {
    title: post.title,
    description: post.excerpt,
  };
}

export default async function TravelGuideArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const parsed = slugParamSchema.safeParse(slug);
  if (!parsed.success) notFound();

  const post = await getCachedGuide(parsed.data);
  if (!post) notFound();

  const coverUrl =
    post.coverImage &&
    (post.coverImage.url.startsWith("/assets/") ||
      post.coverImage.url.startsWith("/images/editorial/") ||
      post.coverImage.url.startsWith("/uploads/"))
      ? post.coverImage.url
      : `${post.slug} ${post.tags.join(" ")}`.toLowerCase().includes("airport") ||
          `${post.slug} ${post.tags.join(" ")}`.toLowerCase().includes("kathmandu")
        ? "/assets/img/photo-f103068772-960.jpg"
        : "/assets/img/editorial-fleet-4wd.jpg";

  return (
    <article className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <Link
        href="/travel-guide"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-[#1f2b4d]"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        All Travel Guides
      </Link>

      <header className="mt-6 space-y-4 border-b border-border pb-8">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          {post.tags.map((tag) => (
            <span
              key={tag}
              className="rounded-full bg-secondary px-2.5 py-0.5 font-medium text-[#1f2b4d]"
            >
              {tag}
            </span>
          ))}
          {post.publishedAt ? (
            <time dateTime={post.publishedAt.toISOString()} className="tabular-nums">
              {formatNepalDate(post.publishedAt)}
            </time>
          ) : null}
        </div>
        <h1 className="font-display text-3xl font-normal leading-[1.1] tracking-[-0.02em] text-[#1f2b4d] sm:text-5xl">
          {post.title}
        </h1>
        <p className="text-lg leading-relaxed text-muted-foreground">{post.excerpt}</p>
      </header>

      <div className="relative mt-8 aspect-[16/9] overflow-hidden rounded-2xl bg-secondary ring-1 ring-black/[0.06]">
        <Image
          src={coverUrl}
          alt={post.coverImage?.alt ?? post.title}
          fill
          priority
          sizes="(max-width: 768px) 100vw, 768px"
          className="object-cover"
        />
      </div>

      <div className="mt-10">
        <SafeMarkdown content={post.body} />
      </div>

      <div className="mt-12 -mx-4 sm:-mx-6 lg:-mx-8">
        <PublicClosingCta
          eyebrow="Plan Your Route"
          heading="Ready to book your private driver in Nepal?"
          body="Compare private vehicles with local drivers and fixed AUD airport transfers across Kathmandu, Pokhara, and Bhairahawa."
          primaryHref="/book"
          primaryLabel="Book a vehicle"
          secondaryHref="/vehicles"
          secondaryLabel="Browse fleet"
        />
      </div>
    </article>
  );
}
