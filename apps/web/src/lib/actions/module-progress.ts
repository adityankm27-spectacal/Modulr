"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getViewer } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

const schema = z.object({
  subjectId: z.uuid(),
  moduleId: z.uuid(),
  done: z.boolean(),
});

export type ModuleDoneResult = { ok: true } | { ok: false; error: string };

/**
 * Marks a module done (or not) for the signed-in student. Row-level security only lets
 * students write their own rows, for modules they can open.
 */
export async function setModuleDone(input: {
  subjectId: string;
  moduleId: string;
  done: boolean;
}): Promise<ModuleDoneResult> {
  const viewer = await getViewer();
  if (!viewer) return { ok: false, error: "Sign in to track your progress." };
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Something went wrong. Please try again." };
  const { subjectId, moduleId, done } = parsed.data;

  const supabase = await createClient();
  const { error } = done
    ? await supabase
        .from("module_completion")
        .upsert(
          { user_id: viewer.userId, module_id: moduleId },
          { onConflict: "user_id,module_id", ignoreDuplicates: true },
        )
    : await supabase
        .from("module_completion")
        .delete()
        .eq("user_id", viewer.userId)
        .eq("module_id", moduleId);
  if (error) {
    console.error(error);
    return { ok: false, error: "Couldn't save that. Please try again." };
  }
  revalidatePath(`/subjects/${subjectId}`, "layout");
  return { ok: true };
}
