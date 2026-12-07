import { cn } from "@/lib/utils";

const BOOKING_STATUS_STYLES: Record<string, { label: string; className: string }> = {
  confirmed: {
    label: "Confirmed",
    className: "border-emerald-200 bg-emerald-50 text-emerald-800",
  },
  pending_payment: {
    label: "Pending payment",
    className: "border-amber-200 bg-amber-50 text-amber-800",
  },
  completed: {
    label: "Completed",
    className: "border-sky-200 bg-sky-50 text-[#1f2b4d]",
  },
  cancelled: {
    label: "Cancelled",
    className: "border-slate-200 bg-slate-100 text-slate-600",
  },
  expired: {
    label: "Expired",
    className: "border-slate-200 bg-slate-100 text-slate-600",
  },
};

const INQUIRY_STATUS_STYLES: Record<string, { label: string; className: string }> = {
  new: {
    label: "Received",
    className: "border-sky-200 bg-sky-50 text-[#1f2b4d]",
  },
  in_progress: {
    label: "In review",
    className: "border-amber-200 bg-amber-50 text-amber-800",
  },
  quoted: {
    label: "Quote sent",
    className: "border-emerald-200 bg-emerald-50 text-emerald-800",
  },
  closed: {
    label: "Closed",
    className: "border-slate-200 bg-slate-100 text-slate-600",
  },
};

export function BookingStatusBadge({ status }: { status: string }) {
  const style = BOOKING_STATUS_STYLES[status] ?? {
    label: status.replaceAll("_", " "),
    className: "border-border bg-secondary text-foreground",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium",
        style.className,
      )}
    >
      {style.label}
    </span>
  );
}

export function InquiryStatusBadge({ status }: { status: string }) {
  const style = INQUIRY_STATUS_STYLES[status] ?? {
    label: status.replaceAll("_", " "),
    className: "border-border bg-secondary text-foreground",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium",
        style.className,
      )}
    >
      {style.label}
    </span>
  );
}

export function formatServiceTypeLabel(serviceType: string): string {
  switch (serviceType) {
    case "rental":
      return "Vehicle rental";
    case "airport_transfer":
      return "Airport transfer";
    case "tour":
      return "Overland tour";
    case "custom":
      return "Custom trip";
    default:
      return serviceType.replaceAll("_", " ");
  }
}

export function formatInquiryTypeLabel(type: string): string {
  switch (type) {
    case "flight_inquiry":
      return "Flight inquiry";
    case "custom_trip":
      return "Custom trip";
    case "contact":
      return "Dispatch message";
    case "quote":
      return "Quote request";
    default:
      return type.replaceAll("_", " ");
  }
}
