"use client";

import { useState, type ReactNode } from "react";
import type { ModuleCounts, ModuleTabId } from "@/lib/module-tabs";
import { ModuleTabsNav } from "./module-tabs-nav";
import { SplitView } from "./split-view";

/**
 * The module page's tabs, switched in the browser. The server sends every tab's
 * content with the page (each streams in on its own), so changing tabs shows the
 * section at once instead of waiting on a server round trip. Only the open tab is
 * mounted, so a video stops when you leave its tab. The address bar follows along,
 * so reloading or sharing keeps the tab.
 */
export function InstantModuleTabs({
  basePath,
  initialTab,
  counts,
  hasCodeTab,
  panels,
  splitSlides,
  initialSplit = false,
}: {
  basePath: string;
  initialTab: ModuleTabId;
  counts: ModuleCounts | undefined;
  hasCodeTab: boolean;
  panels: Partial<Record<ModuleTabId, ReactNode>>;
  /** The slides shown beside the notes in split view; null when the module has none. */
  splitSlides?: ReactNode | null;
  /** `?split=1`: open the notes tab in split view. */
  initialSplit?: boolean;
}) {
  const [active, setActive] = useState(initialTab);

  function select(tab: ModuleTabId) {
    if (tab === active) return;
    setActive(tab);
    // Next's router picks up history.replaceState, so the URL and search params stay in sync.
    window.history.replaceState(null, "", tab === "videos" ? basePath : `${basePath}?tab=${tab}`);
  }

  return (
    <>
      <div className="mt-6">
        <ModuleTabsNav
          basePath={basePath}
          active={active}
          counts={counts}
          hasCodeTab={hasCodeTab}
          onSelect={select}
        />
      </div>
      <div className="mt-6">
        {active === "notes" ? (
          <SplitView slides={splitSlides ?? null} initialOpen={initialSplit}>
            {panels.notes}
          </SplitView>
        ) : (
          panels[active]
        )}
      </div>
    </>
  );
}
