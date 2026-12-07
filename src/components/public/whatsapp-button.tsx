import { MessageCircle } from "lucide-react";
import { buildWhatsAppUrl } from "@/lib/formatters";

export function WhatsAppButton({ phoneNumber }: { phoneNumber: string }) {
  const href = buildWhatsAppUrl(
    phoneNumber,
    "Hi Himalaya Wheels, I'd like help planning a vehicle or transfer in Nepal.",
  );

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with Himalaya Wheels on WhatsApp"
      className="fixed bottom-6 right-6 z-40 inline-flex items-center gap-2.5 rounded-full border border-white/15 bg-[#141819] px-4 py-3 text-xs font-semibold tracking-wide text-white shadow-xl shadow-black/20 transition-colors duration-200 hover:bg-[#22292b] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
    >
      <span className="h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" />
      <MessageCircle className="h-4 w-4" aria-hidden="true" />
      <span className="hidden sm:inline">WhatsApp Concierge</span>
    </a>
  );
}
