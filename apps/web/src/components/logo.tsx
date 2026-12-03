import { colors } from "@modulr/shared/brand";
import { SantaHat } from "@/components/festive/christmas";
import { cn } from "@/lib/utils";

/**
 * "The Stack" mark: three stacked rounded bars (spec §3). Drawn inline until the
 * final logo kit is added to packages/shared/brand.
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={cn("size-8", className)}>
      <rect
        x="3"
        y="4"
        width="26"
        height="7"
        rx="3.5"
        fill={colors.sunflower}
        className="transition-[translate] duration-300 ease-out group-hover/logo:translate-x-[3px]"
      />
      <rect
        x="3"
        y="12.5"
        width="26"
        height="7"
        rx="3.5"
        fill={colors.periwinkle}
        className="transition-[translate] duration-300 ease-out group-hover/logo:-translate-x-[3px]"
      />
      <rect
        x="3"
        y="21"
        width="26"
        height="7"
        rx="3.5"
        fill={colors.cobalt}
        className="transition-[translate] duration-300 ease-out group-hover/logo:translate-x-[3px]"
      />
    </svg>
  );
}

export function Logo({ className, festive = false }: { className?: string; festive?: boolean }) {
  return (
    <span className={cn("group/logo inline-flex items-center gap-2", className)}>
      {festive ? (
        <span className="relative inline-flex">
          <LogoMark />
          <SantaHat />
        </span>
      ) : (
        <LogoMark />
      )}
      <span className="font-display text-xl font-black tracking-[-0.03em]">Modulr</span>
    </span>
  );
}
