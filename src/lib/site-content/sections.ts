import { f, type FieldMap, type SectionValue } from "./fields";

export const SECTION_GROUPS = {
  global: { title: "Site-wide", description: "Footer, contact details copy and the shared closing banner." },
  home: { title: "Homepage", description: "Every block of the homepage, top to bottom." },
  pages: { title: "Page headers", description: "Search titles, headlines and banners on the main pages." },
  legal: { title: "Legal pages", description: "Privacy, terms and cancellation policy text." },
} as const;

export type SectionGroup = keyof typeof SECTION_GROUPS;

type SectionDef<Fs extends FieldMap> = {
  group: SectionGroup;
  title: string;
  description: string;
  /** Public page to open from the editor. */
  previewHref: string;
  /** Placeholders like `{vehicleCount}` that are replaced with live values. */
  tokens?: readonly string[];
  fields: Fs;
  defaults: SectionValue<Fs>;
};

function section<Fs extends FieldMap>(def: SectionDef<Fs>): SectionDef<Fs> {
  return def;
}

/* Shared field sets ----------------------------------------------------------------- */

const seoFields = {
  metaTitle: f.text("Search title", { max: 70, help: "Shown in the browser tab and search results." }),
  metaDescription: f.textarea("Search description", {
    max: 170,
    rows: 2,
    help: "The one or two sentences search engines show under the title.",
  }),
};

const heroFields = {
  eyebrow: f.text("Eyebrow", { max: 80, help: "Small label above the headline." }),
  heading: f.text("Headline", { max: 120 }),
  lead: f.textarea("Intro paragraph", { max: 400 }),
};

const ctaFields = {
  ctaEyebrow: f.text("Closing banner: eyebrow", { max: 60 }),
  ctaHeading: f.text("Closing banner: headline", { max: 120 }),
  ctaBody: f.textarea("Closing banner: text", { max: 300 }),
  ctaPrimary: f.link("Closing banner: main button"),
  ctaSecondary: f.link("Closing banner: second button"),
};

const legalFields = {
  ...seoFields,
  eyebrow: f.text("Eyebrow", { max: 60 }),
  title: f.text("Page title", { max: 120 }),
  subtitle: f.text("Line under the title", { max: 200, optional: true }),
  body: f.markdown("Policy text", {
    help: "Start each numbered section with “## ”. Use **bold** and [link text](/page).",
  }),
};

const stepFields = {
  title: f.text("Title", { max: 80 }),
  body: f.textarea("Text", { max: 300 }),
};

const MARKDOWN_HELP = "Use **bold** and [link text](/page) for emphasis and links.";

/* Registry -------------------------------------------------------------------------- */

