import { ExternalLink } from "lucide-react";
import { Suspense } from "react";
import {
  CarouselSlideForm,
  type CarouselSlideFormValues,
  type CarouselVehicleOption,
} from "@/components/admin/carousel-slide-form";
import { CarouselSlideRowActions } from "@/components/admin/carousel-slide-row-actions";
import {
  ADMIN_TABLE_BODY_CLASS,
  ADMIN_TABLE_HEAD_CLASS,
  ADMIN_TABLE_ROW_CLASS,
  ADMIN_TABLE_SURFACE_CLASS,
  AdminCollapsibleCreate,
  AdminPageHeader,
  AdminPageSkeleton,
} from "@/components/admin/admin-ui";
import { Badge } from "@/components/ui/badge";
import { CAROUSEL_FALLBACK_IMAGE, MAX_CAROUSEL_SLIDES } from "@/lib/fleet-carousel";
import { formatAud } from "@/lib/formatters";
import { requirePageRole } from "@/server/auth/session";
import {
  listCarouselSlidesAdmin,
  listCarouselVehicleOptions,
} from "@/server/services/carousel.service";

async function CarouselAdminContent() {
  await requirePageRole(["staff", "admin"]);
  const [rows, vehicleRows] = await Promise.all([
    listCarouselSlidesAdmin(),
    listCarouselVehicleOptions(),
  ]);

  const vehicles: CarouselVehicleOption[] = vehicleRows.map((v) => ({
    ...v,
    images: v.images.map((img) => ({ url: img.url, alt: img.alt })),
  }));
  const liveCount = rows.filter((r) => r.slide.isPublished && r.vehicle.isActive).length;
  const isFull = rows.length >= MAX_CAROUSEL_SLIDES;
  const nextSortOrder =
    rows.length > 0 ? Math.min(999, Math.max(...rows.map((r) => r.slide.sortOrder)) + 10) : 10;

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Content"
        title="Homepage carousel"
        description="Pick a vehicle for each slide. Price and specs come from the vehicle; the image and text are yours to set."
        actions={
          <a
            href="/#fleet"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-medium text-foreground shadow-[0_1px_2px_rgba(15,23,42,0.04)] ring-1 ring-black/[0.06] hover:bg-black/[0.02]"
          >
            <span className="tabular-nums">
              <strong className="font-semibold">{liveCount}</strong> live
            </span>
            <span className="text-black/15">·</span>
            View on site
            <ExternalLink className="h-3 w-3" aria-hidden="true" />
          </a>
        }
      />

      {liveCount === 0 ? (
        <p className="rounded-xl bg-amber-500/10 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-500/20">
          No slides are live, so the homepage shows the four built-in vehicle classes. Add a slide
          to replace them.
        </p>
      ) : null}

      {isFull ? (
        <p className="rounded-xl bg-black/[0.03] px-4 py-3 text-sm text-muted-foreground ring-1 ring-black/[0.06]">
          The carousel is full ({MAX_CAROUSEL_SLIDES} of {MAX_CAROUSEL_SLIDES} slides). Delete a
          slide to add another, or edit an existing one.
        </p>
      ) : (
        <AdminCollapsibleCreate
          title="Add a slide"
          description={`Choose a vehicle, pick or upload an image, then write the slide text. Up to ${MAX_CAROUSEL_SLIDES} slides.`}
          triggerLabel="Add slide"
          defaultOpen={rows.length === 0}
        >
          <CarouselSlideForm vehicles={vehicles} defaultSortOrder={nextSortOrder} />
        </AdminCollapsibleCreate>
      )}

      <section className={ADMIN_TABLE_SURFACE_CLASS}>
        <div className="border-b border-black/[0.05] px-6 py-4">
          <h2 className="text-[15px] font-semibold tracking-[-0.015em] text-foreground">Slides</h2>
          <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
            {rows.length} of {MAX_CAROUSEL_SLIDES} slides, shown in sort order
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className={ADMIN_TABLE_HEAD_CLASS}>
              <tr>
                <th className="px-5 py-3.5 font-semibold">Slide</th>
                <th className="px-5 py-3.5 font-semibold">Vehicle price</th>
                <th className="px-5 py-3.5 font-semibold">Order</th>
                <th className="px-5 py-3.5 font-semibold">Status</th>
                <th className="px-5 py-3.5 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className={ADMIN_TABLE_BODY_CLASS}>
              {rows.map(({ slide, vehicle }) => {
                const label = slide.title || vehicle.name;
                const thumb = slide.image?.url || vehicle.images[0]?.url || CAROUSEL_FALLBACK_IMAGE;
                const formValues: CarouselSlideFormValues = {
                  id: slide.id,
                  vehicleId: slide.vehicleId,
                  image: slide.image ? { url: slide.image.url, alt: slide.image.alt } : null,
                  title: slide.title,
                  shortName: slide.shortName,
                  description: slide.description,
                  highlights: slide.highlights,
                  priceNote: slide.priceNote,
                  sortOrder: slide.sortOrder,
                  isPublished: slide.isPublished,
                };
                return (
                  <tr key={slide.id} className={ADMIN_TABLE_ROW_CLASS}>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <span className="grid h-12 w-20 shrink-0 place-items-center overflow-hidden rounded-lg bg-[#f3f4f6] ring-1 ring-black/[0.05]">
                          <img src={thumb} alt="" className="max-h-full max-w-full object-contain" />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-medium text-foreground">{label}</p>
                          <p className="truncate text-xs text-muted-foreground">
                            {vehicle.name} · /vehicles/{vehicle.slug}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3.5 tabular-nums">
                      {formatAud(vehicle.dailyPriceCents)} / day
                    </td>
                    <td className="px-5 py-3.5 tabular-nums text-muted-foreground">
                      {slide.sortOrder}
                    </td>
                    <td className="px-5 py-3.5">
                      {!vehicle.isActive ? (
                        <Badge variant="secondary">Vehicle inactive</Badge>
                      ) : (
                        <Badge variant={slide.isPublished ? "default" : "secondary"}>
                          {slide.isPublished ? "Live" : "Hidden"}
                        </Badge>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <CarouselSlideRowActions slide={formValues} label={label} vehicles={vehicles} />
                    </td>
                  </tr>
                );
              })}
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-10 text-center text-muted-foreground">
                    No slides yet. Add your first one above.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export default function AdminCarouselPage() {
  return (
    <Suspense fallback={<AdminPageSkeleton rows={1} />}>
      <CarouselAdminContent />
    </Suspense>
  );
}
