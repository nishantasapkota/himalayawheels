"use client";

import { useState, useTransition } from "react";
import { requestBookingLinkAction } from "@/app/(public)/booking/find/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function FindBookingForm() {
  const [reference, setReference] = useState("");
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState(""); // Honeypot
  const [isPending, startTransition] = useTransition();
  const [result, setResult] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setResult(null);
    startTransition(async () => {
      const res = await requestBookingLinkAction({ reference, email, website });
      setResult(res.ok ? { kind: "ok", text: res.message } : { kind: "error", text: res.error });
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="space-y-1.5">
        <Label htmlFor="find-reference" className="text-[13px] font-medium">
          Booking reference
        </Label>
        <Input
          id="find-reference"
          required
          autoComplete="off"
          placeholder="HW-XXXXXXXX"
          value={reference}
          onChange={(e) => setReference(e.target.value.toUpperCase())}
          className="h-11 rounded-xl font-mono uppercase"
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="find-email" className="text-[13px] font-medium">
          Email used for the booking
        </Label>
        <Input
          id="find-email"
          type="email"
          required
          autoComplete="email"
          placeholder="alex@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="h-11 rounded-xl"
        />
      </div>
      <div className="hidden" aria-hidden="true">
        <label htmlFor="find-website">Website</label>
        <input
          id="find-website"
          tabIndex={-1}
          autoComplete="off"
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
        />
      </div>

      {result ? (
        <div
          role={result.kind === "error" ? "alert" : "status"}
          className={
            result.kind === "error"
              ? "rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive"
              : "rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
          }
        >
          {result.text}
        </div>
      ) : null}

      <Button
        type="submit"
        size="lg"
        disabled={isPending}
        className="h-12 w-full rounded-xl bg-[#3d8fce] text-[15px] font-semibold hover:bg-[#337db8]"
      >
        {isPending ? "Sending..." : "Email me my booking link"}
      </Button>
    </form>
  );
}
