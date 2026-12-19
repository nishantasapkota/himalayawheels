"use client";

import { Check, Copy, FileText, Mail, MessageCircle, Phone, StickyNote } from "lucide-react";
import { useId, useState, useTransition } from "react";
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
} from "@/lib/constants";
import { formatAud } from "@/lib/formatters";
import type { InquiryQuotation } from "@/server/db/schema";

export interface InquiryQuoteDefaults {
  pickupLocation?: string;
  dropoffLocation?: string;
  startDate?: string;
  endDate?: string;
  passengers?: number;
  summaryLabel?: string;
}

function sanitizePhoneForWhatsApp(phone: string): string | null {
  const digits = phone.replace(/\D/g, "");
  return digits.length >= 7 ? digits : null;
}

const QUOTE_ELIGIBLE_TYPES: ReadonlySet<InquiryType> = new Set([
  "vehicle_rental",
  "flight_inquiry",
  "custom_trip",
  "quote",
]);

export function InquiryRowActions({
  inquiryId,
  currentStatus,
  inquiryType,
  customerName,
  customerEmail,
  customerPhone,
  initialAdminNotes,
  existingQuotation,
  appUrl,
  quoteDefaults,
}: {
  inquiryId: string;
  currentStatus: InquiryStatus;
  inquiryType: InquiryType;
  customerName: string;
  customerEmail: string;
  customerPhone?: string | null;
  initialAdminNotes?: string | null;
  existingQuotation?: InquiryQuotation | null;
  appUrl: string;
  quoteDefaults?: InquiryQuoteDefaults;
}) {
  const [isPending, startTransition] = useTransition();
  const formId = useId();
  const [status, setStatus] = useState<InquiryStatus>(currentStatus);
  const [savedNotes, setSavedNotes] = useState<string>(initialAdminNotes ?? "");
  const [notesDraft, setNotesDraft] = useState<string>(initialAdminNotes ?? "");
  const [notesOpen, setNotesOpen] = useState(false);

  const [savedQuotation, setSavedQuotation] = useState<InquiryQuotation | null>(
    existingQuotation ?? null,
  );
  const [quoteOpen, setQuoteOpen] = useState(false);
  const [itemRows, setItemRows] = useState<QuotationItemDraftRow[]>(() =>
    createInitialQuotationItemRows(existingQuotation ?? null),
  );
  const [startDate, setStartDate] = useState(
    existingQuotation?.startDate ?? quoteDefaults?.startDate ?? "",
  );
  const [endDate, setEndDate] = useState(
    existingQuotation?.endDate ?? quoteDefaults?.endDate ?? quoteDefaults?.startDate ?? "",
  );
  const [pickupLocation, setPickupLocation] = useState(
    existingQuotation?.pickupLocation ?? quoteDefaults?.pickupLocation ?? "Kathmandu",
  );
  const [dropoffLocation, setDropoffLocation] = useState(
    existingQuotation?.dropoffLocation ??
      quoteDefaults?.dropoffLocation ??
      quoteDefaults?.pickupLocation ??
      "Kathmandu",
  );
  const [passengers, setPassengers] = useState(
    String(existingQuotation?.passengers ?? quoteDefaults?.passengers ?? 2),
  );
  const [summaryLabel, setSummaryLabel] = useState(
    existingQuotation?.summaryLabel ??
      quoteDefaults?.summaryLabel ??
      `Agreed ${INQUIRY_TYPE_LABELS[inquiryType]} Quote`,
  );
  const [quoteNotes, setQuoteNotes] = useState(existingQuotation?.notes ?? "");

  const [quoteUrl, setQuoteUrl] = useState<string | null>(
    existingQuotation ? `${appUrl.replace(/\/$/, "")}/account/inquiries/${inquiryId}` : null,
  );
  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const typeLabel = INQUIRY_TYPE_LABELS[inquiryType] ?? inquiryType.replaceAll("_", " ");
  const whatsappDigits = customerPhone ? sanitizePhoneForWhatsApp(customerPhone) : null;
  const emailSubject = encodeURIComponent(`Re: Your ${typeLabel} Enquiry — Himalayan Wheels`);
  const whatsappText = encodeURIComponent(
    `Hi ${customerName}, this is Himalayan Wheels following up on your ${typeLabel.toLowerCase()} enquiry.`,
  );

  function handleStatusChange(next: InquiryStatus) {
    setStatus(next);
    setFeedback(null);
    startTransition(async () => {
      const res = await updateInquiryStatusAction({ inquiryId, status: next });
      setFeedback(
        res.ok
          ? { kind: "ok", text: `Status set to ${INQUIRY_STATUS_LABELS[next]}.` }
          : { kind: "error", text: res.error },
      );
    });
  }

  function handleSaveNotes() {
    setFeedback(null);
    startTransition(async () => {
      const res = await updateInquiryNotesAction({
        inquiryId,
        adminNotes: notesDraft.trim(),
      });
      if (!res.ok) {
        setFeedback({ kind: "error", text: res.error });
        return;
      }
      setSavedNotes(notesDraft.trim());
      setNotesOpen(false);
      setFeedback({ kind: "ok", text: "Follow-up notes saved." });
    });
  }

  function handleCreateQuoteLink(e: React.FormEvent) {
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
        inquiryId,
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
      setQuoteUrl(res.data.quotationUrl);
      setSavedQuotation(res.data.quotation);
      setItemRows(createInitialQuotationItemRows(res.data.quotation));
      setStatus("quoted");
      setQuoteOpen(false);
      setFeedback({
        kind: "ok",
        text: "Quotation saved & emailed. Customer can review and pay in their profile.",
      });
    });
  }

  async function handleCopyQuoteUrl() {
    if (!quoteUrl) return;
    try {
      await navigator.clipboard.writeText(quoteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setFeedback({ kind: "error", text: "Could not copy link automatically." });
    }
  }

  return (
    <div className="flex flex-col items-end gap-2 text-left">
      <div className="flex flex-wrap items-center justify-end gap-2">
        <select
          aria-label="Inquiry status"
          value={status}
          disabled={isPending}
          onChange={(e) => handleStatusChange(e.target.value as InquiryStatus)}
          className="h-9 rounded-md border border-input bg-card px-2.5 text-xs font-medium text-foreground"
        >
          {INQUIRY_STATUSES.map((s) => (
            <option key={s} value={s}>
              {INQUIRY_STATUS_LABELS[s]}
            </option>
          ))}
        </select>

        <Button
          type="button"
          size="sm"
          variant={notesOpen ? "default" : "outline"}
          disabled={isPending}
          onClick={() => {
            setNotesDraft(savedNotes);
            setNotesOpen((prev) => !prev);
            setQuoteOpen(false);
          }}
          className="h-9 gap-1.5 text-xs"
        >
          <StickyNote className="h-3.5 w-3.5" aria-hidden="true" />
          {savedNotes ? "Edit notes" : "Add notes"}
        </Button>

        {QUOTE_ELIGIBLE_TYPES.has(inquiryType) ? (
          <Button
            type="button"
            size="sm"
            variant={quoteOpen ? "default" : "secondary"}
            disabled={isPending}
            onClick={() => {
              if (!quoteOpen) {
                setItemRows(createInitialQuotationItemRows(savedQuotation));
              }
              setQuoteOpen((prev) => !prev);
              setNotesOpen(false);
            }}
            className="h-9 gap-1.5 text-xs"
          >
            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
            {savedQuotation ? "Update quotation" : "Send quotation"}
          </Button>
        ) : null}
      </div>

      {/* Quick follow-up contact links */}
      <div className="flex flex-wrap items-center justify-end gap-1.5">
        <a
          href={`mailto:${customerEmail}?subject=${emailSubject}`}
          className="inline-flex items-center gap-1 rounded-md border border-border bg-secondary/40 px-2 py-1 text-xs font-medium text-foreground transition-colors hover:bg-secondary"
        >
          <Mail className="h-3 w-3 text-muted-foreground" aria-hidden="true" />
          Email
        </a>
        {customerPhone ? (
          <a
            href={`tel:${customerPhone}`}
            className="inline-flex items-center gap-1 rounded-md border border-border bg-secondary/40 px-2 py-1 text-xs font-medium text-foreground transition-colors hover:bg-secondary"
          >
            <Phone className="h-3 w-3 text-muted-foreground" aria-hidden="true" />
            Call
          </a>
        ) : null}
        {whatsappDigits ? (
          <a
            href={`https://wa.me/${whatsappDigits}?text=${whatsappText}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-800 transition-colors hover:bg-emerald-100"
          >
            <MessageCircle className="h-3 w-3" aria-hidden="true" />
            WhatsApp
          </a>
        ) : null}
      </div>

      {/* Saved follow-up notes preview */}
      {savedNotes && !notesOpen ? (
        <div className="w-full max-w-xs rounded-lg border border-amber-200/80 bg-amber-50/70 px-3 py-2 text-xs text-amber-950">
          <p className="font-semibold text-amber-900">Admin follow-up notes</p>
          <p className="mt-0.5 whitespace-pre-line break-words leading-relaxed">{savedNotes}</p>
        </div>
      ) : null}

      {/* Inline follow-up notes editor */}
      {notesOpen ? (
        <div className="w-full max-w-xs space-y-2 rounded-lg border border-border bg-secondary/30 p-3">
          <label
            htmlFor={`notes-${inquiryId}`}
            className="block text-xs font-semibold text-foreground"
          >
            Internal follow-up notes
          </label>
          <textarea
            id={`notes-${inquiryId}`}
            rows={3}
            value={notesDraft}
            onChange={(e) => setNotesDraft(e.target.value)}
            placeholder="Record call summary, quoted price, driver availability, or next follow-up..."
            className="w-full rounded-md border border-input bg-card px-2.5 py-2 text-xs text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={isPending}
              onClick={() => setNotesOpen(false)}
              className="h-8 text-xs"
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={isPending}
              onClick={handleSaveNotes}
              className="h-8 text-xs"
            >
              {isPending ? "Saving..." : "Save notes"}
            </Button>
          </div>
        </div>
      ) : null}

      {/* Inline quotation form */}
      {quoteOpen ? (
        <form
          onSubmit={handleCreateQuoteLink}
          className="w-full max-w-md space-y-2.5 rounded-lg border border-border bg-secondary/30 p-3"
        >
          <p className="text-xs font-semibold text-foreground">Send Quotation (AUD)</p>

          <QuotationItemsField
            rows={itemRows}
            onChange={setItemRows}
            disabled={isPending}
            compact
          />

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label
                htmlFor={`${formId}-start`}
                className="mb-1 block text-[11px] font-medium text-muted-foreground"
              >
                Start date
              </label>
              <Input
                id={`${formId}-start`}
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="h-8 text-xs tabular-nums"
              />
            </div>
            <div>
              <label
                htmlFor={`${formId}-end`}
                className="mb-1 block text-[11px] font-medium text-muted-foreground"
              >
                End date
              </label>
              <Input
                id={`${formId}-end`}
                type="date"
                required
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="h-8 text-xs tabular-nums"
              />
            </div>
          </div>
          <div className="grid grid-cols-[1fr_96px] gap-2">
            <div>
              <label
                htmlFor={`${formId}-label`}
                className="mb-1 block text-[11px] font-medium text-muted-foreground"
              >
                Quote label
              </label>
              <Input
                id={`${formId}-label`}
                type="text"
                required
                value={summaryLabel}
                onChange={(e) => setSummaryLabel(e.target.value)}
                className="h-8 text-xs"
              />
            </div>
            <div>
              <label
                htmlFor={`${formId}-passengers`}
                className="mb-1 block text-[11px] font-medium text-muted-foreground"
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
                className="h-8 text-xs tabular-nums"
              />
            </div>
          </div>
          <div>
            <label
              htmlFor={`${formId}-pickup`}
              className="mb-1 block text-[11px] font-medium text-muted-foreground"
            >
              Pickup location
            </label>
            <Input
              id={`${formId}-pickup`}
              type="text"
              required
              value={pickupLocation}
              onChange={(e) => setPickupLocation(e.target.value)}
              className="h-8 text-xs"
            />
          </div>
          <div>
            <label
              htmlFor={`${formId}-dropoff`}
              className="mb-1 block text-[11px] font-medium text-muted-foreground"
            >
              Drop-off location
            </label>
            <Input
              id={`${formId}-dropoff`}
              type="text"
              required
              value={dropoffLocation}
              onChange={(e) => setDropoffLocation(e.target.value)}
              className="h-8 text-xs"
            />
          </div>
          <div>
            <label
              htmlFor={`${formId}-notes`}
              className="mb-1 block text-[11px] font-medium text-muted-foreground"
            >
              Quotation notes / inclusions (shown to customer)
            </label>
            <textarea
              id={`${formId}-notes`}
              rows={2}
              value={quoteNotes}
              onChange={(e) => setQuoteNotes(e.target.value)}
              placeholder="e.g. Includes private 4WD, driver, fuel, and all road tolls."
              className="w-full rounded-md border border-input bg-card px-2.5 py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={isPending}
              onClick={() => setQuoteOpen(false)}
              className="h-8 text-xs"
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={isPending} className="h-8 text-xs">
              {isPending ? "Sending..." : "Save & send quotation"}
            </Button>
          </div>
        </form>
      ) : null}

      {quoteUrl ? (
        <div className="flex flex-wrap items-center justify-end gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs">
          {savedQuotation ? (
            <span className="font-semibold text-emerald-950 tabular-nums">
              {formatAud(savedQuotation.amountCents)}
            </span>
          ) : null}
          <a
            href={quoteUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-emerald-900 underline"
          >
            View quotation
          </a>
          <button
            type="button"
            onClick={handleCopyQuoteUrl}
            className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-emerald-800 hover:bg-emerald-100"
          >
            {copied ? (
              <>
                <Check className="h-3 w-3" aria-hidden="true" />
                Copied
              </>
            ) : (
              <>
                <Copy className="h-3 w-3" aria-hidden="true" />
                Copy link
              </>
            )}
          </button>
        </div>
      ) : null}

      {feedback ? (
        <span
          className={
            feedback.kind === "error"
              ? "text-xs font-medium text-red-700"
              : "text-xs text-muted-foreground"
          }
        >
          {feedback.text}
        </span>
      ) : null}
    </div>
  );
}
