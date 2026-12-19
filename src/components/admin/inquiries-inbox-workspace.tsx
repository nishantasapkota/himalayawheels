"use client";

import {
  Calendar,
  Car,
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  Copy,
  FileText,
  Mail,
  MapPin,
  MessageCircle,
  MessageSquare,
  Phone,
  Plane,
  StickyNote,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useState, useTransition } from "react";
import {
  sendInquiryQuotationAction,
  updateInquiryNotesAction,
  updateInquiryStatusAction,
} from "@/app/admin/actions";
import {
  createInitialQuotationItemRows,
  parseQuotationItemRows,
  QuotationItemsField,
  type QuotationItemDraftRow,
} from "@/components/admin/quotation-items-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  INQUIRY_STATUS_LABELS,
  INQUIRY_STATUSES,
  INQUIRY_TYPE_LABELS,
  type InquiryStatus,
  type InquiryType,
  VEHICLE_CATEGORY_LABELS,
} from "@/lib/constants";
import { formatAud, formatNepalDateTime } from "@/lib/formatters";
import { cn } from "@/lib/utils";
import type { InquiryDetails, InquiryQuotation } from "@/server/db/schema/inquiry";

export type AdminInquiryItem = {
  id: string;
  type: InquiryType;
  name: string;
  email: string;
  phone: string | null;
  message: string;
  metadata: InquiryDetails | null;
  quotation: InquiryQuotation | null;
  status: InquiryStatus;
  adminNotes: string | null;
  createdAt: string;
  /** Secure link the customer uses to view and pay the quotation without an account. */
  guestQuoteUrl: string;
};

const INQUIRY_TYPE_BADGE_STYLES: Record<InquiryType, string> = {
  vehicle_rental: "border-emerald-200 bg-emerald-50 text-emerald-900",
  flight_inquiry: "border-sky-200 bg-sky-50 text-sky-900",
  custom_trip: "border-violet-200 bg-violet-50 text-violet-900",
  quote: "border-amber-200 bg-amber-50 text-amber-900",
  contact: "border-slate-200 bg-slate-100 text-slate-700",
};

const INQUIRY_STATUS_BADGE_STYLES: Record<InquiryStatus, string> = {
  new: "border-sky-200 bg-sky-50 text-sky-900",
  in_progress: "border-amber-200 bg-amber-50 text-amber-900",
  quoted: "border-violet-200 bg-violet-50 text-violet-900",
  converted: "border-emerald-200 bg-emerald-50 text-emerald-900",
  closed: "border-slate-200 bg-slate-100 text-slate-600",
  spam: "border-red-200 bg-red-50 text-red-800",
};

const QUOTE_ELIGIBLE_TYPES: ReadonlySet<InquiryType> = new Set([
  "vehicle_rental",
  "flight_inquiry",
  "custom_trip",
  "quote",
]);

function InquiryTypeIcon({ type, className }: { type: InquiryType; className?: string }) {
  switch (type) {
    case "vehicle_rental":
      return <Car className={className} aria-hidden="true" />;
    case "flight_inquiry":
      return <Plane className={className} aria-hidden="true" />;
    case "custom_trip":
      return <Compass className={className} aria-hidden="true" />;
    case "quote":
      return <FileText className={className} aria-hidden="true" />;
    default:
      return <MessageSquare className={className} aria-hidden="true" />;
  }
}

function sanitizePhoneForWhatsApp(phone: string): string | null {
  const digits = phone.replace(/\D/g, "");
  return digits.length >= 7 ? digits : null;
}

function getRowPreview(item: AdminInquiryItem): string {
  const meta = item.metadata;
  if (meta?.kind === "vehicle_rental") {
    return `${meta.vehicleName} · ${meta.pickupLocation} → ${meta.dropoffLocation}`;
  }
  if (meta?.kind === "flight_inquiry") {
    return `${meta.from} → ${meta.to} · ${meta.departureDate}`;
  }
  if (meta?.kind === "custom_trip") {
    const stops = meta.destinations?.length ? ` → ${meta.destinations.join(" → ")}` : "";
    const end = meta.dropoffLocation ? ` → ${meta.dropoffLocation}` : "";
    return `${meta.startLocation}${stops}${end} · ${meta.days}d`;
  }
  const firstLine = item.message.split("\n")[0]?.trim() ?? "";
  return firstLine || "No message details";
}

