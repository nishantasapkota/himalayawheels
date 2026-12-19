"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState, useSyncExternalStore } from "react";
import { toNepalDateString } from "@/lib/nepal-time";

type ZoneOption = {
  slug: string;
  name: string;
  airportCode: string | null;
};

type WidgetTab = "rental" | "airport" | "flight";

const DAY_MS = 24 * 60 * 60 * 1000;

// Today's Nepal date bounds the date pickers. It is read from the browser clock through
// useSyncExternalStore: the server render leaves the bounds empty (avoiding a mismatch
// near midnight), and the snapshot only changes when the Nepal date does.
const subscribeToClock = () => () => {};
const readDateBounds = () => {
  const now = Date.now();
  return `${toNepalDateString(new Date(now))}|${toNepalDateString(new Date(now + 365 * DAY_MS))}`;
};

export function HomeBookingWidget({
  airports,
  areas,
}: {
  airports: ZoneOption[];
  areas: ZoneOption[];
}) {
  const router = useRouter();
  const [tab, setTab] = useState<WidgetTab>("rental");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [todayNpt, maxDateNpt] = useSyncExternalStore(
    subscribeToClock,
    readDateBounds,
    () => "|",
  ).split("|");

  // Vehicle rental
  const [pickup, setPickup] = useState("Kathmandu");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [passengers, setPassengers] = useState("2");
  const [transmission, setTransmission] = useState("any");

  // Airport transfer
  const [direction, setDirection] = useState("arrival");
  const [airportSlug, setAirportSlug] = useState(airports[0]?.slug ?? "ktm-airport");
  const [areaSlug, setAreaSlug] = useState(areas[0]?.slug ?? "thamel-kathmandu");
  const [transferDate, setTransferDate] = useState("");
  const [transferPassengers, setTransferPassengers] = useState("2");

  // Flight inquiry
  const [tripType, setTripType] = useState("return");
  const [flightFrom, setFlightFrom] = useState("Sydney (SYD)");
  const [flightTo, setFlightTo] = useState("Kathmandu (KTM)");
  const [departureDate, setDepartureDate] = useState("");
  const [adults, setAdults] = useState("2");

  function handleRentalSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (pickup) params.set("pickup", pickup);
    if (startDate) params.set("start", startDate);
    if (endDate) params.set("end", endDate);
    if (passengers) params.set("passengers", passengers);
    if (transmission && transmission !== "any") params.set("transmission", transmission);
    router.push(`/vehicles?${params.toString()}`);
  }

  function handleTransferSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const params = new URLSearchParams({
      service: "airport_transfer",
      direction,
      airport: airportSlug,
      destination: areaSlug,
      passengers: transferPassengers,
    });
    if (transferDate) params.set("date", transferDate);
    router.push(`/book?${params.toString()}`);
  }

  function handleFlightSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const params = new URLSearchParams({
      tripType,
      from: flightFrom,
      to: flightTo,
      adults,
    });
    if (departureDate) params.set("departureDate", departureDate);
    router.push(`/flight-inquiry?${params.toString()}`);
  }

  return (
    <div
      className={`hw-widget${mobileOpen ? " is-mobile-open" : ""}`}
      aria-label="Quick booking search"
    >
      <button
        type="button"
        className="hw-widget__mobile-trigger"
        aria-expanded={mobileOpen}
        onClick={() => setMobileOpen((prev) => !prev)}
      >
        <span className="hw-widget__mobile-copy">
          <strong>Plan your Nepal trip</strong>
          <span>Vehicles, airport transfers &amp; flights</span>
        </span>
        <span className="hw-widget__mobile-pill" aria-hidden="true">
          {mobileOpen ? "Close" : "Search"}
        </span>
      </button>

      <div className="hw-widget__body">
        <div className="hw-widget__body-inner">
          <div className="hw-widget__top">
          <div className="hw-widget__tabs" role="tablist" aria-label="Booking type">
            <button
              type="button"
              role="tab"
              aria-selected={tab === "rental"}
              tabIndex={tab === "rental" ? 0 : -1}
              className={`hw-widget__tab${tab === "rental" ? " is-active" : ""}`}
              onClick={() => setTab("rental")}
            >
              Vehicle Rental
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "airport"}
              tabIndex={tab === "airport" ? 0 : -1}
              className={`hw-widget__tab${tab === "airport" ? " is-active" : ""}`}
              onClick={() => setTab("airport")}
            >
              Airport Transfer
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "flight"}
              tabIndex={tab === "flight" ? 0 : -1}
              className={`hw-widget__tab${tab === "flight" ? " is-active" : ""}`}
              onClick={() => setTab("flight")}
            >
              Flight Inquiry
            </button>
          </div>
          <span className="hw-widget__meta">
            Fixed-price transfers &amp; tours · Enquiry for rentals &amp; flights
          </span>
        </div>

      {tab === "rental" ? (
        <form className="hw-widget__grid" onSubmit={handleRentalSubmit}>
          <div className="hw-widget__field">
            <label htmlFor="hw-pickup">Pick-up location</label>
            <input
              id="hw-pickup"
              value={pickup}
              onChange={(e) => setPickup(e.target.value)}
              placeholder="Kathmandu, Pokhara..."
            />
          </div>
          <div className="hw-widget__field">
            <label htmlFor="hw-start">Pick-up date (NPT)</label>
            <input
              id="hw-start"
              type="date"
              min={todayNpt}
              max={maxDateNpt}
              value={startDate}
              onChange={(e) => {
                const next = e.target.value;
                setStartDate(next);
                if (next && endDate && endDate < next) {
                  setEndDate(next);
                }
              }}
            />
          </div>
          <div className="hw-widget__field">
            <label htmlFor="hw-end">Return date (NPT)</label>
            <input
              id="hw-end"
              type="date"
              min={startDate && startDate >= todayNpt ? startDate : todayNpt}
              max={maxDateNpt}
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </div>
          <div className="hw-widget__field">
            <label htmlFor="hw-guests">Passengers</label>
            <select
              id="hw-guests"
              value={passengers}
              onChange={(e) => setPassengers(e.target.value)}
            >
              <option value="1">1 guest</option>
              <option value="2">2 guests</option>
              <option value="4">Up to 4</option>
              <option value="6">Up to 6</option>
              <option value="10">10+ group</option>
            </select>
          </div>
          <div className="hw-widget__field">
            <label htmlFor="hw-gear">Transmission</label>
            <select
              id="hw-gear"
              value={transmission}
              onChange={(e) => setTransmission(e.target.value)}
            >
              <option value="any">Any</option>
              <option value="automatic">Automatic</option>
              <option value="manual">Manual</option>
            </select>
          </div>
          <div className="hw-widget__action">
            <button type="submit" className="btn btn--primary hw-widget__submit">
              Browse &amp; enquire
            </button>
          </div>
        </form>
      ) : tab === "airport" ? (
        <form className="hw-widget__grid" onSubmit={handleTransferSubmit}>
          <div className="hw-widget__field">
            <label htmlFor="hw-dir">Trip direction</label>
            <select
              id="hw-dir"
              value={direction}
              onChange={(e) => setDirection(e.target.value)}
            >
              <option value="arrival">Airport pickup</option>
              <option value="departure">Airport drop-off</option>
              <option value="round_trip">Round trip</option>
            </select>
          </div>
          <div className="hw-widget__field">
            <label htmlFor="hw-airport">Airport</label>
            <select
              id="hw-airport"
              value={airportSlug}
              onChange={(e) => setAirportSlug(e.target.value)}
            >
              {airports.map((a) => (
                <option key={a.slug} value={a.slug}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>
          <div className="hw-widget__field">
            <label htmlFor="hw-dest">Destination area</label>
            <select
              id="hw-dest"
              value={areaSlug}
              onChange={(e) => setAreaSlug(e.target.value)}
            >
              {areas.map((a) => (
                <option key={a.slug} value={a.slug}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>
          <div className="hw-widget__field">
            <label htmlFor="hw-tr-date">Travel date (NPT)</label>
            <input
              id="hw-tr-date"
              type="date"
              min={todayNpt}
              max={maxDateNpt}
              value={transferDate}
              onChange={(e) => setTransferDate(e.target.value)}
            />
          </div>
          <div className="hw-widget__field">
            <label htmlFor="hw-tr-guests">Passengers</label>
            <select
              id="hw-tr-guests"
              value={transferPassengers}
              onChange={(e) => setTransferPassengers(e.target.value)}
            >
              <option value="1">1 guest</option>
              <option value="2">2 guests</option>
              <option value="4">Up to 4</option>
              <option value="6">Up to 6</option>
              <option value="10">10+ group</option>
            </select>
          </div>
          <div className="hw-widget__action">
            <button type="submit" className="btn btn--primary hw-widget__submit">
              Book transfer
            </button>
          </div>
        </form>
      ) : (
        <form className="hw-widget__grid" onSubmit={handleFlightSubmit}>
          <div className="hw-widget__field">
            <label htmlFor="hw-fl-type">Trip type</label>
            <select
              id="hw-fl-type"
              value={tripType}
              onChange={(e) => setTripType(e.target.value)}
            >
              <option value="return">Return</option>
              <option value="one_way">One-way</option>
              <option value="multi_city">Multi-city</option>
            </select>
          </div>
          <div className="hw-widget__field">
            <label htmlFor="hw-fl-from">From</label>
            <input
              id="hw-fl-from"
              value={flightFrom}
              onChange={(e) => setFlightFrom(e.target.value)}
              placeholder="Sydney (SYD)"
            />
          </div>
          <div className="hw-widget__field">
            <label htmlFor="hw-fl-to">To</label>
            <input
              id="hw-fl-to"
              value={flightTo}
              onChange={(e) => setFlightTo(e.target.value)}
              placeholder="Kathmandu (KTM)"
            />
          </div>
          <div className="hw-widget__field">
            <label htmlFor="hw-fl-date">Departure date</label>
            <input
              id="hw-fl-date"
              type="date"
              min={todayNpt}
              max={maxDateNpt}
              value={departureDate}
              onChange={(e) => setDepartureDate(e.target.value)}
            />
          </div>
          <div className="hw-widget__field">
            <label htmlFor="hw-fl-adults">Adults</label>
            <select
              id="hw-fl-adults"
              value={adults}
              onChange={(e) => setAdults(e.target.value)}
            >
              <option value="1">1 adult</option>
              <option value="2">2 adults</option>
              <option value="3">3 adults</option>
              <option value="4">4 adults</option>
              <option value="6">6+ group</option>
            </select>
          </div>
          <div className="hw-widget__action">
            <button type="submit" className="btn btn--primary hw-widget__submit">
              Enquire flights
            </button>
          </div>
        </form>
      )}
        </div>
      </div>
    </div>
  );
}
