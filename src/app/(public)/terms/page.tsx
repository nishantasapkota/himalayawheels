import { LegalPage, legalMetadata } from "@/components/public/legal-page";

export function generateMetadata() {
  return legalMetadata("legal.terms");
}

export default function TermsPage() {
  return <LegalPage sectionKey="legal.terms" />;
}