function deriveQuoteDefaults(item: AdminInquiryItem) {
  const q = item.quotation;
  const meta = item.metadata;
  const typeLabel = INQUIRY_TYPE_LABELS[item.type] ?? item.type.replaceAll("_", " ");

  if (q) {
    return {
      pickupLocation: q.pickupLocation,
      dropoffLocation: q.dropoffLocation,
      startDate: q.startDate,
      endDate: q.endDate,
      passengers: String(q.passengers),
      summaryLabel: q.summaryLabel,
      notes: q.notes ?? "",
    };
  }

  if (meta?.kind === "vehicle_rental") {
    return {
      pickupLocation: meta.pickupLocation,
      dropoffLocation: meta.dropoffLocation,
      startDate: meta.startDate,
      endDate: meta.endDate,
      passengers: String(meta.passengers),
      summaryLabel: `${meta.vehicleName} Rental`,
      notes: "",
    };
  }
  if (meta?.kind === "flight_inquiry") {
    const pax = Math.max(1, meta.adults + meta.children + meta.infants);
    return {
      pickupLocation: meta.from,
      dropoffLocation: meta.to,
      startDate: meta.departureDate,
      endDate: meta.returnDate ?? meta.departureDate,
      passengers: String(pax),
      summaryLabel: `Flight Quote: ${meta.from} to ${meta.to}`,
      notes: "",
    };
  }
  if (meta?.kind === "custom_trip") {
    return {
      pickupLocation: meta.startLocation,
      dropoffLocation: meta.dropoffLocation ?? meta.startLocation,
      startDate: meta.startDate,
      endDate: meta.startDate,
      passengers: String(meta.passengers),
      summaryLabel: `Custom Trip (${meta.days} days)`,
      notes: "",
    };
  }
  return {
    pickupLocation: "Kathmandu",
    dropoffLocation: "Kathmandu",
    startDate: "",
    endDate: "",
    passengers: "2",
    summaryLabel: `Agreed ${typeLabel} Quote`,
    notes: "",
  };
}

