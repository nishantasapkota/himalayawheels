"use client";

import { CheckCircle2, Plane } from "lucide-react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import type { z } from "zod";
import { submitFlightInquiryAction } from "@/app/(public)/contact/actions";
import { FormInput } from "@/components/forms/form-input";
import { FLIGHT_AIRPORT_PRESETS, LocationSelect } from "@/components/forms/location-select";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { flightInquiryFormSchema } from "@/lib/form-schemas";

export type FlightInquiryPrefill = {
  tripType?: string;
  from?: string;
  to?: string;
  departureDate?: string;
  adults?: string;
};

type FlightFormInput = z.input<typeof flightInquiryFormSchema>;
type FlightFormOutput = z.output<typeof flightInquiryFormSchema>;

export function FlightInquiryForm({ prefill }: { prefill?: FlightInquiryPrefill }) {
  const prefillAdults = Number(prefill?.adults);
  const {
    register,
    control,
    handleSubmit,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<FlightFormInput, unknown, FlightFormOutput>({
    resolver: zodResolver(flightInquiryFormSchema),
    mode: "onTouched",
    defaultValues: {
      tripType:
        prefill?.tripType === "one_way" || prefill?.tripType === "multi_city"
          ? prefill.tripType
          : "return",
      from: prefill?.from || "Sydney (SYD)",
      to: prefill?.to || "Kathmandu (KTM)",
      departureDate: prefill?.departureDate || "",
      returnDate: "",
      adults: prefillAdults >= 1 && prefillAdults <= 20 ? Math.floor(prefillAdults) : 2,
      children: 0,
      infants: 0,
      cabinClass: "economy",
      preferredAirline: "",
      name: "",
      email: "",
      phone: "+61 ",
      notes: "",
      website: "",
    },
  });
  const tripType = useWatch({ control, name: "tripType" });
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const onSubmit = handleSubmit(async (values) => {
    setError(null);
    const res = await submitFlightInquiryAction({
      ...values,
      returnDate: values.tripType === "return" ? values.returnDate : undefined,
      preferredAirline: values.preferredAirline || undefined,
      notes: values.notes || undefined,
    });
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setSent(true);
  });

  if (sent) {
    return (
      <Card>
        <CardContent className="p-8 text-center">
          <CheckCircle2 className="mx-auto h-10 w-10 text-primary" aria-hidden="true" />
          <h2 className="mt-3 text-xl font-bold text-foreground">Airplane ticket enquiry submitted</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Our team has received your route ({getValues("from")} → {getValues("to")}) and will review fare availability and
            follow up at <strong>{getValues("email")}</strong> (or via phone/WhatsApp). No online payment is
            taken for airplane ticket enquiries.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent className="p-6 sm:p-8">
        <form method="post" onSubmit={onSubmit} noValidate className="grid gap-4 sm:grid-cols-2">
          <div className="hidden" aria-hidden="true">
            <label htmlFor="fl-website">Website</label>
            <input
              id="fl-website"
              tabIndex={-1}
              autoComplete="off"
              {...register("website")}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="fl-type">Trip type</Label>
            <select
              id="fl-type"
              {...register("tripType", { deps: ["returnDate"] })}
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
              {...register("cabinClass")}
              className="flex h-10 w-full rounded-lg border border-input bg-card px-3 text-sm"
            >
              <option value="economy">Economy</option>
              <option value="premium_economy">Premium Economy</option>
              <option value="business">Business</option>
              <option value="first">First</option>
            </select>
          </div>

          <Controller
            control={control}
            name="from"
            render={({ field, fieldState }) => (
              <LocationSelect
                id="fl-from"
                label="From"
                options={FLIGHT_AIRPORT_PRESETS}
                value={field.value}
                onChange={field.onChange}
                selectRef={field.ref}
                error={fieldState.error?.message}
                required
                placeholder="e.g. Auckland (AKL) or London (LHR)"
                customOptionLabel="Other — Enter custom airport / city"
                customInputLabel="Custom departure airport or city"
              />
            )}
          />

          <Controller
            control={control}
            name="to"
            render={({ field, fieldState }) => (
              <LocationSelect
                id="fl-to"
                label="To"
                options={FLIGHT_AIRPORT_PRESETS}
                value={field.value}
                onChange={field.onChange}
                selectRef={field.ref}
                error={fieldState.error?.message}
                required
                placeholder="e.g. Tumlingtar (TMI) or Jomsom (JMO)"
                customOptionLabel="Other — Enter custom airport / city"
                customInputLabel="Custom destination airport or city"
              />
            )}
          />

          <FormInput
            id="fl-dep"
            label="Departure date"
            type="date"
            required
            error={errors.departureDate?.message}
            {...register("departureDate", { deps: ["returnDate"] })}
          />

          {tripType === "return" ? (
            <FormInput
              id="fl-ret"
              label="Return date"
              type="date"
              error={errors.returnDate?.message}
              {...register("returnDate")}
            />
          ) : null}

          <div className="grid grid-cols-3 gap-3 sm:col-span-2">
            <FormInput
              id="fl-adults"
              label="Adults"
              type="number"
              min={1}
              max={20}
              error={errors.adults?.message}
              {...register("adults")}
            />
            <FormInput
              id="fl-children"
              label="Children (2–11)"
              type="number"
              min={0}
              max={20}
              error={errors.children?.message}
              {...register("children")}
            />
            <FormInput
              id="fl-infants"
              label="Infants (&lt;2)"
              type="number"
              min={0}
              max={10}
              error={errors.infants?.message}
              {...register("infants")}
            />
          </div>

          <div className="sm:col-span-2">
            <FormInput
              id="fl-airline"
              label="Preferred airline (optional)"
              placeholder="e.g. Qatar Airways, Singapore Airlines, Buddha Air"
              error={errors.preferredAirline?.message}
              {...register("preferredAirline")}
            />
          </div>

          <FormInput
            id="fl-name"
            label="Your name"
            required
            autoComplete="name"
            error={errors.name?.message}
            {...register("name")}
          />

          <FormInput
            id="fl-email"
            label="Email"
            type="email"
            required
            autoComplete="email"
            error={errors.email?.message}
            {...register("email")}
          />

          <FormInput
            id="fl-phone"
            label="Phone / WhatsApp"
            type="tel"
            required
            error={errors.phone?.message}
            {...register("phone")}
          />

          <FormInput
            id="fl-notes"
            label="Notes (optional)"
            placeholder="Bundle airport pickup, flexible dates..."
            error={errors.notes?.message}
            {...register("notes")}
          />

          {error ? (
            <p role="alert" className="text-xs text-destructive sm:col-span-2">
              {error}
            </p>
          ) : null}

          <div className="sm:col-span-2 pt-2">
            <Button
              type="submit"
              size="lg"
              className="h-auto min-h-11 w-full whitespace-normal py-2"
              disabled={isSubmitting}
            >
              <Plane className="h-4 w-4" aria-hidden="true" />
              {isSubmitting ? "Submitting enquiry..." : "Submit Airplane Ticket Enquiry"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
