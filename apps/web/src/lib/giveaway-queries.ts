import "server-only";
import { GIVEAWAY } from "@/lib/giveaway";
import { createClient } from "@/lib/supabase/server";

/** Whether this student has registered for the current draw. */
export async function hasGiveawayEntry(userId: string): Promise<boolean> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("giveaway_entries")
    .select("user_id")
    .eq("giveaway", GIVEAWAY.id)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;
  return data !== null;
}

export interface GiveawayEntrant {
  userId: string;
  registeredAt: string;
  name: string | null;
  email: string | null;
  college: string | null;
  branch: string | null;
  semester: number | null;
}

/** Everyone registered for the current draw, earliest first (admins only, by RLS). */
export async function getGiveawayEntrants(): Promise<GiveawayEntrant[]> {
  const supabase = await createClient();
  const { data: entries, error } = await supabase
    .from("giveaway_entries")
    .select("user_id, created_at")
    .eq("giveaway", GIVEAWAY.id)
    .order("created_at");
  if (error) throw error;
  if (entries.length === 0) return [];

  const profiles = new Map<
    string,
    {
      full_name: string | null;
      email: string | null;
      semester: number | null;
      colleges: { name: string } | null;
      branches: { name: string } | null;
    }
  >();
  // Look profiles up in batches so the URL stays short.
  for (let i = 0; i < entries.length; i += 200) {
    const ids = entries.slice(i, i + 200).map((e) => e.user_id);
    const { data, error: profileError } = await supabase
      .from("profiles")
      .select("id, full_name, email, semester, colleges(name), branches(name)")
      .in("id", ids);
    if (profileError) throw profileError;
    for (const p of data) profiles.set(p.id, p);
  }

  return entries.map((e) => {
    const p = profiles.get(e.user_id);
    return {
      userId: e.user_id,
      registeredAt: e.created_at,
      name: p?.full_name ?? null,
      email: p?.email ?? null,
      college: p?.colleges?.name ?? null,
      branch: p?.branches?.name ?? null,
      semester: p?.semester ?? null,
    };
  });
}
