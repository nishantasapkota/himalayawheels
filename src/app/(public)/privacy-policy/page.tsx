import { LegalPage, legalMetadata } from "@/components/public/legal-page";

export function generateMetadata() {
  return legalMetadata("legal.privacy");
}

export default function PrivacyPolicyPage() {
  return <LegalPage sectionKey="legal.privacy" />;
}
