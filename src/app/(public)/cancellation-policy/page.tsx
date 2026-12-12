import { LegalPage, legalMetadata } from "@/components/public/legal-page";

export function generateMetadata() {
  return legalMetadata("legal.cancellation");
}

export default function CancellationPolicyPage() {
  return <LegalPage sectionKey="legal.cancellation" />;
}
