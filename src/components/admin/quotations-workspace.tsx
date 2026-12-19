"use client";

import {
  Calendar,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Plus,
  ReceiptText,
  Send,
  StickyNote,
  UserRound,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useState, useTransition } from "react";
import {
  createDirectQuotationAction,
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
import { INQUIRY_STATUS_LABELS, type InquiryStatus } from "@/lib/constants";
import { formatAud, formatNepalDateTime } from "@/lib/formatters";
import { cn } from "@/lib/utils";
import type { InquiryQuotation } from "@/server/db/schema/inquiry";

export type AdminQuotationItem = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  status: InquiryStatus;
  adminNotes: string | null;
  quotation: InquiryQuotation;
  bookingReference: string | null;
  createdAt: string;
  updatedAt: string;
  guestQuoteUrl: string;
};

const QUOTATION_STATUS_BADGE: Record<string, { label: string; className: string }> = {
  quoted: {
    label: "Awaiting Payment",
    className: "border-violet-200 bg-violet-50 text-violet-900",
  },
  converted: {
    label: "Paid",
    className: "border-emerald-200 bg-emerald-50 text-emerald-900",
  },
  closed: {
    label: "Closed",
    className: "border-slate-200 bg-slate-100 text-slate-700",
  },
};

function getQuotationBadge(status: InquiryStatus) {
  return (
    QUOTATION_STATUS_BADGE[status] ?? {
      label: INQUIRY_STATUS_LABELS[status] ?? status,
      className: "border-amber-200 bg-amber-50 text-amber-900",
    }
  );
}

function sanitizePhoneForWhatsApp(phone: string): string | null {
  const digits = phone.replace(/\D/g, "");
  return digits.length >= 7 ? digits : null;
}