function StructuredDetailsPanel({ meta }: { meta: InquiryDetails | null }) {
  if (!meta) return null;

  if (meta.kind === "vehicle_rental") {
    return (
      <div className="space-y-2 rounded-xl border border-emerald-200/80 bg-emerald-50/50 p-3.5 text-xs text-foreground">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 font-medium">
          <span className="inline-flex items-center gap-1.5 text-emerald-950">
            <Car className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
            {meta.vehicleName}
            {meta.vehicleCategory ? ` (${VEHICLE_CATEGORY_LABELS[meta.vehicleCategory]})` : ""}
          </span>
          <span className="inline-flex items-center gap-1 text-muted-foreground tabular-nums">
            <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
            {meta.startDate} {meta.startTime} → {meta.endDate} {meta.endTime}
          </span>
          <span className="inline-flex items-center gap-1 text-muted-foreground tabular-nums">
            <Users className="h-3.5 w-3.5" aria-hidden="true" />
            {meta.passengers} {meta.passengers === 1 ? "passenger" : "passengers"}
          </span>
        </div>
        <div className="grid gap-1 text-foreground/90">
          <p className="flex items-start gap-1.5 break-words">
            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700" aria-hidden="true" />
            <span>
              <strong className="font-medium">Pick-up:</strong> {meta.pickupLocation}
            </span>
          </p>
          <p className="flex items-start gap-1.5 break-words">
            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
            <span>
              <strong className="font-medium">Drop-off:</strong> {meta.dropoffLocation}
            </span>
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-[11px] text-muted-foreground">
          <span className="rounded bg-white/80 px-2 py-0.5 font-medium text-foreground/80">
            {meta.driverOption === "self_drive" ? "Self-drive" : "With driver"}
          </span>
          <span className="rounded bg-white/80 px-2 py-0.5 font-medium text-foreground/80">
            {meta.drivingArea === "outside_valley" ? "Outside Kathmandu Valley" : "Within Valley"}
          </span>
          {meta.transmissionPreference !== "any" ? (
            <span className="rounded bg-white/80 px-2 py-0.5 font-medium capitalize text-foreground/80">
              {meta.transmissionPreference} transmission
            </span>
          ) : null}
        </div>
      </div>
    );
  }

  if (meta.kind === "flight_inquiry") {
    const totalPax = meta.adults + meta.children + meta.infants;
    return (
      <div className="space-y-2 rounded-xl border border-sky-200/80 bg-sky-50/50 p-3.5 text-xs text-foreground">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 font-medium">
          <span className="inline-flex items-center gap-1.5 text-sky-950">
            <Plane className="h-3.5 w-3.5 text-sky-700" aria-hidden="true" />
            {meta.from} → {meta.to}
          </span>
          <span className="rounded bg-white/80 px-2 py-0.5 text-[11px] capitalize text-sky-900">
            {meta.tripType.replaceAll("_", " ")}
          </span>
          <span className="inline-flex items-center gap-1 text-muted-foreground tabular-nums">
            <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
            {meta.departureDate}
            {meta.returnDate ? ` → ${meta.returnDate}` : ""}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-muted-foreground">
          <span className="inline-flex items-center gap-1 tabular-nums">
            <Users className="h-3.5 w-3.5" aria-hidden="true" />
            {totalPax} travelers ({meta.adults}A
            {meta.children > 0 ? ` / ${meta.children}C` : ""}
            {meta.infants > 0 ? ` / ${meta.infants}I` : ""})
          </span>
          <span className="capitalize">{meta.cabinClass.replaceAll("_", " ")} class</span>
          {meta.preferredAirline ? <span>Airline: {meta.preferredAirline}</span> : null}
        </div>
      </div>
    );
  }

  if (meta.kind === "custom_trip") {
    return (
      <div className="space-y-2 rounded-xl border border-violet-200/80 bg-violet-50/50 p-3.5 text-xs text-foreground">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 font-medium">
          <span className="inline-flex items-center gap-1.5 text-violet-950">
            <Compass className="h-3.5 w-3.5 text-violet-700" aria-hidden="true" />
            {meta.days} {meta.days === 1 ? "day" : "days"}
          </span>
          <span className="inline-flex items-center gap-1 text-muted-foreground tabular-nums">
            <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
            Start {meta.startDate}
          </span>
          <span className="inline-flex items-center gap-1 text-muted-foreground tabular-nums">
            <Users className="h-3.5 w-3.5" aria-hidden="true" />
            {meta.passengers} {meta.passengers === 1 ? "passenger" : "passengers"}
          </span>
        </div>
        <div className="grid gap-1 text-foreground/90">
          <p className="flex items-start gap-1.5 break-words">
            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-violet-700" aria-hidden="true" />
            <span>
              <strong className="font-medium">Start:</strong> {meta.startLocation}
            </span>
          </p>
          {meta.destinations && meta.destinations.length > 0 ? (
            <div className="flex flex-wrap items-center gap-1.5 pl-5 pt-0.5">
              {meta.destinations.map((stop, idx) => (
                <span
                  key={`${stop}-${idx}`}
                  className="inline-flex items-center gap-1 rounded-md border border-violet-200 bg-white/90 px-2 py-0.5 text-[11px] font-medium text-violet-950"
                >
                  <span className="text-[10px] text-violet-600 tabular-nums">{idx + 1}.</span>
                  {stop}
                </span>
              ))}
            </div>
          ) : null}
          {meta.dropoffLocation ? (
            <p className="flex items-start gap-1.5 break-words">
              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
              <span>
                <strong className="font-medium">Drop-off:</strong> {meta.dropoffLocation}
              </span>
            </p>
          ) : null}
        </div>
        {meta.placesToVisit ? (
          <p className="break-words text-muted-foreground">
            <strong className="font-medium text-foreground">Itinerary:</strong>{" "}
            {meta.placesToVisit}
          </p>
        ) : null}
      </div>
    );
  }

  return null;
}

