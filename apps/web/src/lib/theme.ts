import { getSettings } from "@/lib/catalog";

/** Whether the seasonal Christmas decorations are switched on (`theme.christmas` setting). */
export async function isChristmasTheme(): Promise<boolean> {
  try {
    return (await getSettings())["theme.christmas"] === true;
  } catch {
    // Decorations are optional: never let them break a page.
    return false;
  }
}