export const SITE_SECTIONS = {
  "global.footer": section({
    group: "global",
    title: "Footer",
    description: "Company blurb, legal line and opening hours shown in the site footers.",
    previewHref: "/contact",
    tokens: ["freeCancellationHours"],
    fields: {
      tagline: f.textarea("Company blurb", { max: 300 }),
      bottomNote: f.text("Bottom line", { max: 120 }),
      homeAddress: f.text("Address line (homepage footer)", { max: 120 }),
      schedule: f.list(
        "Operating schedule (homepage footer)",
        {
          label: f.text("Label", { max: 40 }),
          value: f.text("Value", { max: 120, help: MARKDOWN_HELP }),
        },
        { itemLabel: "row", minItems: 1, maxItems: 5 },
      ),
    },
    defaults: {
      tagline:
        "Private chauffeur-driven vehicles, fixed-rate Nepal airport transfers, and curated Himalayan overland tours. Priced transparently in AUD and operated on Nepal Time.",
      bottomNote: "Secured in AUD via Stripe Checkout · Nepal Time (UTC+05:45)",
      homeAddress: "Kathmandu, Nepal & Perth, Australia",
      schedule: [
        { label: "Airport pickups", value: "24 hours, 7 days (NPT, UTC+05:45)" },
        { label: "Free cancellation", value: "Up to {freeCancellationHours} hours before pickup" },
        { label: "Domestic flights", value: "[Request a Nepal flight quote](/flight-inquiry)" },
      ],
    },
  }),

  "global.closingCta": section({
    group: "global",
    title: "Default closing banner",
    description: "The dark banner at the bottom of the FAQ and travel guide pages.",
    previewHref: "/faq",
    tokens: ["freeCancellationHours"],
    fields: {
      eyebrow: f.text("Eyebrow", { max: 60 }),
      heading: f.text("Headline", { max: 120 }),
      body: f.textarea("Text", { max: 300 }),
      primary: f.link("Main button"),
      secondary: f.link("Second button"),
    },
    defaults: {
      eyebrow: "Ready for Nepal",
      heading: "Reserve your private driver in AUD",
      body: "Fixed per-vehicle pricing via Stripe Checkout, live flight tracking, and free cancellation up to {freeCancellationHours} hours before Nepal Time pickup.",
      primary: { label: "Book a vehicle", href: "/book" },
      secondary: { label: "Talk to dispatch", href: "/contact" },
    },
  }),

  "home.seo": section({
    group: "home",
    title: "Search & sharing",
    description: "Homepage title and description for search engines and link previews.",
    previewHref: "/",
    fields: seoFields,
    defaults: {
      metaTitle: "Himalaya Wheels: Private cars with drivers across Nepal",
      metaDescription:
        "Ten chauffeur-driven vehicles, fixed-rate Nepal airport pickups from AUD $30, and multi-day 4WD tours booked in AUD on Nepal Time.",
    },
  }),

  "home.hero": section({
    group: "home",
    title: "Hero",
    description: "The full-screen opening: headline, intro, buttons and map pins.",
    previewHref: "/",
    tokens: ["vehicleCount", "lowestTransfer"],
    fields: {
      headingStart: f.text("Headline: start", { max: 60 }),
      headingAccent: f.text("Headline: highlighted words", { max: 40 }),
      headingEnd: f.text("Headline: end", { max: 60, optional: true }),
      lead: f.textarea("Intro paragraph", { max: 300 }),
      primaryCta: f.link("Main button"),
      secondaryCta: f.link("Second button"),
      pins: f.lines("Map pin labels", { maxItems: 2, maxLength: 60, help: "Two labels floating over the photo." }),
    },
    defaults: {
      headingStart: "Private cars with",
      headingAccent: "local drivers",
      headingEnd: "in Nepal",
      lead: "Fixed-rate airport pickups from {lowestTransfer}, mountain 4WDs, and overland tours — booked online in AUD.",
      primaryCta: { label: "Book a vehicle", href: "/book" },
      secondaryCta: { label: "See {vehicleCount} vehicles", href: "#fleet" },
      pins: ["Annapurna & Mustang · 4WD Routes", "Licensed Local Drivers · KTM · PKR · BWA"],
    },
  }),

  "home.fleet": section({
    group: "home",
    title: "Fleet section",
    description: "Heading above the vehicle carousel. The slides live under Homepage Carousel.",
    previewHref: "/#fleet",
    tokens: ["vehicleCount"],
    fields: {
      heading: f.text("Headline", { max: 120 }),
      lead: f.textarea("Intro", { max: 300 }),
      linkLabel: f.text("Link to all vehicles", { max: 60 }),
    },
    defaults: {
      heading: "{vehicleCount} vehicles with local drivers",
      lead: "Every daily rate covers a licensed mountain driver and air conditioning on Nepal Time.",
      linkLabel: "See all {vehicleCount} vehicles",
    },
  }),

  "home.marquee": section({
    group: "home",
    title: "Scrolling place names",
    description: "The band of destinations that scrolls across the page.",
    previewHref: "/",
    fields: {
      places: f.lines("Places", { maxItems: 16, maxLength: 40, help: "One place per line." }),
    },
    defaults: {
      places: ["Kathmandu", "Pokhara", "Upper Mustang", "Chitwan", "Nagarkot", "Bandipur", "Lumbini", "Annapurna"],
    },
  }),

  "home.statement": section({
    group: "home",
    title: "Operating rule statement",
    description: "The large statement that highlights word by word as you scroll.",
    previewHref: "/#promise",
    fields: {
      label: f.text("Label", { max: 40 }),
      text: f.textarea("Statement", { max: 400, help: "Wrap words in **double asterisks** to bold them." }),
    },
    defaults: {
      label: "Operating rule",
      text: "We do not rent self-drive cars in Nepal. Every sedan, touring van, and mountain 4WD travels with a **licensed local driver**, priced upfront in Australian Dollars and scheduled on Nepal Time.",
    },
  }),

  "home.tours": section({
    group: "home",
    title: "Tours section",
    description: "Heading and end card of the horizontal tours strip. Tours themselves live under Tour Packages.",
    previewHref: "/#tours",
    fields: {
      heading: f.text("Headline", { max: 120 }),
      lead: f.textarea("Intro", { max: 300 }),
      linkLabel: f.text("Link to all tours", { max: 60 }),
      endLabel: f.text("End card: label", { max: 40 }),
      endHeading: f.text("End card: headline", { max: 120 }),
      endBody: f.textarea("End card: text", { max: 300 }),
      endLinkLabel: f.text("End card: link", { max: 60 }),
    },
    defaults: {
      heading: "Multi-day private Himalayan tours",
      lead: "Private vehicles with fuel, highway tolls, and driver accommodation included in one AUD total.",
      linkLabel: "See all tours",
      endLabel: "Full catalog",
      endHeading: "See all private tours & custom overland quotes",
      endBody:
        "Upper Mustang permits, Pokhara loops, and multi-day family itineraries built to your dates.",
      endLinkLabel: "Browse all tours",
    },
  }),

  "home.transfers": section({
    group: "home",
    title: "Airport transfers section",
    description: "Heading above the airport fares. Fares live under Airport Transfers.",
    previewHref: "/#transfers",
    fields: {
      heading: f.text("Headline", { max: 120 }),
      lead: f.textarea("Intro", { max: 300 }),
      linkLabel: f.text("Link to all routes", { max: 60 }),
    },
    defaults: {
      heading: "Fixed-rate Nepal airport transfers",
      lead: "Per-vehicle AUD fares from Kathmandu (KTM), Pokhara (PKR), and Bhairahawa (BWA) with live flight tracking and 60 minutes arrival waiting.",
      linkLabel: "All airport routes",
    },
  }),

  "home.journal": section({
    group: "home",
    title: "Travel guide section",
    description: "Heading above the latest travel guide articles.",
    previewHref: "/#journal",
    fields: {
      heading: f.text("Headline", { max: 120 }),
      lead: f.textarea("Intro", { max: 300 }),
      linkLabel: f.text("Link to all guides", { max: 60 }),
    },
    defaults: {
      heading: "Nepal travel guide and road notes",
      lead: "Practical planning articles on mountain vehicles, seasonal routes, and arriving at Kathmandu airport.",
      linkLabel: "Read all guides",
    },
  }),

  "home.faq": section({
    group: "home",
    title: "FAQ section",
    description: "Text beside the homepage FAQ. Questions live under FAQ & Guides.",
    previewHref: "/#faq",
    fields: {
      label: f.text("Label", { max: 40 }),
      heading: f.text("Headline", { max: 120 }),
      lead: f.textarea("Intro", { max: 300 }),
      primaryCta: f.link("Button"),
      secondaryLink: f.link("Text link"),
    },
    defaults: {
      label: "Support & Booking",
      heading: "Questions before you book",
      lead: "Arranging Nepal transport for yourself or for parents from Australia? Five direct answers.",
      primaryCta: { label: "Contact dispatch", href: "/contact" },
      secondaryLink: { label: "Read all questions", href: "/faq" },
    },
  }),

  "home.how": section({
    group: "home",
    title: "How booking works",
    description: "The three pinned steps with their photos.",
    previewHref: "/#how",
    tokens: ["holdMinutes"],
    fields: {
      heading: f.text("Headline", { max: 120 }),
      steps: f.list("Steps", stepFields, { itemLabel: "step", minItems: 3, maxItems: 3 }),
      link: f.link("Link under the steps"),
      images: f.list("Photos", { image: f.image("Photo") }, { itemLabel: "photo", minItems: 3, maxItems: 3 }),
    },
    defaults: {
      heading: "How a booking works in three steps",
      steps: [
        {
          title: "Select your vehicle or fixed transfer",
          body: "Filter by seats, luggage space, and road grade. Every vehicle hire and airport route shows its exact AUD total upfront.",
        },
        {
          title: "Book and pay securely in AUD",
          body: "Pay through hosted Stripe Checkout from your Himalaya Wheels account. Your checkout link stays open for {holdMinutes} minutes.",
        },
        {
          title: "Meet your driver on Nepal Time",
          body: "Your booking reference, AUD receipt, and cancellation link arrive by email. Share your flight number for live arrival tracking.",
        },
      ],
      link: { label: "Compare vehicles and rates", href: "/vehicles" },
      images: [
        {
          image: {
            url: "/assets/img/photo-f132312299.jpg",
            alt: "Annapurna massif peaks illuminated by dawn light above deep blue foothills",
          },
        },
        {
          image: {
            url: "/assets/img/photo-f103454712-960.jpg",
            alt: "Snow-covered Himalayan summits rising above valley cloud under a clear blue sky",
          },
        },
        {
          image: {
            url: "/assets/img/photo-f55193664.jpg",
            alt: "Hilltop rooftops in Nagarkot silhouetted before the eastern Himalayan range at sunrise",
          },
        },
      ],
    },
  }),

  "home.closing": section({
    group: "home",
    title: "Closing banner",
    description: "The mountain banner above the homepage footer.",
    previewHref: "/#contact",
    tokens: ["freeCancellationHours"],
    fields: {
      eyebrow: f.text("Eyebrow", { max: 80 }),
      heading: f.text("Headline", { max: 80 }),
      lead: f.textarea("Text", { max: 300 }),
      primary: f.link("Main button"),
      secondary: f.link("Second button"),
      background: f.image("Background image"),
    },
    defaults: {
      eyebrow: "Kathmandu · Pokhara · Upper Mustang",
      heading: "Book a vehicle in Nepal",
      lead: "Fixed AUD rates via Stripe Checkout, licensed local drivers, and free cancellation {freeCancellationHours} hours before Nepal Time pickup.",
      primary: { label: "Book a vehicle", href: "/book" },
      secondary: { label: "Request flight quote", href: "/flight-inquiry" },
      background: { url: "/assets/img/hero-layer-mountains.webp", alt: "" },
    },
  }),

  "page.vehicles": section({
    group: "pages",
    title: "Vehicles page",
    description: "Header, badges and closing banner on /vehicles.",
    previewHref: "/vehicles",
    tokens: ["freeCancellationHours"],
    fields: {
      ...seoFields,
      ...heroFields,
      chips: f.lines("Badges", { maxItems: 4, maxLength: 60 }),
      heroImage: f.image("Header photo"),
      ...ctaFields,
    },
    defaults: {
      metaTitle: "Vehicles With Driver",
      metaDescription:
        "Browse chauffeur-driven sedans, 4WD jeeps, vans, buses, luxury SUVs, and electric vehicles available across Nepal in AUD.",
      eyebrow: "Chauffeur-Driven Fleet",
      heading: "Every road in Nepal, with a local driver",
      lead: "Daily rates are per 24-hour block in AUD and include a vetted Nepali driver. Choose quiet electric SUVs for Kathmandu Valley or high-clearance 4WDs for mountain passes.",
      chips: [
        "Licensed driver included",
        "Enquiry-based · No upfront payment",
        "Free cancellation {freeCancellationHours}h prior (NPT)",
      ],
      heroImage: {
        url: "/images/editorial/fleet-4wd.jpg",
        alt: "Private 4WD vehicle overlooking the Nepal Himalaya",
      },
      ctaEyebrow: "Custom Logistics",
      ctaHeading: "Not sure which vehicle fits your route?",
      ctaBody:
        "Tell us your destinations, passenger count, and luggage — our Kathmandu dispatch team will match the right chassis and driver.",
      ctaPrimary: { label: "Request vehicle quote", href: "/book?service=rental" },
      ctaSecondary: { label: "Ask dispatch", href: "/contact" },
    },
  }),

  "page.tours": section({
    group: "pages",
    title: "Tours page",
    description: "Header and closing banner on /tours.",
    previewHref: "/tours",
    fields: {
      ...seoFields,
      ...heroFields,
      heroCta: f.link("Header button"),
      heroChip: f.text("Header badge", { max: 80 }),
      heroImage: f.image("Header photo"),
      ...ctaFields,
    },
    defaults: {
      metaTitle: "Multi-Day Jeep Tours in Nepal",
      metaDescription:
        "Explore private multi-day 4WD overland tours across Pokhara, Upper Mustang, Nagarkot, and Chitwan with transparent group pricing in AUD.",
      eyebrow: "Private Overland Expeditions",
      heading: "Multi-day jeep tours across the Himalaya",
      lead: "Priced per private vehicle and mountain driver — never per person — so your group sets the pace, departure date, and scenic stops.",
      heroCta: { label: "Plan a custom itinerary", href: "/book?service=custom" },
      heroChip: "Pokhara · Upper Mustang · Chitwan · Nagarkot",
      heroImage: {
        url: "/images/editorial/tour-mustang.jpg",
        alt: "Overland 4WD expedition through Upper Mustang in Nepal",
      },
      ctaEyebrow: "Tailored Overland",
      ctaHeading: "Want to combine Pokhara, Chitwan, or Mustang?",
      ctaBody:
        "Share your travel dates and places to visit — our Kathmandu dispatch team will build a private 4WD itinerary with transparent AUD pricing.",
      ctaPrimary: { label: "Build custom route", href: "/book?service=custom" },
      ctaSecondary: { label: "Browse 4WD fleet", href: "/vehicles" },
    },
  }),

  "page.airportTransfer": section({
    group: "pages",
    title: "Airport transfers page",
    description: "Header, arrival steps and closing banner on /airport-transfer.",
    previewHref: "/airport-transfer",
    tokens: ["freeCancellationHours"],
    fields: {
      ...seoFields,
      ...heroFields,
      chips: f.lines("Header highlights", { maxItems: 3, maxLength: 60 }),
      heroImage: f.image("Header photo"),
      stepsEyebrow: f.text("Steps: eyebrow", { max: 60 }),
      stepsHeading: f.text("Steps: headline", { max: 120 }),
      steps: f.list("Arrival steps", stepFields, { itemLabel: "step", minItems: 1, maxItems: 6 }),
      ...ctaFields,
    },
    defaults: {
      metaTitle: "Nepal Airport Transfers (KTM, Pokhara & Bhairahawa)",
      metaDescription:
        "Fixed-rate private airport pickups and drop-offs across Kathmandu, Pokhara, and Bhairahawa. Flight monitoring, 60 min free waiting, and AUD Stripe checkout.",
      eyebrow: "Fixed-Rate Corridors · 24/7 Same Price",
      heading: "Private airport transfers in Nepal",
      lead: "Step outside Tribhuvan (KTM), Pokhara (PKR), or Bhairahawa (BWA) to a vetted local driver holding your name. Zero negotiation, fixed AUD fares.",
      chips: ["Live flight tracking", "60 min free arrival wait", "Free {freeCancellationHours}h cancellation"],
      heroImage: {
        url: "/images/editorial/fleet-sedan-valley.jpg",
        alt: "Private airport transfer sedan ready in Kathmandu Valley",
      },
      stepsEyebrow: "Arrival Experience",
      stepsHeading: "From touchdown to your hotel door",
      steps: [
        {
          title: "Flight tracked in real time",
          body: "Add your flight number at checkout. If your flight lands early or faces a delay, your driver’s arrival time shifts automatically.",
        },
        {
          title: "Meet outside arrivals (60 min wait)",
          body: "Take your time through visa-on-arrival and baggage claim. Your driver waits outside the terminal with a printed nameboard and WhatsApp contact.",
        },
        {
          title: "Fixed-rate door-to-door",
          body: "Airport parking, tolls, and night arrivals are already included in your AUD Stripe receipt — nothing extra to pay in cash.",
        },
      ],
      ctaEyebrow: "One-Way & City Transfers",
      ctaHeading: "Need a one-way or inter-city transfer?",
      ctaBody:
        "Book fixed-price one-way transfers between Kathmandu, Nagarkot, Pokhara, Chitwan, and Lumbini — or request a custom route to any address in Nepal.",
      ctaPrimary: { label: "Book city / one-way transfer", href: "/book?service=city_transfer" },
      ctaSecondary: { label: "Airplane ticket enquiry", href: "/flight-inquiry" },
    },
  }),

  "page.travelGuide": section({
    group: "pages",
    title: "Travel guide page",
    description: "Header on /travel-guide. Articles live under FAQ & Guides.",
    previewHref: "/travel-guide",
    fields: { ...seoFields, ...heroFields },
    defaults: {
      metaTitle: "Nepal Travel Guide",
      metaDescription:
        "Practical planning articles on Nepal road travel, choosing the right vehicle, and navigating Kathmandu and Pokhara airport transfers.",
      eyebrow: "Journal & Road Notes",
      heading: "Nepal travel guide",
      lead: "Practical notes from our drivers on mountain road conditions, vehicle choice, and arriving smoothly at Kathmandu and Pokhara airports.",
    },
  }),

  "page.faq": section({
    group: "pages",
    title: "FAQ page",
    description: "Header and help card on /faq. Questions live under FAQ & Guides.",
    previewHref: "/faq",
    tokens: ["freeCancellationHours"],
    fields: {
      ...seoFields,
      ...heroFields,
      helpBadge: f.text("Help card: status line", { max: 60 }),
      helpHeading: f.text("Help card: headline", { max: 80 }),
      helpBody: f.textarea("Help card: text", { max: 300 }),
      helpPrimary: f.link("Help card: button"),
      helpSecondary: f.link("Help card: text link"),
    },
    defaults: {
      metaTitle: "Frequently Asked Questions",
      metaDescription:
        "Answers to common questions about chauffeur-driven vehicle rentals, AUD Stripe payments, Nepal airport transfers, and cancellations.",
      eyebrow: "Support & Clarity",
      heading: "Frequently asked questions",
      lead: "Straight answers on licensed drivers, AUD Stripe checkout, Nepal Time scheduling, and free {freeCancellationHours}-hour cancellation.",
      helpBadge: "Kathmandu & Perth dispatch",
      helpHeading: "Still have a question?",
      helpBody: "Message our team for custom highland routes, family pickups, or domestic Nepal flights.",
      helpPrimary: { label: "Contact dispatch", href: "/contact" },
      helpSecondary: { label: "Read cancellation policy →", href: "/cancellation-policy" },
    },
  }),

  "page.flightInquiry": section({
    group: "pages",
    title: "Flight inquiry page",
    description: "Header, selling points and form intro on /flight-inquiry.",
    previewHref: "/flight-inquiry",
    fields: {
      ...seoFields,
      ...heroFields,
      points: f.list("Selling points", stepFields, { itemLabel: "point", minItems: 1, maxItems: 4 }),
      formEyebrow: f.text("Form: eyebrow", { max: 60 }),
      formHeading: f.text("Form: headline", { max: 120 }),
      formLead: f.text("Form: intro", { max: 200 }),
    },
    defaults: {
      metaTitle: "Nepal Flight Inquiry",
      metaDescription:
        "Request a free quote for international flights to Kathmandu or Nepal domestic hops (Pokhara, Lukla, Bharatpur) bundled with airport pickup.",
      eyebrow: "Free Quote · No Online Payment",
      heading: "Nepal flight inquiry",
      lead: "Planning international flights from Australia to Kathmandu or domestic Nepal hops (Pokhara, Lukla, Bharatpur)? Share your dates and we will follow up with partner flight options and optional private airport pickups.",
      points: [
        {
          title: "International & domestic legs",
          body: "Perth / Sydney / Melbourne to KTM, plus KTM ↔ PKR, LUA, BHR, and BWA.",
        },
        {
          title: "Coordinated airport pickup",
          body: "Pair your arrival with a fixed-rate private driver who tracks your flight.",
        },
        {
          title: "Tracked in your dashboard",
          body: "Use your account email to follow quote progress under My Account → Inquiries.",
        },
      ],
      formEyebrow: "Itinerary Request",
      formHeading: "Share your flight dates",
      formLead: "No card required — we confirm fare availability and AUD pricing by email.",
    },
  }),

  "page.book": section({
    group: "pages",
    title: "Booking page",
    description: "Header on /book above the booking form.",
    previewHref: "/book",
    tokens: ["freeCancellationHours"],
    fields: {
      ...seoFields,
      ...heroFields,
      chips: f.lines("Badges", { maxItems: 3, maxLength: 60 }),
    },
    defaults: {
      metaTitle: "Book a Transfer, Tour or Submit an Enquiry",
      metaDescription:
        "Pay online in AUD for fixed-price airport transfers, city transfers, and tour packages, or submit a free enquiry for vehicle rentals, airplane tickets, and custom trips.",
      eyebrow: "Bookings & Enquiries",
      heading: "Plan your Nepal journey",
      lead: "Instant AUD Stripe Checkout for fixed-price airport transfers, city transfers, and tour packages. Submit a no-obligation enquiry for vehicle rentals, airplane tickets, and custom trips.",
      chips: ["AUD Stripe Checkout", "Nepal Time (UTC+05:45)", "{freeCancellationHours}h free cancellation"],
    },
  }),

  "page.contact": section({
    group: "pages",
    title: "Contact page",
    description: "Text on /contact. Email, phone and address are set under Settings.",
    previewHref: "/contact",
    fields: {
      ...seoFields,
      badge: f.text("Status line", { max: 60 }),
      heading: f.text("Headline", { max: 120 }),
      lead: f.textarea("Intro", { max: 300 }),
      hours: f.text("Opening hours", { max: 120 }),
      formEyebrow: f.text("Form: eyebrow", { max: 60 }),
      formHeading: f.text("Form: headline", { max: 120 }),
      formLead: f.text("Form: intro", { max: 200 }),
    },
    defaults: {
      metaTitle: "Contact Us",
      metaDescription:
        "Get in touch with Himalaya Wheels for Nepal vehicle bookings, custom itineraries, or domestic flight inquiries.",
      badge: "Dispatch active · NPT (UTC+05:45)",
      heading: "Contact Himalaya Wheels",
      lead: "Advice on mountain 4WDs, multi-day overland routes, or coordinating airport pickups for family arriving in Nepal.",
      hours: "Daily 08:00 – 19:00 Nepal Time (24/7 for active pickups)",
      formEyebrow: "Direct Message",
      formHeading: "Send a message to dispatch",
      formLead: "We reply within a few hours during Nepal Time dispatch hours.",
    },
  }),

  "legal.privacy": section({
    group: "legal",
    title: "Privacy policy",
    description: "The /privacy-policy page.",
    previewHref: "/privacy-policy",
    fields: legalFields,
    defaults: {
      metaTitle: "Privacy Policy",
      metaDescription: "How Himalaya Wheels collects, uses, and protects your booking information.",
      eyebrow: "Legal & Privacy",
      title: "Privacy Policy",
      subtitle: "Effective date: 2026",
      body: [
        "## 1. Information we collect",
        "When you make a booking or inquiry, we collect only the details needed to coordinate your transport in Nepal: your name, email address, phone/WhatsApp number, pickup and drop-off locations, travel dates, passenger count, and optional flight number.",
        "## 2. Payment card security",
        "All online payments are processed exclusively through hosted Stripe Checkout in Australian Dollars (AUD). Himalaya Wheels never collects, processes, or stores your payment card numbers.",
        "## 3. Data minimization & retention",
        "We do not collect passport or government ID numbers for standard driver-included rentals or airport transfers. Booking records and receipts are retained solely for trip fulfilment, accounting, and customer support. Questions? [Contact our team](/contact).",
      ].join("\n\n"),
    },
  }),

  "legal.terms": section({
    group: "legal",
    title: "Terms & conditions",
    description: "The /terms page.",
    previewHref: "/terms",
    fields: legalFields,
    defaults: {
      metaTitle: "Terms & Conditions",
      metaDescription:
        "Booking terms for chauffeur-driven vehicle rentals, transfers, and tours with Himalaya Wheels.",
      eyebrow: "Legal & Terms",
      title: "Terms & Conditions",
      subtitle: "Effective date: 2026",
      body: [
        "## 1. Chauffeur-driven service",
        "Every vehicle hired through Himalaya Wheels is supplied with a licensed local driver. Self-drive hire is not offered. Drivers operate in accordance with Nepalese road and safety regulations.",
        "## 2. Pricing & confirmation",
        "All prices are quoted and charged in Australian Dollars (AUD). Submitting a booking opens a secure Stripe Checkout, which stays open for a limited time. A booking is confirmed only once Stripe payment succeeds.",
        "## 3. Operational timezone & cancellations",
        "All pickup times, return times, and cancellation cut-offs are measured in Nepal Time (Asia/Kathmandu, UTC+05:45). See our [Cancellation & Refund Policy](/cancellation-policy) for refund eligibility.",
      ].join("\n\n"),
    },
  }),

  "legal.cancellation": section({
    group: "legal",
    title: "Cancellation & refund policy",
    description: "The /cancellation-policy page.",
    previewHref: "/cancellation-policy",
    tokens: ["freeCancellationHours"],
    fields: legalFields,
    defaults: {
      metaTitle: "Cancellation & Refund Policy",
      metaDescription: "Free cancellation window and AUD refund process for Himalaya Wheels bookings.",
      eyebrow: "Booking Terms",
      title: "Cancellation & Refund Policy",
      subtitle: "All cancellation windows are evaluated in Nepal Time (Asia/Kathmandu, UTC+05:45).",
      body: [
        "## 1. Free cancellation up to {freeCancellationHours} hours before pickup",
        "You may cancel a confirmed booking at no charge up to **{freeCancellationHours} hours** before your scheduled pickup time in Nepal Time (Asia/Kathmandu, UTC+05:45).",
        "## 2. How refunds are issued",
        "Use the secure booking link in your confirmation email (or your [account dashboard](/account/bookings)) to submit a cancellation. Your cancellation timestamp is recorded immediately to lock in free-window eligibility, and our team processes approved AUD refunds back to your original Stripe payment method.",
        "## 3. Late cancellations & flight changes",
        "Cancellations made less than {freeCancellationHours} hours before pickup may be subject to driver and vehicle dispatch costs. [Contact our dispatch team](/contact) if your flight or itinerary changes unexpectedly — we will always do our best to reschedule.",
      ].join("\n\n"),
    },
  }),
} as const;

