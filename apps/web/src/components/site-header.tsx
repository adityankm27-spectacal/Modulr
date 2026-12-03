import { CircleUserRound } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { IntentLink } from "@/components/intent-link";
import { FairyLights, SnowCap } from "@/components/festive/christmas";
import { Logo } from "@/components/logo";
import { SessionWatch } from "@/components/session-watch";
import { getViewer, isAdmin } from "@/lib/auth";
import { isChristmasTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";

// Header links load as soon as the pointer, a finger or the keyboard reaches them, so a page
// view doesn't also render the pages behind every header link on the server.
const navLink =
  "inline-flex min-h-11 items-center rounded-full px-1.5 text-sm font-extrabold whitespace-nowrap text-foreground transition-colors hover:bg-muted sm:px-3 relative after:absolute after:inset-x-3 after:bottom-1.5 after:h-[3px] after:origin-left after:scale-x-0 after:rounded-full after:bg-cobalt after:transition-transform after:duration-300 hover:after:scale-x-100";

export async function SiteHeader() {
  const [viewer, festive] = await Promise.all([getViewer(), isChristmasTheme()]);

  return (
    <header className="relative z-40 px-3 pt-4 sm:px-4">
      <div className="relative mx-auto flex min-h-16 max-w-6xl items-center justify-between gap-1 rounded-full border-[3px] border-line bg-card py-1 pr-1 pl-3 shadow-[0_5px_0_0_var(--line)] motion-safe:animate-rise sm:gap-2 sm:pr-2 sm:pl-5">
        {festive ? <SnowCap /> : null}
        <IntentLink
          href={viewer ? "/home" : "/"}
          aria-label="Modulr home"
          className="shrink-0 rounded-lg"
        >
          {/* On very narrow phones the wordmark gives way so the icons always fit. */}
          <Logo festive={festive} className="max-[340px]:[&>span:last-child]:hidden" />
        </IntentLink>
        <nav aria-label="Main" className="flex shrink-0 items-center sm:gap-1">
          {viewer ? (
            <>
              <SessionWatch />
              {isAdmin(viewer) ? (
                <IntentLink href="/admin" className={cn(navLink, "hidden sm:inline-flex")}>
                  Admin
                </IntentLink>
              ) : null}
              <IntentLink href="/pricing" className={navLink}>
                Pricing
              </IntentLink>
              <IntentLink href="/home" className={navLink}>
                <span className="sm:hidden">Subjects</span>
                <span className="hidden sm:inline">My subjects</span>
              </IntentLink>
              <IntentLink
                href="/account"
                aria-label="Account"
                className={cn(buttonVariants({ variant: "ghost", size: "icon" }), "shrink-0")}
              >
                <CircleUserRound aria-hidden="true" />
              </IntentLink>
            </>
          ) : (
            <>
              <IntentLink href="/pricing" className={navLink}>
                Pricing
              </IntentLink>
              <IntentLink href="/sign-in" className={buttonVariants({ size: "sm" })}>
                Sign in
              </IntentLink>
            </>
          )}
        </nav>
      </div>
      {festive ? <FairyLights /> : null}
    </header>
  );
}
