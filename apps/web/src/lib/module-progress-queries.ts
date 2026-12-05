import "server-only";
import { createClient } from "@/lib/supabase/server";

/** Which of these modules the student has marked done (module_completion). */
export async function getCompletedModuleIds(
  userId: string,
  moduleIds: readonly string[],
): Promise<Set<string>> {
  if (moduleIds.length === 0) return new Set();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("module_completion")
    .select("module_id")
    .eq("user_id", userId)
    .in("module_id", [...moduleIds]);
  if (error) throw new Error(`Failed to load progress: ${error.message}`);
  return new Set(data.map((row) => row.module_id));
}
