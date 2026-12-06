"use server";

import { revalidatePath } from "next/cache";
import { getViewer } from "@/lib/auth";
import { getBilling } from "@/lib/billing/queries";
import { GIVEAWAY, giveawayOpen } from "@/lib/giveaway";
import { createClient } from "@/lib/supabase/server";

export interface GiveawayState {
  registered: boolean;
  error: string | null;
}

const ALREADY_REGISTERED = "23505";

/** Registers the signed-in subscriber for the current draw. Registering twice is fine. */
export async function registerForGiveaway(
  _prev: GiveawayState,
  _formData: FormData,
): Promise<GiveawayState> {
  const viewer = await getViewer();
  if (!viewer) return { registered: false, error: "Please sign in again to register." };
  if (!giveawayOpen()) {
    return { registered: false, error: "Sorry, registrations for this draw have closed." };
  }
  const { hasSubscriptionAccess } = await getBilling(viewer.userId);
  if (!hasSubscriptionAccess) {
    return { registered: false, error: "This giveaway is for Modulr subscribers only." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("giveaway_entries")
    .insert({ giveaway: GIVEAWAY.id, user_id: viewer.userId });

  if (error && error.code !== ALREADY_REGISTERED) {
    console.error(error);
    return { registered: false, error: "Something went wrong. Please try again." };
  }

  revalidatePath("/home");
  revalidatePath("/admin/giveaway");
  return { registered: true, error: null };
}
