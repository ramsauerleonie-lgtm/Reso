import { notFound } from "next/navigation";
import { DesignSystemShowcase } from "@/components/design-system/showcase";
import { designSystemEnabled } from "@/components/design-system/enabled";

export const metadata = { robots: { index: false, follow: false } };

export default function DesignSystemPage() {
  if (!designSystemEnabled()) notFound();
  return <DesignSystemShowcase />;
}