function DirectQuotationComposer({
  onCreated,
  onCloseMobile,
}: {
  onCreated: (created: AdminQuotationItem, emailSent: boolean) => void;
  onCloseMobile?: () => void;
}) {
  const formId = useId();
  const [isPending, startTransition] = useTransition();

  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [summaryLabel, setSummaryLabel] = useState("");
  const [passengers, setPassengers] = useState("2");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [pickupLocation, setPickupLocation] = useState("Kathmandu");
  const [dropoffLocation, setDropoffLocation] = useState("Kathmandu");
  const [itemRows, setItemRows] = useState<QuotationItemDraftRow[]>(() =>
    createInitialQuotationItemRows(null),
  );
  const [notes, setNotes] = useState("");
  const [adminNotes, setAdminNotes] = useState("");
  const [error, setError] = useState<string | null>(null);

  function handleStartDateChange(value: string) {
    setStartDate(value);
    if (!endDate || (value && endDate < value)) {
      setEndDate(value);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    const trimmedName = customerName.trim();
    const trimmedEmail = customerEmail.trim();
    const trimmedPhone = customerPhone.trim();
    const trimmedSummary = summaryLabel.trim();
    const trimmedPickup = pickupLocation.trim();
    const trimmedDropoff = dropoffLocation.trim();

    if (trimmedName.length < 2) {
      setError("Enter the customer's full name (at least 2 characters).");
      return;
    }
    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      setError("Enter a valid customer email address.");
      return;
    }
    if (trimmedPhone && (trimmedPhone.length < 6 || trimmedPhone.length > 30)) {
      setError("Phone number must be between 6 and 30 characters.");
      return;
    }
    if (trimmedSummary.length < 3) {
      setError("Enter a quotation title (at least 3 characters).");
      return;
    }
    if (trimmedPickup.length < 2 || trimmedDropoff.length < 2) {
      setError("Provide both pick-up and drop-off locations.");
      return;
    }
    if (!startDate || !endDate) {
      setError("Provide both start and end dates.");
      return;
    }
    if (endDate < startDate) {
      setError("End date must be on or after start date.");
      return;
    }
    const pax = Number.parseInt(passengers, 10);
    if (!Number.isFinite(pax) || pax < 1 || pax > 60) {
      setError("Passengers must be between 1 and 60.");
      return;
    }

    const parsedItems = parseQuotationItemRows(itemRows);
    if (!parsedItems.ok) {
      setError(parsedItems.error);
      return;
    }

    setError(null);
    startTransition(async () => {
      const res = await createDirectQuotationAction({
        customerName: trimmedName,
        customerEmail: trimmedEmail,
        customerPhone: trimmedPhone || undefined,
        summaryLabel: trimmedSummary,
        pickupLocation: trimmedPickup,
        dropoffLocation: trimmedDropoff,
        startDate,
        endDate,
        passengers: pax,
        items: parsedItems.items,
        notes: notes.trim() || undefined,
        adminNotes: adminNotes.trim() || undefined,
      });

      if (!res.ok) {
        setError(res.error);
        return;
      }

      const createdItem: AdminQuotationItem = {
        id: res.data.inquiryId,
        name: trimmedName,
        email: trimmedEmail.toLowerCase(),
        phone: trimmedPhone || null,
        status: "quoted",
        adminNotes: adminNotes.trim() || null,
        quotation: res.data.quotation,
        bookingReference: null,
        createdAt: res.data.createdAt,
        updatedAt: res.data.createdAt,
        guestQuoteUrl: res.data.quotationUrl,
      };
      onCreated(createdItem, res.data.emailSent);
    });
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col divide-y divide-border bg-card">
      {/* Composer Header */}
      <div className="flex items-start justify-between gap-3 p-5">
        <div className="min-w-0">
          <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-primary">
            <ReceiptText className="h-3.5 w-3.5" aria-hidden="true" />
            Direct / Phone Quotation
          </p>
          <h2 className="mt-1 text-lg font-semibold tracking-tight text-foreground">
            Create &amp; Send Quotation
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Enter customer details, itemize the AUD invoice, and email a direct checkout link.
          </p>
        </div>
        {onCloseMobile ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onCloseMobile}
            aria-label="Close quotation composer"
            className="h-9 w-9 shrink-0 p-0 lg:hidden"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        ) : null}
      </div>

      {error ? (
        <div className="px-5 py-3">
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800"
          >
            {error}
          </div>
        </div>
      ) : null}

      {/* Section 1: Customer Info */}
      <div className="space-y-3 p-5">
        <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          <UserRound className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          1. Customer Information
        </h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label
              htmlFor={`${formId}-customer-name`}
              className="mb-1 block text-xs font-medium text-foreground/85"
            >
              Full Name <span className="text-destructive">*</span>
            </label>
            <Input
              id={`${formId}-customer-name`}
              type="text"
              required
              minLength={2}
              maxLength={120}
              disabled={isPending}
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="e.g. Sarah Mitchell"
              className="h-9 text-sm"
            />
          </div>
          <div>
            <label
              htmlFor={`${formId}-customer-email`}
              className="mb-1 block text-xs font-medium text-foreground/85"
            >
              Email Address <span className="text-destructive">*</span>
            </label>
            <Input
              id={`${formId}-customer-email`}
              type="email"
              required
              disabled={isPending}
              value={customerEmail}
              onChange={(e) => setCustomerEmail(e.target.value)}
              placeholder="sarah@example.com"
              className="h-9 text-sm"
            />
            <p className="mt-1 text-[11px] text-muted-foreground">
              Invoice quotation &amp; payment link will be emailed here.
            </p>
          </div>
          <div>
            <label
              htmlFor={`${formId}-customer-phone`}
              className="mb-1 block text-xs font-medium text-foreground/85"
            >
              Phone / WhatsApp <span className="text-muted-foreground font-normal">(optional)</span>
            </label>
            <Input
              id={`${formId}-customer-phone`}
              type="tel"
              maxLength={30}
              disabled={isPending}
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              placeholder="+61 400 000 000 or +977 98..."
              className="h-9 text-sm tabular-nums"
            />
          </div>
        </div>
      </div>

      {/* Section 2: Trip & Service Details */}
      <div className="space-y-3 p-5">
        <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          <MapPin className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          2. Trip &amp; Service Details
        </h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2 grid gap-3 sm:grid-cols-[1fr_120px]">
            <div>
              <label
                htmlFor={`${formId}-summary`}
                className="mb-1 block text-xs font-medium text-foreground/85"
              >
                Quotation Title <span className="text-destructive">*</span>
              </label>
              <Input
                id={`${formId}-summary`}
                type="text"
                required
                minLength={3}
                maxLength={160}
                disabled={isPending}
                value={summaryLabel}
                onChange={(e) => setSummaryLabel(e.target.value)}
                placeholder="e.g. Private 4WD Kathmandu → Pokhara"
                className="h-9 text-sm"
              />
            </div>
            <div>
              <label
                htmlFor={`${formId}-passengers`}
                className="mb-1 block text-xs font-medium text-foreground/85"
              >
                Passengers <span className="text-destructive">*</span>
              </label>
              <Input
                id={`${formId}-passengers`}
                type="number"
                min={1}
                max={60}
                required
                disabled={isPending}
                value={passengers}
                onChange={(e) => setPassengers(e.target.value)}
                className="h-9 text-sm tabular-nums"
              />
            </div>
          </div>
          <div>
            <label
              htmlFor={`${formId}-start-date`}
              className="mb-1 block text-xs font-medium text-foreground/85"
            >
              Start Date <span className="text-destructive">*</span>
            </label>
            <Input
              id={`${formId}-start-date`}
              type="date"
              required
              disabled={isPending}
              value={startDate}
              onChange={(e) => handleStartDateChange(e.target.value)}
              className="h-9 text-sm tabular-nums"
            />
          </div>
          <div>
            <label
              htmlFor={`${formId}-end-date`}
              className="mb-1 block text-xs font-medium text-foreground/85"
            >
              End Date <span className="text-destructive">*</span>
            </label>
            <Input
              id={`${formId}-end-date`}
              type="date"
              required
              min={startDate || undefined}
              disabled={isPending}
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="h-9 text-sm tabular-nums"
            />
          </div>
          <div>
            <label
              htmlFor={`${formId}-pickup`}
              className="mb-1 block text-xs font-medium text-foreground/85"
            >
              Pick-up Location <span className="text-destructive">*</span>
            </label>
            <Input
              id={`${formId}-pickup`}
              type="text"
              required
              minLength={2}
              maxLength={180}
              disabled={isPending}
              value={pickupLocation}
              onChange={(e) => setPickupLocation(e.target.value)}
              className="h-9 text-sm"
            />
          </div>
          <div>
            <label
              htmlFor={`${formId}-dropoff`}
              className="mb-1 block text-xs font-medium text-foreground/85"
            >
              Drop-off Location <span className="text-destructive">*</span>
            </label>
            <Input
              id={`${formId}-dropoff`}
              type="text"
              required
              minLength={2}
              maxLength={180}
              disabled={isPending}
              value={dropoffLocation}
              onChange={(e) => setDropoffLocation(e.target.value)}
              className="h-9 text-sm"
            />
          </div>
        </div>
      </div>

      {/* Section 3: Invoice Line Items */}
      <div className="space-y-3 p-5">
        <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          <ReceiptText className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          3. Invoice Line Items (AUD)
        </h3>
        <QuotationItemsField rows={itemRows} onChange={setItemRows} disabled={isPending} />
      </div>

      {/* Section 4: Notes */}
      <div className="space-y-3 p-5">
        <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          <StickyNote className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
          4. Notes &amp; Inclusions
        </h3>
        <div>
          <label
            htmlFor={`${formId}-notes`}
            className="mb-1 block text-xs font-medium text-foreground/85"
          >
            Inclusions &amp; Customer Notes{" "}
            <span className="font-normal text-muted-foreground">(shown on invoice &amp; email)</span>
          </label>
          <textarea
            id={`${formId}-notes`}
            rows={2}
            maxLength={1500}
            disabled={isPending}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g. Private 4WD with licensed English-speaking driver, fuel, and road tolls included."
            className="w-full rounded-lg border border-input bg-card px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>
        <div>
          <label
            htmlFor={`${formId}-admin-notes`}
            className="mb-1 block text-xs font-medium text-foreground/85"
          >
            Internal Staff Notes{" "}
            <span className="font-normal text-muted-foreground">(staff only, optional)</span>
          </label>
          <textarea
            id={`${formId}-admin-notes`}
            rows={2}
            maxLength={2000}
            disabled={isPending}
            value={adminNotes}
            onChange={(e) => setAdminNotes(e.target.value)}
            placeholder="e.g. Phone call with customer — requested early 8 AM hotel pickup."
            className="w-full rounded-lg border border-input bg-card px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <Button type="submit" disabled={isPending} className="h-10 gap-2 px-5 text-sm font-medium">
            <Send className="h-4 w-4" aria-hidden="true" />
            {isPending ? "Creating & sending..." : "Create & Send Quotation"}
          </Button>
        </div>
      </div>
    </form>
  );
}

