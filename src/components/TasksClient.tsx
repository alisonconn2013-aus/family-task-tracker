"use client";

import { useMemo, useState, useTransition } from "react";
import type { Profile, Task } from "@/lib/types";
import { createTask, toggleTask, deleteTask } from "@/app/tasks/actions";

type Filter = "all" | "open" | "done" | "mine";

function memberName(members: Profile[], id: string | null): string {
  if (!id) return "Unassigned";
  const m = members.find((p) => p.id === id);
  return m ? m.full_name || m.email : "Unknown";
}

function dueLabel(due: string | null): { text: string; tone: string } {
  if (!due) return { text: "No due date", tone: "text-slate-400" };
  // Compare dates in local time at day granularity.
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const [y, mo, d] = due.split("-").map(Number);
  const dueDate = new Date(y, mo - 1, d);
  const diffDays = Math.round((dueDate.getTime() - today.getTime()) / 86400000);

  const formatted = dueDate.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });

  if (diffDays < 0) return { text: `Overdue · ${formatted}`, tone: "text-red-600" };
  if (diffDays === 0) return { text: "Due today", tone: "text-amber-600" };
  if (diffDays === 1) return { text: "Due tomorrow", tone: "text-amber-600" };
  return { text: `Due ${formatted}`, tone: "text-slate-500" };
}

export default function TasksClient({
  currentUserId,
  tasks,
  members,
}: {
  currentUserId: string;
  tasks: Task[];
  members: Profile[];
}) {
  const [filter, setFilter] = useState<Filter>("open");
  const [isPending, startTransition] = useTransition();

  const filtered = useMemo(() => {
    switch (filter) {
      case "open":
        return tasks.filter((t) => !t.done);
      case "done":
        return tasks.filter((t) => t.done);
      case "mine":
        return tasks.filter((t) => t.assigned_to === currentUserId);
      default:
        return tasks;
    }
  }, [tasks, filter, currentUserId]);

  return (
    <div className="space-y-6">
      {/* Add task */}
      <form
        action={(fd) => startTransition(() => createTask(fd))}
        className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200"
      >
        <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto]">
          <input
            name="title"
            required
            placeholder="What needs doing?"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500"
          />
          <select
            name="assigned_to"
            defaultValue={currentUserId}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500"
          >
            <option value="">Unassigned</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.full_name || m.email}
              </option>
            ))}
          </select>
          <input
            type="date"
            name="due_date"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500"
          />
        </div>
        <div className="mt-3 flex justify-end">
          <button
            type="submit"
            disabled={isPending}
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            Add task
          </button>
        </div>
      </form>

      {/* Filters */}
      <div className="flex flex-wrap gap-2">
        {(["open", "mine", "done", "all"] as Filter[]).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`rounded-full px-3 py-1 text-sm font-medium capitalize ${
              filter === f
                ? "bg-slate-900 text-white"
                : "bg-white text-slate-600 ring-1 ring-slate-300 hover:bg-slate-100"
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      {/* List */}
      {filtered.length === 0 ? (
        <p className="rounded-2xl bg-white p-8 text-center text-sm text-slate-400 ring-1 ring-slate-200">
          Nothing here. Add a task above.
        </p>
      ) : (
        <ul className="space-y-2">
          {filtered.map((task) => {
            const due = dueLabel(task.due_date);
            return (
              <li
                key={task.id}
                className="flex items-center gap-3 rounded-xl bg-white p-3 shadow-sm ring-1 ring-slate-200"
              >
                <input
                  type="checkbox"
                  checked={task.done}
                  onChange={(e) =>
                    startTransition(() => toggleTask(task.id, e.target.checked))
                  }
                  className="h-5 w-5 shrink-0 rounded border-slate-300 text-slate-900 focus:ring-slate-500"
                />
                <div className="min-w-0 flex-1">
                  <p
                    className={`truncate text-sm font-medium ${
                      task.done ? "text-slate-400 line-through" : "text-slate-900"
                    }`}
                  >
                    {task.title}
                  </p>
                  <p className="text-xs text-slate-500">
                    {memberName(members, task.assigned_to)}
                    {" · "}
                    <span className={task.done ? "text-slate-400" : due.tone}>
                      {task.done ? "Done" : due.text}
                    </span>
                  </p>
                </div>
                <button
                  onClick={() => startTransition(() => deleteTask(task.id))}
                  aria-label="Delete task"
                  className="shrink-0 rounded-lg px-2 py-1 text-xs font-medium text-slate-400 hover:bg-red-50 hover:text-red-600"
                >
                  Delete
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
