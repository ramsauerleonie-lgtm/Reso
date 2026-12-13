import { ChevronLeft } from "lucide-react";
import { Link } from "@/i18n/navigation";

/** Zurück-Link oberhalb von Unterseiten (kein Hamburger, klare Wege zurück). */
export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="mb-3 inline-flex min-h-11 items-center gap-1 rounded-sm pr-2 text-small font-medium text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-ring"
    >
      <ChevronLeft aria-hidden className="size-5" />
      {label}
    </Link>
  );
}