function InquiryDetailInspector({
  item,
  onUpdated,
  onCloseMobile,
}: {
  item: AdminInquiryItem;
  onUpdated: (next: AdminInquiryItem) => void;
  onCloseMobile?: () => void;
}) {
  const [isPending, startTransition] = useTransition();
  const formId = useId();
  const defaults = deriveQuoteDefaults(item);

  const [notesDraft, setNotesDraft] = useState(item.adminNotes ?? "");
  const [editingQuote, setEditingQuote] = useState(!item.quotation);
  const [itemRows, setItemRows] = useState<QuotationItemDraftRow[]>(() =>
    createInitialQuotationItemRows(item.quotation),
  );
  const [pickupLocation, setPickupLocation] = useState(defaults.pickupLocation);
  const [dropoffLocation, setDropoffLocation] = useState(defaults.dropoffLocation);
  const [startDate, setStartDate] = useState(defaults.startDate);
  const [endDate, setEndDate] = useState(defaults.endDate);
  const [passengers, setPassengers] = useState(defaults.passengers);
  const [summaryLabel, setSummaryLabel] = useState(defaults.summaryLabel);
  const [quoteNotes, setQuoteNotes] = useState(defaults.notes);
  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const typeLabel = INQUIRY_TYPE_LABELS[item.type] ?? item.type.replaceAll("_", " ");
  const quotationUrl = item.guestQuoteUrl;
  const whatsappDigits = item.phone ? sanitizePhoneForWhatsApp(item.phone) : null;
  const emailSubject = encodeURIComponent(`Re: Your ${typeLabel} Enquiry — Himalayan Wheels`);
  const whatsappText = encodeURIComponent(
    item.quotation
      ? `Hi ${item.name}, your Himalaya Wheels quotation (${formatAud(item.quotation.amountCents)}) is ready. View details and check out here: ${quotationUrl}`
      : `Hi ${item.name}, this is Himalayan Wheels following up on your ${typeLabel.toLowerCase()} enquiry.`,
  );

  function handleStatusChange(next: InquiryStatus) {
    setFeedback(null);
    startTransition(async () => {
      const res = await updateInquiryStatusAction({ inquiryId: item.id, status: next });
      if (!res.ok) {
        setFeedback({ kind: "error", text: res.error });
        return;
      }
      onUpdated({ ...item, status: next });
      setFeedback({ kind: "ok", text: `Status updated to ${INQUIRY_STATUS_LABELS[next]}.` });
    });
  }

  function handleSaveNotes() {
    setFeedback(null);
    const trimmed = notesDraft.trim();
    startTransition(async () => {
      const res = await updateInquiryNotesAction({
        inquiryId: item.id,
        adminNotes: trimmed,
      });
      if (!res.ok) {
        setFeedback({ kind: "error", text: res.error });
        return;
      }
      onUpdated({ ...item, adminNotes: trimmed || null });
      setFeedback({ kind: "ok", text: "Internal follow-up notes saved." });
    });
  }

  function handleToggleEditQuote() {
    setFeedback(null);
    if (!editingQuote) {
      const latest = deriveQuoteDefaults(item);
      setItemRows(createInitialQuotationItemRows(item.quotation));
      setPickupLocation(latest.pickupLocation);
      setDropoffLocation(latest.dropoffLocation);
      setStartDate(latest.startDate);
      setEndDate(latest.endDate);
      setPassengers(latest.passengers);
      setSummaryLabel(latest.summaryLabel);
      setQuoteNotes(latest.notes);
    }
    setEditingQuote((prev) => !prev);
  }

  function handleSendQuotation(e: React.FormEvent) {
    e.preventDefault();
    const parsedItems = parseQuotationItemRows(itemRows);
    if (!parsedItems.ok) {
      setFeedback({ kind: "error", text: parsedItems.error });
      return;
    }
    if (!startDate || !endDate) {
      setFeedback({ kind: "error", text: "Provide both start and end dates." });
      return;
    }
    if (endDate < startDate) {
      setFeedback({ kind: "error", text: "End date must be on or after start date." });
      return;
    }
    const pax = Number.parseInt(passengers, 10);
    if (!Number.isFinite(pax) || pax < 1 || pax > 60) {
      setFeedback({ kind: "error", text: "Passengers must be between 1 and 60." });
      return;
    }

    setFeedback(null);
    startTransition(async () => {
      const res = await sendInquiryQuotationAction({
        inquiryId: item.id,
        items: parsedItems.items,
        pickupLocation: pickupLocation.trim() || "Kathmandu",
        dropoffLocation: dropoffLocation.trim() || "Kathmandu",
        startDate,
        endDate,
        passengers: pax,
        summaryLabel: summaryLabel.trim() || `Agreed ${typeLabel} Quote`,
        notes: quoteNotes.trim() || undefined,
      });
      if (!res.ok) {
        setFeedback({ kind: "error", text: res.error });
        return;
      }
      onUpdated({ ...item, status: "quoted", quotation: res.data.quotation });
      setItemRows(createInitialQuotationItemRows(res.data.quotation));
      setEditingQuote(false);
      setFeedback({ kind: "ok", text: "Quotation saved and emailed to customer." });
    });
  }

  async function handleCopyQuotationLink() {
    try {
      await navigator.clipboard.writeText(quotationUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setFeedback({ kind: "error", text: "Could not copy link automatically." });
    }
  }

  return (
    <div className="flex flex-col divide-y divide-border bg-card">
      {/* Header: Customer + Status + Contact */}
      <div className="space-y-4 p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium",
                  INQUIRY_TYPE_BADGE_STYLES[item.type],
                )}
              >
                <InquiryTypeIcon type={item.type} className="h-3 w-3" />
                {typeLabel}
              </span>
              <span className="text-xs text-muted-foreground tabular-nums">
                {formatNepalDateTime(new Date(item.createdAt))}
              </span>
            </div>
            <h2 className="mt-2 truncate text-lg font-semibold tracking-tight text-foreground">
              {item.name}
            </h2>
            <p className="break-all text-xs text-muted-foreground">
              {item.email}
              {item.phone ? ` · ${item.phone}` : ""}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <select
              aria-label="Inquiry status"
              value={item.status}
              disabled={isPending}
              onChange={(e) => handleStatusChange(e.target.value as InquiryStatus)}
              className="h-9 rounded-lg border border-input bg-card px-2.5 text-xs font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {INQUIRY_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {INQUIRY_STATUS_LABELS[s]}
                </option>
              ))}
            </select>
            {onCloseMobile ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={onCloseMobile}
                aria-label="Close inquiry details"
                className="h-9 w-9 p-0 lg:hidden"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </Button>
            ) : null}
          </div>
        </div>

        {/* Quick contact bar */}
        <div className="flex flex-wrap items-center gap-2">
          <a
            href={`mailto:${item.email}?subject=${emailSubject}`}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-border bg-secondary/40 px-3 text-xs font-medium text-foreground transition-colors hover:bg-secondary"
          >
            <Mail className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
            Email
          </a>
          {item.phone ? (
            <a
              href={`tel:${item.phone}`}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-border bg-secondary/40 px-3 text-xs font-medium text-foreground transition-colors hover:bg-secondary"
            >
              <Phone className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
              Call
            </a>
          ) : null}
          {whatsappDigits ? (
            <a
              href={`https://wa.me/${whatsappDigits}?text=${whatsappText}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-xs font-medium text-emerald-800 transition-colors hover:bg-emerald-100"
            >
              <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
              {item.quotation ? "Send quotation on WhatsApp" : "WhatsApp"}
            </a>
          ) : null}
        </div>

        {feedback ? (
          <div
            role="status"
            className={cn(
              "rounded-lg border px-3 py-2 text-xs font-medium",
              feedback.kind === "error"
                ? "border-red-200 bg-red-50 text-red-800"
                : "border-emerald-200 bg-emerald-50 text-emerald-900",
            )}
          >
            {feedback.text}
          </div>
        ) : null}
      </div>

      {/* Request details & message */}
      <div className="space-y-3 p-5">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Enquiry Details
        </h3>
        <StructuredDetailsPanel meta={item.metadata} />
        <p className="whitespace-pre-line break-words text-sm leading-relaxed text-foreground/90">
          {item.message}
        </p>
      </div>

      {/* Quotation section */}
      {QUOTE_ELIGIBLE_TYPES.has(item.type) ? (
        <div className="space-y-3.5 p-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              <FileText className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              Customer Quotation
            </h3>
            {item.quotation ? (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={handleToggleEditQuote}
                className="h-7 px-2 text-xs"
              >
                {editingQuote ? "Cancel edit" : "Edit quotation"}
              </Button>
            ) : null}
          </div>

          {item.quotation && !editingQuote ? (
            <div className="space-y-3 rounded-xl border border-emerald-200/80 bg-emerald-50/60 p-4">
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-sm font-semibold text-emerald-950">
                  {item.quotation.summaryLabel}
                </p>
                <p className="text-lg font-bold text-emerald-950 tabular-nums">
                  {formatAud(item.quotation.amountCents)}
                </p>
              </div>
              <p className="text-xs text-emerald-900/90">
                {item.quotation.pickupLocation} → {item.quotation.dropoffLocation} ·{" "}
                <span className="tabular-nums">
                  {item.quotation.startDate}
                  {item.quotation.endDate !== item.quotation.startDate
                    ? ` to ${item.quotation.endDate}`
                    : ""}
                </span>{" "}
                · {item.quotation.passengers} pax
              </p>
              {item.quotation.items && item.quotation.items.length > 0 ? (
                <div className="overflow-hidden rounded-lg border border-emerald-200/80 bg-white/90">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-emerald-100 bg-emerald-50/70 text-[11px] font-semibold uppercase tracking-wider text-emerald-900/80">
                        <th scope="col" className="px-3 py-1.5">
                          Item / Description
                        </th>
                        <th scope="col" className="px-3 py-1.5 text-right">
                          Amount (AUD)
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-emerald-100/80">
                      {item.quotation.items.map((line, index) => (
                        <tr key={`${line.name}-${index}`}>
                          <td className="break-words px-3 py-2 text-foreground">{line.name}</td>
                          <td className="whitespace-nowrap px-3 py-2 text-right font-medium text-foreground tabular-nums">
                            {formatAud(line.priceCents)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="border-t border-emerald-200/80 bg-emerald-50/50 font-semibold text-emerald-950">
                        <th scope="row" className="px-3 py-2 text-left text-xs font-semibold">
                          Total (AUD)
                        </th>
                        <td className="whitespace-nowrap px-3 py-2 text-right text-sm font-bold tabular-nums">
                          {formatAud(item.quotation.amountCents)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              ) : null}
              {item.quotation.notes ? (
                <p className="whitespace-pre-line rounded-lg bg-white/80 p-2.5 text-xs text-foreground/85">
                  {item.quotation.notes}
                </p>
              ) : null}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleCopyQuotationLink}
                  className="h-8 gap-1.5 bg-white text-xs"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                      Copied link
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      Copy quotation link
                    </>
                  )}
                </Button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSendQuotation} className="space-y-3 rounded-xl border border-border bg-secondary/25 p-4">
              <QuotationItemsField
                rows={itemRows}
                onChange={setItemRows}
                disabled={isPending}
              />

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label
                    htmlFor={`${formId}-summary`}
                    className="mb-1 block text-xs font-medium text-foreground/80"
                  >
                    Quotation title
                  </label>
                  <Input
                    id={`${formId}-summary`}
                    type="text"
                    required
                    value={summaryLabel}
                    onChange={(e) => setSummaryLabel(e.target.value)}
                    className="h-9 text-sm"
                  />
                </div>
                <div>
                  <label
                    htmlFor={`${formId}-start`}
                    className="mb-1 block text-xs font-medium text-foreground/80"
                  >
                    Start date
                  </label>
                  <Input
                    id={`${formId}-start`}
                    type="date"
                    required
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="h-9 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label
                    htmlFor={`${formId}-end`}
                    className="mb-1 block text-xs font-medium text-foreground/80"
                  >
                    End date
                  </label>
                  <Input
                    id={`${formId}-end`}
                    type="date"
                    required
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="h-9 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label
                    htmlFor={`${formId}-pickup`}
                    className="mb-1 block text-xs font-medium text-foreground/80"
                  >
                    Pick-up location
                  </label>
                  <Input
                    id={`${formId}-pickup`}
                    type="text"
                    required
                    value={pickupLocation}
                    onChange={(e) => setPickupLocation(e.target.value)}
                    className="h-9 text-sm"
                  />
                </div>
                <div>
                  <label
                    htmlFor={`${formId}-dropoff`}
                    className="mb-1 block text-xs font-medium text-foreground/80"
                  >
                    Drop-off location
                  </label>
                  <Input
                    id={`${formId}-dropoff`}
                    type="text"
                    required
                    value={dropoffLocation}
                    onChange={(e) => setDropoffLocation(e.target.value)}
                    className="h-9 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label
                    htmlFor={`${formId}-passengers`}
                    className="mb-1 block text-xs font-medium text-foreground/80"
                  >
                    Passengers
                  </label>
                  <Input
                    id={`${formId}-passengers`}
                    type="number"
                    min="1"
                    max="60"
                    required
                    value={passengers}
                    onChange={(e) => setPassengers(e.target.value)}
                    className="h-9 text-sm tabular-nums"
                  />
                </div>
              </div>
              <div>
                <label
                  htmlFor={`${formId}-notes`}
                  className="mb-1 block text-xs font-medium text-foreground/80"
                >
                  Inclusions &amp; customer notes (shown on quotation)
                </label>
                <textarea
                  id={`${formId}-notes`}
                  rows={2}
                  value={quoteNotes}
                  onChange={(e) => setQuoteNotes(e.target.value)}
                  placeholder="e.g. Private 4WD with licensed driver, fuel, and road tolls included."
                  className="w-full rounded-lg border border-input bg-card px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              </div>
              <div className="flex justify-end">
                <Button type="submit" size="sm" disabled={isPending} className="h-9 px-4 text-xs">
                  {isPending
                    ? "Sending quotation..."
                    : item.quotation
                      ? "Update & resend quotation"
                      : "Save & send quotation"}
                </Button>
              </div>
            </form>
          )}
        </div>
      ) : null}

      {/* Internal admin follow-up notes */}
      <div className="space-y-2.5 p-5">
        <label
          htmlFor={`admin-notes-${item.id}`}
          className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground"
        >
          <StickyNote className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
          Internal Follow-up Notes (Staff Only)
        </label>
        <textarea
          id={`admin-notes-${item.id}`}
          rows={3}
          value={notesDraft}
          onChange={(e) => setNotesDraft(e.target.value)}
          placeholder="Record call outcome, driver availability, quoted breakdown, or next follow-up..."
          className="w-full rounded-xl border border-input bg-card px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
        <div className="flex justify-end">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={isPending || notesDraft.trim() === (item.adminNotes ?? "")}
            onClick={handleSaveNotes}
            className="h-9 text-xs"
          >
            {isPending ? "Saving..." : "Save notes"}
          </Button>
        </div>
      </div>
    </div>
  );
}

export function InquiriesInboxWorkspace({
  initialItems,
  totalCount,
  page,
  pageSize,
  totalPages,
  prevPageHref,
  nextPageHref,
}: {
  initialItems: AdminInquiryItem[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
  prevPageHref: string | null;
  nextPageHref: string | null;
}) {
  const [items, setItems] = useState<AdminInquiryItem[]>(initialItems);
  const [selectedId, setSelectedId] = useState<string | null>(initialItems[0]?.id ?? null);
  const [mobileOpen, setMobileOpen] = useState(false);

  // Reset when server pagination/filters send new items. Adjusting state during render
  // (instead of in an effect) avoids rendering the stale list first.
  const [syncedInitialItems, setSyncedInitialItems] = useState(initialItems);
  if (syncedInitialItems !== initialItems) {
    setSyncedInitialItems(initialItems);
    setItems(initialItems);
    setSelectedId(initialItems[0]?.id ?? null);
    setMobileOpen(false);
  }

  // Close mobile drawer on Escape
  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen]);

  const selectedItem = items.find((i) => i.id === selectedId) ?? items[0] ?? null;

  function handleItemUpdated(updated: AdminInquiryItem) {
    setItems((prev) => prev.map((it) => (it.id === updated.id ? updated : it)));
  }

  const rangeStart = totalCount === 0 ? 0 : (page - 1) * pageSize + 1;
  const rangeEnd = Math.min(page * pageSize, totalCount);

  if (items.length === 0) {
    return (
      <div className="rounded-2xl bg-white px-6 py-16 text-center shadow-[0_1px_2px_rgba(15,23,42,0.04)] ring-1 ring-black/[0.06]">
        <p className="text-base font-semibold text-foreground">No enquiries match this view</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Try clearing your search or switching to another status tab.
        </p>
      </div>
    );
  }

  return (
    <div className="lg:grid lg:h-[calc(100dvh-17.5rem)] lg:min-h-[520px] lg:grid-cols-12 lg:overflow-hidden lg:rounded-2xl lg:bg-white lg:shadow-[0_1px_2px_rgba(15,23,42,0.04)] lg:ring-1 lg:ring-black/[0.06]">
      {/* Left: Compact, scannable Master List with pinned pagination */}
      <div className="flex flex-col space-y-3 lg:col-span-5 lg:h-full lg:min-h-0 lg:space-y-0 lg:border-r lg:border-black/[0.06]">
        <div
          role="listbox"
          aria-label="Enquiries list"
          className="divide-y divide-black/[0.05] overflow-hidden rounded-2xl bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] ring-1 ring-black/[0.06] lg:flex-1 lg:overflow-y-auto lg:rounded-none lg:shadow-none lg:ring-0"
        >
          {items.map((item) => {
            const isSelected = selectedItem?.id === item.id;
            const isNew = item.status === "new";
            const typeLabel = INQUIRY_TYPE_LABELS[item.type] ?? item.type.replaceAll("_", " ");
            return (
              <button
                key={item.id}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => {
                  setSelectedId(item.id);
                  setMobileOpen(true);
                }}
                className={cn(
                  "group relative flex w-full cursor-pointer flex-col gap-1.5 px-4 py-3.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                  isSelected
                    ? "bg-primary/[0.06]"
                    : "bg-card hover:bg-secondary/50",
                )}
              >
                {isSelected ? (
                  <span
                    aria-hidden="true"
                    className="absolute inset-y-0 left-0 w-1 bg-primary"
                  />
                ) : null}

                {/* Row 1: Unread dot + Name + Timestamp */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    {isNew ? (
                      <span
                        className="h-2 w-2 shrink-0 rounded-full bg-sky-500"
                        title="New enquiry"
                      />
                    ) : null}
                    <span
                      className={cn(
                        "truncate text-sm text-foreground",
                        isNew ? "font-semibold" : "font-medium",
                      )}
                    >
                      {item.name}
                    </span>
                  </div>
                  <span className="shrink-0 text-[11px] text-muted-foreground tabular-nums">
                    {formatNepalDateTime(new Date(item.createdAt))}
                  </span>
                </div>

                {/* Row 2: 1-line truncated route / message preview */}
                <p className="truncate text-xs text-muted-foreground">
                  {getRowPreview(item)}
                </p>

                {/* Row 3: Type + Status + Quotation pill */}
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium",
                      INQUIRY_TYPE_BADGE_STYLES[item.type],
                    )}
                  >
                    <InquiryTypeIcon type={item.type} className="h-3 w-3" />
                    {typeLabel}
                  </span>
                  <span
                    className={cn(
                      "inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium",
                      INQUIRY_STATUS_BADGE_STYLES[item.status],
                    )}
                  >
                    {INQUIRY_STATUS_LABELS[item.status]}
                  </span>
                  {item.quotation ? (
                    <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-900 tabular-nums">
                      {formatAud(item.quotation.amountCents)}
                    </span>
                  ) : null}
                  {item.adminNotes ? (
                    <span
                      className="inline-flex items-center text-amber-600"
                      title="Has internal notes"
                    >
                      <StickyNote className="h-3 w-3" aria-hidden="true" />
                    </span>
                  ) : null}
                </div>
              </button>
            );
          })}
        </div>

        {/* Pagination bar (pinned at bottom on desktop) */}
        <div className="flex shrink-0 items-center justify-between rounded-2xl bg-white px-4 py-2.5 text-xs text-muted-foreground shadow-[0_1px_2px_rgba(15,23,42,0.04)] ring-1 ring-black/[0.06] lg:rounded-none lg:border-t lg:border-black/[0.05] lg:bg-[#f8f9fb] lg:shadow-none lg:ring-0">
          <span className="tabular-nums">
            Showing <strong className="font-semibold text-foreground">{rangeStart}–{rangeEnd}</strong>{" "}
            of <strong className="font-semibold text-foreground">{totalCount}</strong>
          </span>
          <div className="flex items-center gap-1.5">
            {prevPageHref ? (
              <Button asChild size="sm" variant="outline" className="h-8 gap-1 px-2.5 text-xs">
                <Link href={prevPageHref}>
                  <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  Prev
                </Link>
              </Button>
            ) : (
              <Button size="sm" variant="outline" disabled className="h-8 gap-1 px-2.5 text-xs">
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Prev
              </Button>
            )}
            <span className="px-1.5 font-medium text-foreground tabular-nums">
              {page} / {totalPages}
            </span>
            {nextPageHref ? (
              <Button asChild size="sm" variant="outline" className="h-8 gap-1 px-2.5 text-xs">
                <Link href={nextPageHref}>
                  Next
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </Button>
            ) : (
              <Button size="sm" variant="outline" disabled className="h-8 gap-1 px-2.5 text-xs">
                Next
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Right: Independent scrollable Detail & Action Inspector (Desktop) */}
      <div className="hidden lg:col-span-7 lg:block lg:h-full lg:min-h-0 lg:overflow-y-auto">
        {selectedItem ? (
          <InquiryDetailInspector
            key={selectedItem.id}
            item={selectedItem}
            onUpdated={handleItemUpdated}
          />
        ) : null}
      </div>

      {/* Mobile / Tablet Slide-over Drawer */}
      {mobileOpen && selectedItem ? (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-[2px] lg:hidden"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileOpen(false);
          }}
        >
          <div className="h-full w-full max-w-lg overflow-y-auto bg-card shadow-2xl">
            <InquiryDetailInspector
              key={selectedItem.id}
              item={selectedItem}
              onUpdated={handleItemUpdated}
              onCloseMobile={() => setMobileOpen(false)}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
