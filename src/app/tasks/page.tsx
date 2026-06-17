import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Profile, Task } from "@/lib/types";
import TasksClient from "@/components/TasksClient";
import { signOut } from "./actions";

export const dynamic = "force-dynamic";

export default async function TasksPage() {
  const supabase = createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [{ data: tasks }, { data: members }] = await Promise.all([
    supabase
      .from("tasks")
      .select("*")
      .order("done", { ascending: true })
      .order("due_date", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: false }),
    supabase.from("profiles").select("id, full_name, email").order("full_name"),
  ]);

  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <header className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Family Tasks</h1>
          <p className="text-sm text-slate-500">
            Signed in as {user.email}
          </p>
        </div>
        <form action={signOut}>
          <button
            type="submit"
            className="rounded-lg px-3 py-1.5 text-sm font-medium text-slate-600 ring-1 ring-slate-300 hover:bg-slate-100"
          >
            Sign out
          </button>
        </form>
      </header>

      <TasksClient
        currentUserId={user.id}
        tasks={(tasks as Task[]) ?? []}
        members={(members as Profile[]) ?? []}
      />
    </main>
  );
}
