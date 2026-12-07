"use client";

import { CheckCircle2, Plane } from "lucide-react";
import { type FormEvent, useState, useTransition } from "react";
import { submitFlightInquiryAction } from "@/app/(public)/contact/actions";
import { FLIGHT_AIRPORT_PRESETS, LocationSelect } from "@/components/forms/location-select";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export type FlightInquiryPrefill = {
  tripType?: string;
  from?: string;
  to?: string;
  departureDate?: string;
  adults?: string;
};

export function FlightInquiryForm({ prefill }: { prefill?: FlightInquiryPrefill }) {
  const [isPending, startTransition] = useTransition();
  const [tripType, setTripType] = useState<"one_way" | "return" | "multi_city">(
    prefill?.tripType === "one_way" || prefill?.tripType === "multi_city"
      ? prefill.tripType
      : "return",
  );
  const [from, setFrom] = useState(prefill?.from || "Sydney (SYD)");
  const [to, setTo] = useState(prefill?.to || "Kathmandu (KTM)");
  const [departureDate, setDepartureDate] = useState(prefill?.departureDate || "");
  const [returnDate, setReturnDate] = useState("");
  const [adults, setAdults] = useState(() => {
    const parsed = Number(prefill?.adults);
    return Number.isFinite(parsed) && parsed >= 1 && parsed <= 20 ? Math.floor(parsed) : 2;
  });
  const [children, setChildren] = useState(0);
  const [infants, setInfants] = useState(0);
  const [cabinClass, setCabinClass] = useState<"economy" | "premium_economy" | "business" | "first">(
    "economy",
  );
  const [preferredAirline, setPreferredAirline] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("+61 ");
  const [notes, setNotes] = useState("");
  const [website, setWebsite] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    if (!from.trim() || !to.trim()) {
      setError("Please select or enter both departure and destination airports.");
      return;
    }
    startTransition(async () => {
      const res = await submitFlightInquiryAction({
        tripType,
        from: from.trim(),
        to: to.trim(),
        departureDate,
        returnDate: tripType === "return" ? returnDate : undefined,
        adults,
        children,
        infants,
        cabinClass,
        preferredAirline: preferredAirline || undefined,
        name,
        email,
        phone,
        notes: notes || undefined,
        website,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setSent(true);
    });
  }

  if (sent) {
    return (
      <Card>
        <CardContent className="p-8 text-center">
          <CheckCircle2 className="mx-auto h-10 w-10 text-primary" aria-hidden="true" />
          <h2 className="mt-3 text-xl font-bold text-foreground">Airplane ticket enquiry submitted</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Our team has received your route ({from} → {to}) and will review fare availability and
            follow up at <strong>{email}</strong> (or via phone/WhatsApp). No online payment is
            taken for airplane ticket enquiries.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent className="p-6 sm:p-8">
        <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
          <div className="hidden" aria-hidden="true">
            <label htmlFor="fl-website">Website</label>
            <input
              id="fl-website"
              tabIndex={-1}
              autoComplete="off"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="fl-type">Trip type</Label>
            <select
              id="fl-type"
              value={tripType}
              onChange={(e) => setTripType(e.target.value as "one_way" | "return" | "multi_city")}
              className="flex h-10 w-full rounded-lg border border-input bg-card px-3 text-sm"
            >
              <option value="return">Return</option>
              <option value="one_way">One-way</option>
              <option value="multi_city">Multi-city (e.g. KTM + Pokhara / Lukla)</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="fl-cabin">Cabin class</Label>
            <select
              id="fl-cabin"
              value={cabinClass}
              onChange={(e) =>
                setCabinClass(
                  e.target.value as "economy" | "premium_economy" | "business" | "first",
                )
              }
              className="flex h-10 w-full rounded-lg border border-input bg-card px-3 text-sm"
            >
              <option value="economy">Economy</option>
              <option value="premium_economy">Premium Economy</option>
              <option value="business">Business</option>
              <option value="first">First</option>
            </select>
          </div>

          <LocationSelect
            id="fl-from"
            label="From"
            options={FLIGHT_AIRPORT_PRESETS}
            value={from}
            onChange={setFrom}
            required
            placeholder="e.g. Auckland (AKL) or London (LHR)"
            customOptionLabel="Other — Enter custom airport / city"
            customInputLabel="Custom departure airport or city"
          />

          <LocationSelect
            id="fl-to"
            label="To"
            options={FLIGHT_AIRPORT_PRESETS}
            value={to}
            onChange={setTo}
            required
            placeholder="e.g. Tumlingtar (TMI) or Jomsom (JMO)"
            customOptionLabel="Other — Enter custom airport / city"
            customInputLabel="Custom destination airport or city"
          />

          <div className="space-y-1.5">
            <Label htmlFor="fl-dep">Departure date</Label>
            <Input
              id="fl-dep"
              type="date"
              required
              value={departureDate}
              onChange={(e) => setDepartureDate(e.target.value)}
            />
          </div>

          {tripType === "return" ? (
            <div className="space-y-1.5">
              <Label htmlFor="fl-ret">Return date</Label>
              <Input
                id="fl-ret"
                type="date"
                value={returnDate}
                onChange={(e) => setReturnDate(e.target.value)}
              />
            </div>
          ) : null}

          <div className="grid grid-cols-3 gap-3 sm:col-span-2">
            <div className="space-y-1.5">
              <Label htmlFor="fl-adults">Adults</Label>
              <Input
                id="fl-adults"
                type="number"
                min={1}
                max={20}
                value={adults}
                onChange={(e) => setAdults(Number(e.target.value))}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="fl-children">Children (2–11)</Label>
              <Input
                id="fl-children"
                type="number"
                min={0}
                max={20}
                value={children}
                onChange={(e) => setChildren(Number(e.target.value))}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="fl-infants">Infants (&lt;2)</Label>
              <Input
                id="fl-infants"
                type="number"
                min={0}
                max={10}
                value={infants}
                onChange={(e) => setInfants(Number(e.target.value))}
              />
            </div>
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="fl-airline">Preferred airline (optional)</Label>
            <Input
              id="fl-airline"
              placeholder="e.g. Qatar Airways, Singapore Airlines, Buddha Air"
              value={preferredAirline}
              onChange={(e) => setPreferredAirline(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="fl-name">Your name</Label>
            <Input id="fl-name" required value={name} onChange={(e) => setName(e.target.value)} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="fl-email">Email</Label>
            <Input
              id="fl-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="fl-phone">Phone / WhatsApp</Label>
            <Input
              id="fl-phone"
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="fl-notes">Notes (optional)</Label>
            <Input
              id="fl-notes"
              placeholder="Bundle airport pickup, flexible dates..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          {error ? (
            <p role="alert" className="text-xs text-destructive sm:col-span-2">
              {error}
            </p>
          ) : null}

          <div className="sm:col-span-2 pt-2">
            <Button type="submit" size="lg" className="w-full" disabled={isPending}>
              <Plane className="h-4 w-4" aria-hidden="true" />
              {isPending ? "Submitting enquiry..." : "Submit Airplane Ticket Enquiry"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
