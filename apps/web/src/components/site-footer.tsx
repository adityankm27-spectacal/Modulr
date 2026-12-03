import Link from "next/link";
import { FairyLights } from "@/components/festive/christmas";
import { Logo } from "@/components/logo";

const links = [
  { href: "/subjects", label: "Subjects" },
  { href: "/pricing", label: "Pricing" },
  { href: "/terms", label: "Terms" },
  { href: "/privacy", label: "Privacy" },
  { href: "/refunds", label: "Refunds" },
  { href: "/delivery", label: "Delivery" },
  { href: "/contact", label: "Contact" },
];

export function SiteFooter({ festive = false }: { festive?: boolean }) {
  return (
    <footer className="mt-auto border-t-[3px] border-line bg-card">
      {festive ? <FairyLights /> : null}
      <div className="mx-auto flex max-w-6xl flex-col gap-x-6 gap-y-1 px-4 py-2 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <Logo festive={festive} />
          <p className="text-xs text-muted-foreground">
            Independent learning platform, not affiliated with any college or university.
          </p>
          {festive ? (
            <p className="text-xs font-extrabold">Merry Christmas and happy revising</p>
          ) : null}
        </div>
        <nav aria-label="Footer">
          <ul className="flex flex-wrap gap-x-4">
            {links.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  // Rarely opened, so not loaded in the background on every page view.
                  prefetch={false}
                  className="inline-flex min-h-11 items-center text-sm font-bold text-muted-foreground hover:text-foreground"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </footer>
  );
}