function QuotationDetailInspector({
  item,
  justCreated,
  onUpdated,
  onCloseMobile,
}: {
  item: AdminQuotationItem;
  justCreated: { emailSent: boolean } | null;
  onUpdated: (next: AdminQuotationItem) => void;
  onCloseMobile?: () => void;
}) {
  const formId = useId();
  const [isPending, startTransition] = useTransition();

  const [editing, setEditing] = useState(false);
  const [itemRows, setItemRows] = useState<QuotationItemDraftRow[]>(() =>
    createInitialQuotationItemRows(item.quotation),
  );
  const [summaryLabel, setSummaryLabel] = useState(item.quotation.summaryLabel);
  const [pickupLocation, setPickupLocation] = useState(item.quotation.pickupLocation);
  const [dropoffLocation, setDropoffLocation] = useState(item.quotation.dropoffLocation);
  const [startDate, setStartDate] = useState(item.quotation.startDate);
  const [endDate, setEndDate] = useState(item.quotation.endDate);
  const [passengers, setPassengers] = useState(String(item.quotation.passengers));
  const [quoteNotes, setQuoteNotes] = useState(item.quotation.notes ?? "");

  const [notesDraft, setNotesDraft] = useState(item.adminNotes ?? "");
  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "ok" | "warn" | "error"; text: string } | null>(
    () =>
      justCreated
        ? justCreated.emailSent
          ? {
              kind: "ok",
              text: "Quotation created and emailed to customer. You can also copy or share the payment link below.",
            }
          : {
              kind: "warn",
              text: "Quotation saved, but the email could not be sent automatically. Copy the link or send it via WhatsApp below.",
            }
        : null,
  );

  const badge = getQuotationBadge(item.status);
  const isPaid = item.status === "converted" || Boolean(item.bookingReference);
  const whatsappDigits = item.phone ? sanitizePhoneForWhatsApp(item.phone) : null;
  const emailSubject = encodeURIComponent(
    `Your Quotation: ${item.quotation.summaryLabel} — Himalayan Wheels`,
  );
  const whatsappText = encodeURIComponent(
    `Hi ${item.name}, your Himalaya Wheels quotation (${formatAud(item.quotation.amountCents)}) is ready. View details and check out here: ${item.guestQuoteUrl}`,
  );

  function handleToggleEdit() {
    setFeedback(null);
    if (!editing) {
      setItemRows(createInitialQuotationItemRows(item.quotation));
      setSummaryLabel(item.quotation.summaryLabel);
      setPickupLocation(item.quotation.pickupLocation);
      setDropoffLocation(item.quotation.dropoffLocation);
      setStartDate(item.quotation.startDate);
      setEndDate(item.quotation.endDate);
      setPassengers(String(item.quotation.passengers));
      setQuoteNotes(item.quotation.notes ?? "");
    }
    setEditing((prev) => !prev);
  }

  function handleStatusChange(next: "quoted" | "closed") {
    setFeedback(null);
    startTransition(async () => {
      const res = await updateInquiryStatusAction({ inquiryId: item.id, status: next });
      if (!res.ok) {
        setFeedback({ kind: "error", text: res.error });
        return;
      }
      onUpdated({ ...item, status: next });
      setFeedback({
        kind: "ok",
        text:
          next === "closed"
            ? "Quotation closed. Online payment is now disabled."
            : "Quotation reopened for online payment.",
      });
    });
  }

  function handleUpdateQuotation(e: React.FormEvent) {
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
        summaryLabel: summaryLabel.trim() || item.quotation.summaryLabel,
        notes: quoteNotes.trim() || undefined,
      });
      if (!res.ok) {
        setFeedback({ kind: "error", text: res.error });
        return;
      }
      onUpdated({
        ...item,
        status: "quoted",
        quotation: res.data.quotation,
        updatedAt: res.data.quotation.quotedAt,
      });
      setItemRows(createInitialQuotationItemRows(res.data.quotation));
      setEditing(false);
      setFeedback({ kind: "ok", text: "Quotation updated and re-emailed to customer." });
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
      setFeedback({ kind: "ok", text: "Internal staff notes saved." });
    });
  }

  async function handleCopyLink() {
    try {
      await navigator.clipboard.writeText(item.guestQuoteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setFeedback({ kind: "error", text: "Could not copy link automatically." });
    }
  }

  return (
    <div className="flex flex-col divide-y divide-border bg-card">
      {/* Header: Customer + Status + Quick Actions */}
      <div className="space-y-4 p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={cn(
                  "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium",
                  badge.className,
                )}
              >
                {badge.label}
              </span>
              {item.bookingReference ? (
                <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-900">
                  {item.bookingReference}
                </span>
              ) : null}
              <span className="text-xs text-muted-foreground tabular-nums">
                Quoted {formatNepalDateTime(new Date(item.quotation.quotedAt))}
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
            {!isPaid ? (
              <select
                aria-label="Quotation status"
                value={item.status === "closed" ? "closed" : "quoted"}
                disabled={isPending}
                onChange={(e) => handleStatusChange(e.target.value as "quoted" | "closed")}
                className="h-9 rounded-lg border border-input bg-card px-2.5 text-xs font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="quoted">Awaiting Payment</option>
                <option value="closed">Closed</option>
              </select>
            ) : null}
            {onCloseMobile ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={onCloseMobile}
                aria-label="Close quotation details"
                className="h-9 w-9 p-0 lg:hidden"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </Button>
            ) : null}
          </div>
        </div>

        {/* Share & Contact Actions */}
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={handleCopyLink}
            className="h-9 gap-1.5 bg-white text-xs"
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
          <a
            href={item.guestQuoteUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-border bg-secondary/40 px-3 text-xs font-medium text-foreground transition-colors hover:bg-secondary"
          >
            <ExternalLink className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
            Open preview
          </a>
          {whatsappDigits ? (
            <a
              href={`https://wa.me/${whatsappDigits}?text=${whatsappText}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-xs font-medium text-emerald-800 transition-colors hover:bg-emerald-100"
            >
              <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
              Send on WhatsApp
            </a>
          ) : null}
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
        </div>

        {feedback ? (
          <div
            role="status"
            className={cn(
              "rounded-lg border px-3 py-2 text-xs font-medium",
              feedback.kind === "error"
                ? "border-red-200 bg-red-50 text-red-800"
                : feedback.kind === "warn"
                  ? "border-amber-200 bg-amber-50 text-amber-900"
                  : "border-emerald-200 bg-emerald-50 text-emerald-900",
            )}
          >
            {feedback.text}
          </div>
        ) : null}

        {isPaid ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/90 px-4 py-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-950">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
              <span>
                Paid &amp; Converted
                {item.bookingReference ? ` · Booking ${item.bookingReference}` : ""}
              </span>
            </div>
            {item.bookingReference ? (
              <Button asChild size="sm" variant="outline" className="h-8 bg-white text-xs">
                <Link href={`/admin/bookings?q=${encodeURIComponent(item.bookingReference)}`}>
                  View Booking
                </Link>
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>

      {/* Quotation Invoice Breakdown / Inline Editor */}
      <div className="space-y-3.5 p-5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            <ReceiptText className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            Quotation Invoice
          </h3>
          {!isPaid ? (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={handleToggleEdit}
              className="h-7 px-2 text-xs"
            >
              {editing ? "Cancel edit" : "Edit & resend quotation"}
            </Button>
          ) : null}
        </div>

        {!editing ? (
          <div className="space-y-3.5 rounded-xl border border-border bg-secondary/25 p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-sm font-semibold text-foreground">{item.quotation.summaryLabel}</p>
              <p className="text-lg font-bold text-foreground tabular-nums">
                {formatAud(item.quotation.amountCents)}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1 break-words text-foreground/90">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                {item.quotation.pickupLocation} → {item.quotation.dropoffLocation}
              </span>
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                {item.quotation.startDate}
                {item.quotation.endDate !== item.quotation.startDate
                  ? ` to ${item.quotation.endDate}`
                  : ""}
              </span>
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                {item.quotation.passengers}{" "}
                {item.quotation.passengers === 1 ? "passenger" : "passengers"}
              </span>
            </div>

            {item.quotation.items && item.quotation.items.length > 0 ? (
              <div className="overflow-hidden rounded-lg border border-border bg-card">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-border bg-secondary/40 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      <th scope="col" className="px-3 py-2">
                        Item / Description
                      </th>
                      <th scope="col" className="px-3 py-2 text-right">
                        Amount (AUD)
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/70">
                    {item.quotation.items.map((line, index) => (
                      <tr key={`${line.name}-${index}`}>
                        <td className="break-words px-3 py-2.5 text-foreground">{line.name}</td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-right font-medium text-foreground tabular-nums">
                          {formatAud(line.priceCents)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t border-border bg-secondary/30 font-semibold text-foreground">
                      <th scope="row" className="px-3 py-2.5 text-left text-xs font-semibold">
                        Total (AUD)
                      </th>
                      <td className="whitespace-nowrap px-3 py-2.5 text-right text-sm font-bold tabular-nums">
                        {formatAud(item.quotation.amountCents)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            ) : null}

            {item.quotation.notes ? (
              <div className="space-y-1">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Inclusions &amp; Customer Notes
                </p>
                <p className="whitespace-pre-line break-words rounded-lg border border-border/70 bg-card p-2.5 text-xs text-foreground/90">
                  {item.quotation.notes}
                </p>
              </div>
            ) : null}
          </div>
        ) : (
          <form
            onSubmit={handleUpdateQuotation}
            className="space-y-3 rounded-xl border border-border bg-secondary/25 p-4"
          >
            <QuotationItemsField rows={itemRows} onChange={setItemRows} disabled={isPending} />

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2 grid gap-3 sm:grid-cols-[1fr_110px]">
                <div>
                  <label
                    htmlFor={`${formId}-edit-summary`}
                    className="mb-1 block text-xs font-medium text-foreground/80"
                  >
                    Quotation title
                  </label>
                  <Input
                    id={`${formId}-edit-summary`}
                    type="text"
                    required
                    value={summaryLabel}
                    onChange={(e) => setSummaryLabel(e.target.value)}
                    className="h-9 text-sm"
                  />
                </div>
                <div>
                  <label
                    htmlFor={`${formId}-edit-passengers`}
                    className="mb-1 block text-xs font-medium text-foreground/80"
                  >
                    Passengers
                  </label>
                  <Input
                    id={`${formId}-edit-passengers`}
                    type="number"
                    min={1}
                    max={60}
                    required
                    value={passengers}
                    onChange={(e) => setPassengers(e.target.value)}
                    className="h-9 text-sm tabular-nums"
                  />
                </div>
              </div>
              <div>
                <label
                  htmlFor={`${formId}-edit-start`}
                  className="mb-1 block text-xs font-medium text-foreground/80"
                >
                  Start date
                </label>
                <Input
                  id={`${formId}-edit-start`}
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="h-9 text-sm tabular-nums"
                />
              </div>
              <div>
                <label
                  htmlFor={`${formId}-edit-end`}
                  className="mb-1 block text-xs font-medium text-foreground/80"
                >
                  End date
                </label>
                <Input
                  id={`${formId}-edit-end`}
                  type="date"
                  required
                  min={startDate || undefined}
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="h-9 text-sm tabular-nums"
                />
              </div>
              <div>
                <label
                  htmlFor={`${formId}-edit-pickup`}
                  className="mb-1 block text-xs font-medium text-foreground/80"
                >
                  Pick-up location
                </label>
                <Input
                  id={`${formId}-edit-pickup`}
                  type="text"
                  required
                  value={pickupLocation}
                  onChange={(e) => setPickupLocation(e.target.value)}
                  className="h-9 text-sm"
                />
              </div>
              <div>
                <label
                  htmlFor={`${formId}-edit-dropoff`}
                  className="mb-1 block text-xs font-medium text-foreground/80"
                >
                  Drop-off location
                </label>
                <Input
                  id={`${formId}-edit-dropoff`}
                  type="text"
                  required
                  value={dropoffLocation}
                  onChange={(e) => setDropoffLocation(e.target.value)}
                  className="h-9 text-sm"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor={`${formId}-edit-notes`}
                className="mb-1 block text-xs font-medium text-foreground/80"
              >
                Inclusions &amp; customer notes (shown on quotation)
              </label>
              <textarea
                id={`${formId}-edit-notes`}
                rows={2}
                value={quoteNotes}
                onChange={(e) => setQuoteNotes(e.target.value)}
                placeholder="e.g. Private 4WD with licensed driver, fuel, and road tolls included."
                className="w-full rounded-lg border border-input bg-card px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={isPending}
                onClick={handleToggleEdit}
                className="h-9 text-xs"
              >
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={isPending} className="h-9 px-4 text-xs">
                {isPending ? "Updating..." : "Update & resend quotation"}
              </Button>
            </div>
          </form>
        )}
      </div>

      {/* Internal Staff Notes */}
      <div className="space-y-2.5 p-5">
        <label
          htmlFor={`quote-admin-notes-${item.id}`}
          className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground"
        >
          <StickyNote className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
          Internal Staff Notes
        </label>
        <textarea
          id={`quote-admin-notes-${item.id}`}
          rows={3}
          value={notesDraft}
          onChange={(e) => setNotesDraft(e.target.value)}
          placeholder="Record phone call context, driver assignment, or follow-up notes..."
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

export function QuotationsWorkspace({
  initialItems,
  totalCount,
  page,
  pageSize,
  totalPages,
  prevPageHref,
  nextPageHref,
}: {
  initialItems: AdminQuotationItem[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
  prevPageHref: string | null;
  nextPageHref: string | null;
}) {
  const [items, setItems] = useState<AdminQuotationItem[]>(initialItems);
  const [selectedId, setSelectedId] = useState<string | null>(initialItems[0]?.id ?? null);
  const [composerKey, setComposerKey] = useState(0);
  const [justCreated, setJustCreated] = useState<{ id: string; emailSent: boolean } | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);

  const [syncedInitialItems, setSyncedInitialItems] = useState(initialItems);
  if (syncedInitialItems !== initialItems) {
    setSyncedInitialItems(initialItems);
    setItems(initialItems);
    setSelectedId(initialItems[0]?.id ?? null);
    setJustCreated(null);
    setMobileOpen(false);
  }

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen]);

  const selectedItem = selectedId ? (items.find((i) => i.id === selectedId) ?? null) : null;
  const isComposing = selectedItem === null;

  function handleOpenComposer() {
    setSelectedId(null);
    setJustCreated(null);
    setComposerKey((k) => k + 1);
    setMobileOpen(true);
  }

  function handleCreated(created: AdminQuotationItem, emailSent: boolean) {
    setItems((prev) => [created, ...prev]);
    setSelectedId(created.id);
    setJustCreated({ id: created.id, emailSent });
    setMobileOpen(true);
  }

  function handleItemUpdated(updated: AdminQuotationItem) {
    setItems((prev) => prev.map((it) => (it.id === updated.id ? updated : it)));
  }

  const effectiveTotal = Math.max(totalCount, items.length);
  const rangeStart = effectiveTotal === 0 ? 0 : (page - 1) * pageSize + 1;
  const rangeEnd = Math.min(rangeStart + items.length - 1, effectiveTotal);

  const rightPaneContent = isComposing ? (
    <DirectQuotationComposer
      key={`composer-${composerKey}`}
      onCreated={handleCreated}
    />
  ) : (
    <QuotationDetailInspector
      key={selectedItem.id}
      item={selectedItem}
      justCreated={
        justCreated && justCreated.id === selectedItem.id
          ? { emailSent: justCreated.emailSent }
          : null
      }
      onUpdated={handleItemUpdated}
    />
  );

  return (
    <div className="lg:grid lg:h-[calc(100dvh-17.5rem)] lg:min-h-[560px] lg:grid-cols-12 lg:overflow-hidden lg:rounded-2xl lg:bg-white lg:shadow-[0_1px_2px_rgba(15,23,42,0.04)] lg:ring-1 lg:ring-black/[0.06]">
      {/* Left: New Quotation CTA + Sent Quotations List */}
      <div className="flex flex-col space-y-3 lg:col-span-5 lg:h-full lg:min-h-0 lg:space-y-0 lg:border-r lg:border-black/[0.06]">
        <div className="flex shrink-0 items-center justify-between gap-2 rounded-2xl bg-white p-3 shadow-[0_1px_2px_rgba(15,23,42,0.04)] ring-1 ring-black/[0.06] lg:rounded-none lg:border-b lg:border-black/[0.06] lg:bg-[#f8f9fb] lg:shadow-none lg:ring-0">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-foreground">Sent Quotations</p>
            <p className="text-[11px] text-muted-foreground">
              Select a quote or create a new phone invoice
            </p>
          </div>
          <Button
            type="button"
            size="sm"
            onClick={handleOpenComposer}
            className="h-9 shrink-0 gap-1.5 px-3 text-xs font-medium"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            New Quotation
          </Button>
        </div>

        {items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center rounded-2xl bg-white px-6 py-14 text-center shadow-[0_1px_2px_rgba(15,23,42,0.04)] ring-1 ring-black/[0.06] lg:rounded-none lg:shadow-none lg:ring-0">
            <ReceiptText className="h-8 w-8 text-muted-foreground/50" aria-hidden="true" />
            <p className="mt-3 text-sm font-semibold text-foreground">No quotations in this view</p>
            <p className="mt-1 max-w-xs text-xs text-muted-foreground">
              Create a new itemized quotation for a phone or direct customer, or clear your active
              filter.
            </p>
            <Button
              type="button"
              size="sm"
              onClick={handleOpenComposer}
              className="mt-4 h-9 gap-1.5 text-xs lg:hidden"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              New Quotation
            </Button>
          </div>
        ) : (
          <div
            role="listbox"
            aria-label="Sent quotations list"
            className="divide-y divide-black/[0.05] overflow-hidden rounded-2xl bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] ring-1 ring-black/[0.06] lg:flex-1 lg:overflow-y-auto lg:rounded-none lg:shadow-none lg:ring-0"
          >
            {items.map((item) => {
              const isSelected = selectedItem?.id === item.id;
              const badge = getQuotationBadge(item.status);
              const itemCount = item.quotation.items?.length ?? 0;

              return (
                <button
                  key={item.id}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    setSelectedId(item.id);
                    if (justCreated?.id !== item.id) setJustCreated(null);
                    setMobileOpen(true);
                  }}
                  className={cn(
                    "group relative flex w-full cursor-pointer flex-col gap-1.5 px-4 py-3.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                    isSelected ? "bg-primary/[0.06]" : "bg-card hover:bg-secondary/50",
                  )}
                >
                  {isSelected ? (
                    <span
                      aria-hidden="true"
                      className="absolute inset-y-0 left-0 w-1 bg-primary"
                    />
                  ) : null}

                  {/* Row 1: Customer Name + Total AUD */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-semibold text-foreground">
                      {item.name}
                    </span>
                    <span className="shrink-0 text-sm font-bold text-foreground tabular-nums">
                      {formatAud(item.quotation.amountCents)}
                    </span>
                  </div>

                  {/* Row 2: Quotation title + item count */}
                  <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                    <span className="truncate">{item.quotation.summaryLabel}</span>
                    {itemCount > 0 ? (
                      <span className="shrink-0 text-[11px] tabular-nums">
                        {itemCount} {itemCount === 1 ? "item" : "items"}
                      </span>
                    ) : null}
                  </div>

                  {/* Row 3: Email / phone */}
                  <p className="truncate text-[11px] text-muted-foreground">
                    {item.email}
                    {item.phone ? ` · ${item.phone}` : ""}
                  </p>

                  {/* Row 4: Status badge + booking ref + date */}
                  <div className="flex flex-wrap items-center justify-between gap-1.5 pt-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={cn(
                          "inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium",
                          badge.className,
                        )}
                      >
                        {badge.label}
                      </span>
                      {item.bookingReference ? (
                        <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-900">
                          {item.bookingReference}
                        </span>
                      ) : null}
                    </div>
                    <span className="text-[11px] text-muted-foreground tabular-nums">
                      {formatNepalDateTime(new Date(item.quotation.quotedAt))}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {/* Pagination bar */}
        <div className="flex shrink-0 items-center justify-between rounded-2xl bg-white px-4 py-2.5 text-xs text-muted-foreground shadow-[0_1px_2px_rgba(15,23,42,0.04)] ring-1 ring-black/[0.06] lg:rounded-none lg:border-t lg:border-black/[0.05] lg:bg-[#f8f9fb] lg:shadow-none lg:ring-0">
          <span className="tabular-nums">
            Showing{" "}
            <strong className="font-semibold text-foreground">
              {rangeStart}–{rangeEnd}
            </strong>{" "}
            of <strong className="font-semibold text-foreground">{effectiveTotal}</strong>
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

      {/* Right: Independent scrollable Composer / Detail Inspector (Desktop) */}
      <div className="hidden lg:col-span-7 lg:block lg:h-full lg:min-h-0 lg:overflow-y-auto">
        {rightPaneContent}
      </div>

      {/* Mobile / Tablet Slide-over Drawer */}
      {mobileOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={isComposing ? "New quotation composer" : "Quotation details"}
          className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-[2px] lg:hidden"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileOpen(false);
          }}
        >
          <div className="h-full w-full max-w-lg overflow-y-auto bg-card shadow-2xl">
            {isComposing ? (
              <DirectQuotationComposer
                key={`mobile-composer-${composerKey}`}
                onCreated={handleCreated}
                onCloseMobile={() => setMobileOpen(false)}
              />
            ) : (
              <QuotationDetailInspector
                key={`mobile-${selectedItem.id}`}
                item={selectedItem}
                justCreated={
                  justCreated && justCreated.id === selectedItem.id
                    ? { emailSent: justCreated.emailSent }
                    : null
                }
                onUpdated={handleItemUpdated}
                onCloseMobile={() => setMobileOpen(false)}
              />
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
