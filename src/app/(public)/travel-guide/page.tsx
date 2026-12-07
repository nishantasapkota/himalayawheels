import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import { cacheLife, cacheTag } from "next/cache";
import Image from "next/image";
import Link from "next/link";
import { PublicClosingCta } from "@/components/public/public-closing-cta";
import { formatNepalDate } from "@/lib/formatters";
import { listPublishedGuides } from "@/server/services/cms.service";

export const metadata: Metadata = {
  title: "Nepal Travel Guide",
  description:
    "Practical planning articles on Nepal road travel, choosing the right vehicle, and navigating Kathmandu and Pokhara airport transfers.",
};

async function getCachedGuides() {
  "use cache";
  cacheTag("guides");
  cacheLife("minutes");
  return listPublishedGuides();
}

function resolveGuideCover(post: {
  slug: string;
  title: string;
  tags: string[];
  coverImage: { url: string; alt: string } | null;
}): { url: string; alt: string } {
  if (
    post.coverImage &&
    (post.coverImage.url.startsWith("/assets/") ||
      post.coverImage.url.startsWith("/images/editorial/") ||
      post.coverImage.url.startsWith("/uploads/"))
  ) {
    return post.coverImage;
  }
  const key = `${post.slug} ${post.tags.join(" ")}`.toLowerCase();
  if (key.includes("airport") || key.includes("kathmandu")) {
    return { url: "/assets/img/photo-f103068772-960.jpg", alt: post.title };
  }
  return { url: "/assets/img/editorial-fleet-4wd.jpg", alt: post.title };
}

export default async function TravelGuidePage() {
  const guides = await getCachedGuides();
  const [lead, ...rest] = guides;
  const leadCover = lead ? resolveGuideCover(lead) : null;

  return (
    <div className="bg-white">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
        <header className="max-w-3xl">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#3d8fce]">
            Journal &amp; Road Notes
          </p>
          <h1 className="mt-2.5 font-display text-4xl font-normal leading-[1.05] tracking-[-0.025em] text-[#0b1526] sm:text-6xl">
            Nepal travel guide
          </h1>
          <p className="mt-4 text-base leading-relaxed text-muted-foreground sm:text-lg">
            Practical notes from our drivers on mountain road conditions, vehicle choice, and
            arriving smoothly at Kathmandu and Pokhara airports.
          </p>
        </header>

        {/* Apple Newsroom full-width lead story */}
        {lead ? (
          <article className="group mt-12 grid gap-8 lg:grid-cols-12 lg:items-center lg:gap-12">
            <Link
              href={`/travel-guide/${lead.slug}`}
              className="relative block aspect-[16/10] overflow-hidden rounded-[28px] bg-[#f4f6f9] ring-1 ring-black/[0.05] lg:col-span-7"
            >
              <Image
                src={leadCover?.url ?? "/assets/img/editorial-fleet-4wd.jpg"}
                alt={leadCover?.alt ?? lead.title}
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 58vw"
                className="hover-zoom-img object-cover"
              />
            </Link>

            <div className="space-y-4 lg:col-span-5">
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-muted-foreground">
                {lead.tags.map((tag) => (
                  <span key={tag} className="text-[#3d8fce]">
                    {tag}
                  </span>
                ))}
                {lead.publishedAt ? (
                  <>
                    <span aria-hidden="true">·</span>
                    <time dateTime={lead.publishedAt.toISOString()} className="tabular-nums">
                      {formatNepalDate(lead.publishedAt)}
                    </time>
                  </>
                ) : null}
              </div>

              <h2 className="font-display text-3xl font-normal leading-[1.1] tracking-[-0.02em] text-[#0b1526] sm:text-4xl">
                <Link
                  href={`/travel-guide/${lead.slug}`}
                  className="transition-colors hover:text-[#3d8fce]"
                >
                  {lead.title}
                </Link>
              </h2>

              <p className="text-base leading-relaxed text-muted-foreground">{lead.excerpt}</p>

              <Link
                href={`/travel-guide/${lead.slug}`}
                className="inline-flex min-h-[42px] items-center gap-2 pt-2 text-sm font-semibold text-[#0b1526] transition-colors hover:text-[#3d8fce]"
              >
                Read article
                <ArrowRight className="hover-arrow-shift h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </article>
        ) : null}

        {/* Borderless Newsroom grid for remaining articles */}
        {rest.length > 0 ? (
          <div className="mt-16 grid gap-x-10 gap-y-14 border-t border-black/[0.07] pt-14 md:grid-cols-2">
            {rest.map((post) => {
              const cover = resolveGuideCover(post);
              return (
                <article key={post.id} className="group flex flex-col">
                  <Link
                    href={`/travel-guide/${post.slug}`}
                    className="relative block aspect-[16/10] overflow-hidden rounded-[24px] bg-[#f4f6f9] ring-1 ring-black/[0.05]"
                  >
                    <Image
                      src={cover.url}
                      alt={cover.alt}
                      fill
                      sizes="(max-width: 768px) 100vw, 50vw"
                      className="hover-zoom-img object-cover"
                    />
                  </Link>

                  <div className="flex flex-1 flex-col pt-5">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-muted-foreground">
                      {post.tags.map((tag) => (
                        <span key={tag} className="text-[#3d8fce]">
                          {tag}
                        </span>
                      ))}
                      {post.publishedAt ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <time dateTime={post.publishedAt.toISOString()} className="tabular-nums">
                            {formatNepalDate(post.publishedAt)}
                          </time>
                        </>
                      ) : null}
                    </div>

                    <h2 className="mt-2.5 font-display text-2xl font-normal leading-snug tracking-[-0.015em] text-[#0b1526] sm:text-[28px]">
                      <Link
                        href={`/travel-guide/${post.slug}`}
                        className="transition-colors hover:text-[#3d8fce]"
                      >
                        {post.title}
                      </Link>
                    </h2>

                    <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
                      {post.excerpt}
                    </p>

                    <Link
                      href={`/travel-guide/${post.slug}`}
                      className="mt-auto inline-flex items-center gap-1.5 pt-4 text-xs font-semibold text-[#0b1526] transition-colors hover:text-[#3d8fce]"
                    >
                      Read article
                      <ArrowRight className="hover-arrow-shift h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        ) : null}
      </div>

      <PublicClosingCta />
    </div>
  );
}
