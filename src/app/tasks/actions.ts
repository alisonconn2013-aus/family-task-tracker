"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

async function requireUser() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");
  return { supabase, user };
}

export async function createTask(formData: FormData) {
  const { supabase, user } = await requireUser();

  const title = String(formData.get("title") ?? "").trim();
  const assignedTo = String(formData.get("assigned_to") ?? "");
  const dueDate = String(formData.get("due_date") ?? "");

  if (!title) return;

  const { error } = await supabase.from("tasks").insert({
    title,
    assigned_to: assignedTo || null,
    due_date: dueDate || null,
    created_by: user.id,
  });

  if (error) throw new Error(error.message);
  revalidatePath("/tasks");
}

export async function toggleTask(id: string, done: boolean) {
  const { supabase } = await requireUser();
  const { error } = await supabase
    .from("tasks")
    .update({ done })
    .eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/tasks");
}

export async function deleteTask(id: string) {
  const { supabase } = await requireUser();
  const { error } = await supabase.from("tasks").delete().eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/tasks");
}

export async function signOut() {
  const { supabase } = await requireUser();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
}