export type SiteContentKey = keyof typeof SITE_SECTIONS;
export type SiteSection<K extends SiteContentKey> = (typeof SITE_SECTIONS)[K];
export type SiteContentValue<K extends SiteContentKey> = SiteSection<K>["defaults"];
export type SiteContent = { [K in SiteContentKey]: SiteContentValue<K> };

export const SITE_CONTENT_KEYS = Object.keys(SITE_SECTIONS) as SiteContentKey[];

export function isSiteContentKey(key: string): key is SiteContentKey {
  return Object.hasOwn(SITE_SECTIONS, key);
}

/** Built-in photos offered in the content image picker. */
export const SITE_IMAGE_LIBRARY: readonly { url: string; alt: string }[] = [
  { url: "/images/editorial/fleet-4wd.jpg", alt: "Private 4WD vehicle overlooking the Nepal Himalaya" },
  { url: "/images/editorial/fleet-sedan-valley.jpg", alt: "Private sedan in Kathmandu Valley" },
  { url: "/images/editorial/tour-mustang.jpg", alt: "Overland 4WD expedition through Upper Mustang in Nepal" },
  { url: "/images/editorial/hero-himalaya-road.jpg", alt: "Mountain road winding below the Himalaya" },
  { url: "/assets/img/editorial-fleet-executive.jpg", alt: "Private SUV parked in a brick courtyard in Kathmandu Valley" },
  { url: "/assets/img/editorial-fleet-van.jpg", alt: "Touring van ready for a group trip in Nepal" },
  { url: "/assets/img/photo-f132312299.jpg", alt: "Annapurna massif peaks illuminated by dawn light above deep blue foothills" },
  { url: "/assets/img/photo-f103454712.jpg", alt: "Snow-covered Himalayan summits rising above valley cloud under a clear blue sky" },
  { url: "/assets/img/photo-f55193664.jpg", alt: "Hilltop rooftops in Nagarkot silhouetted before the eastern Himalayan range at sunrise" },
  { url: "/assets/img/photo-f78726096.jpg", alt: "Wooden boats on Phewa Lake in Pokhara at golden sunset" },
  { url: "/assets/img/photo-f59403625.jpg", alt: "Morning mist drifting across the Rapti River in Chitwan at first light" },
  { url: "/assets/img/photo-f103068772.jpg", alt: "Boudhanath Stupa with prayer flags in Kathmandu" },
  { url: "/assets/img/hero-layer-mountains.webp", alt: "" },
];

/** Pre-generated responsive variants for built-in photos. */
const SRCSET_BY_URL: Record<string, string> = {
  "/assets/img/photo-f132312299.jpg":
    "/assets/img/photo-f132312299-500.jpg 500w, /assets/img/photo-f132312299-960.jpg 960w, /assets/img/photo-f132312299.jpg 1280w",
  "/assets/img/photo-f103454712-960.jpg":
    "/assets/img/photo-f103454712-500.jpg 500w, /assets/img/photo-f103454712-960.jpg 960w, /assets/img/photo-f103454712.jpg 1280w",
  "/assets/img/photo-f103454712.jpg":
    "/assets/img/photo-f103454712-500.jpg 500w, /assets/img/photo-f103454712-960.jpg 960w, /assets/img/photo-f103454712.jpg 1280w",
  "/assets/img/photo-f55193664.jpg":
    "/assets/img/photo-f55193664-500.jpg 500w, /assets/img/photo-f55193664-960.jpg 960w, /assets/img/photo-f55193664.jpg 1280w",
};

export function srcSetFor(url: string): string | undefined {
  return SRCSET_BY_URL[url];
}
