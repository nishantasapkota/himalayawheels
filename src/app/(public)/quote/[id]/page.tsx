import { Check, CheckCircle2, Clock, FileText, Lock, UserRound } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { InquiryQuotationCheckout } from "@/components/account/inquiry-quotation-checkout";
import { Button } from "@/components/ui/button";
import { formatAud, formatNepalDateTime } from "@/lib/formatters";
import { getSession } from "@/server/auth/session";
import { getGuestQuotationView } from "@/server/services/customer.service";

export const metadata: Metadata = {
  title: "Your Quotation",
  robots: { index: false, follow: false },
};

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function Notice({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-4 rounded-2xl border border-border bg-card p-8 text-center">
      <h1 className="font-display text-2xl font-normal text-[#1f2b4d]">{title}</h1>
      <div className="mx-auto max-w-md text-sm text-muted-foreground">{children}</div>
      <Button asChild variant="outline" className="min-h-[44px] rounded-xl">
        <Link href="/contact">Contact us</Link>
      </Button>
    </div>
  );
}

async function GuestQuotationContent({ params, searchParams }: Props) {
  const [{ id }, rawSearch, session] = await Promise.all([params, searchParams, getSession()]);
  const token = Array.isArray(rawSearch.token) ? rawSearch.token[0] : rawSearch.token;
  const view = await getGuestQuotationView(id, token);

  if (view.status === "invalid") {
    return (
      <Notice title="This quotation link isn't valid">
        <p>
          Please open the link from your quotation email. If it still doesn&apos;t work, contact us
          and we&apos;ll send it again.
        </p>
      </Notice>
    );
  }

  const { inquiry: inq, quoteExpiresAt, isExpired, paidBooking } = view;
  const quote = inq.quotation;

  if (!quote) {
    return (
      <Notice title="Your quotation isn't ready yet">
        <p>Our team is still preparing it. We&apos;ll email you as soon as it&apos;s ready.</p>
      </Notice>
    );
  }

  const signedInAsCustomer =
    session?.user.email.trim().toLowerCase() === inq.email.trim().toLowerCase();
  const accountQuotePath = `/account/inquiries/${encodeURIComponent(inq.id)}`;
  const needsPhone = !inq.phone?.trim();

  let payArea: React.ReactNode;
  if (paidBooking) {
    payArea = (
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
        <div className="flex items-center gap-2.5 text-emerald-900">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" aria-hidden="true" />
          <p className="text-sm font-semibold">Paid &amp; confirmed ({paidBooking.reference})</p>
        </div>
        <Button asChild size="sm" className="rounded-xl bg-[#3d8fce] hover:bg-[#337db8]">
          <Link href={paidBooking.guestPath}>View / manage booking</Link>
        </Button>
      </div>
    );
  } else if (inq.status !== "quoted" || isExpired) {
    payArea = (
      <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
        <Clock className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" aria-hidden="true" />
        <p>
          {isExpired
            ? "This quotation has expired and can no longer be paid online."
            : "This quotation is no longer available for online payment."}{" "}
          Please <Link href="/contact" className="font-medium underline">contact us</Link> for an
          updated quote.
        </p>
      </div>
    );
  } else if (signedInAsCustomer) {
    payArea = (
      <InquiryQuotationCheckout
        inquiryId={inq.id}
        amountCents={quote.amountCents}
        needsPhone={needsPhone}
        guestToken={token}
      />
    );
  } else {
    payArea = (
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-[#3d8fce]" aria-hidden="true" />
            <h3 className="text-[15px] font-semibold text-[#1f2b4d]">Continue as guest</h3>
          </div>
          <p className="mt-2 text-sm text-muted-foreground">
            Pay now, no account needed. We&apos;ll email your booking link to{" "}
            <strong className="break-all font-medium text-foreground">{inq.email}</strong>.
          </p>
          <div className="mt-auto pt-5">
            <InquiryQuotationCheckout
              inquiryId={inq.id}
              amountCents={quote.amountCents}
              needsPhone={needsPhone}
              guestToken={token}
            />
          </div>
        </div>

        <div className="flex flex-col rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div className="flex items-center gap-2">
            <UserRound className="h-4 w-4 text-[#3d8fce]" aria-hidden="true" />
            <h3 className="text-[15px] font-semibold text-[#1f2b4d]">Sign in or create account</h3>
          </div>
          <p className="mt-2 text-sm text-muted-foreground">
            Use <strong className="break-all font-medium text-foreground">{inq.email}</strong> to
            see this quotation in your account.
          </p>
          <ul className="mt-3 space-y-1.5 text-sm text-muted-foreground">
            <li className="flex gap-2">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#3d8fce]" aria-hidden="true" />
              All your bookings in one place
            </li>
            <li className="flex gap-2">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#3d8fce]" aria-hidden="true" />
              Faster checkout next time
            </li>
            <li className="flex gap-2">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#3d8fce]" aria-hidden="true" />
              Manage or cancel without searching your email
            </li>
          </ul>
          <p className="mt-3 text-xs text-muted-foreground">New accounts confirm their email first.</p>
          <div className="mt-auto pt-5">
            <Button
              asChild
              size="lg"
              className="h-12 w-full rounded-xl bg-[#3d8fce] text-[15px] font-semibold hover:bg-[#337db8]"
            >
              <Link href={`/sign-in?next=${encodeURIComponent(accountQuotePath)}`}>
                <UserRound className="h-4 w-4" aria-hidden="true" />
                Sign in or create account
              </Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-border bg-card p-6 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/80 pb-5">
        <div className="flex items-center gap-2">
          <FileText className="h-5 w-5 text-[#3d8fce]" aria-hidden="true" />
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#3d8fce]">
              Quotation for {inq.name}
            </p>
            <h1 className="font-display text-2xl font-normal tracking-tight text-[#1f2b4d] sm:text-3xl">
              {quote.summaryLabel}
            </h1>
          </div>
        </div>
        <div className="text-right">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
            Total (AUD)
          </p>
          <p className="font-display text-3xl font-semibold tracking-tight text-[#1f2b4d] tabular-nums">
            {formatAud(quote.amountCents)}
          </p>
        </div>
      </div>

      <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
            Pick-up
          </dt>
          <dd className="mt-1 break-words text-foreground">{quote.pickupLocation}</dd>
        </div>
        <div>
          <dt className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
            Drop-off
          </dt>
          <dd className="mt-1 break-words text-foreground">{quote.dropoffLocation}</dd>
        </div>
        <div>
          <dt className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
            Travel dates (Nepal Time)
          </dt>
          <dd className="mt-1 font-medium text-foreground tabular-nums">
            {quote.startDate}
            {quote.endDate && quote.endDate !== quote.startDate ? ` → ${quote.endDate}` : ""}
          </dd>
        </div>
        <div>
          <dt className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
            Passengers
          </dt>
          <dd className="mt-1 font-medium text-foreground tabular-nums">{quote.passengers}</dd>
        </div>
        {quote.notes ? (
          <div className="sm:col-span-2">
            <dt className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
              Inclusions &amp; notes
            </dt>
            <dd className="mt-1 whitespace-pre-line break-words rounded-xl bg-secondary/50 p-3 text-sm text-foreground/90">
              {quote.notes}
            </dd>
          </div>
        ) : null}
      </dl>

      {quote.items && quote.items.length > 0 ? (
        <div className="mt-6 overflow-hidden rounded-xl border border-border/80 bg-secondary/20">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border/80 bg-secondary/40 text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                <th scope="col" className="px-4 py-2.5">
                  Item / Description
                </th>
                <th scope="col" className="px-4 py-2.5 text-right">
                  Amount (AUD)
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60 bg-card">
              {quote.items.map((line, index) => (
                <tr key={`${line.name}-${index}`}>
                  <td className="break-words px-4 py-3 text-foreground">{line.name}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-right font-medium text-[#1f2b4d] tabular-nums">
                    {formatAud(line.priceCents)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t border-border bg-secondary/30 font-semibold text-[#1f2b4d]">
                <th scope="row" className="px-4 py-3 text-left text-sm font-semibold">
                  Total (AUD)
                </th>
                <td className="whitespace-nowrap px-4 py-3 text-right text-base font-bold tabular-nums">
                  {formatAud(quote.amountCents)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      ) : null}

      <p className="mt-5 text-xs text-muted-foreground tabular-nums">
        Quoted {formatNepalDateTime(new Date(quote.quotedAt))}
        {quoteExpiresAt && !paidBooking
          ? ` · ${isExpired ? "Expired" : "Can be paid online until"} ${formatNepalDateTime(quoteExpiresAt)}`
          : ""}
      </p>

      <div className="mt-6 border-t border-border/80 pt-6">{payArea}</div>
    </div>
  );
}

export default function GuestQuotationPage(props: Props) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <Suspense
        fallback={<div className="h-96 animate-pulse rounded-2xl border border-border bg-card" />}
      >
        <GuestQuotationContent {...props} />
      </Suspense>
    </div>
  );
}
