import { NextResponse, type NextRequest } from "next/server";
import { Resend } from "resend";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

// Returns YYYY-MM-DD for "today + offsetDays" in UTC.
function isoDate(offsetDays: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

type Row = {
  id: string;
  title: string;
  due_date: string;
  assigned_to: string | null;
  profiles: { full_name: string; email: string } | null;
};

export async function GET(request: NextRequest) {
  // --- auth: Vercel Cron sends `Authorization: Bearer <CRON_SECRET>` ---
  const auth = request.headers.get("authorization");
  if (auth !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Reminders are optional: if Resend isn't configured yet, skip quietly so
  // the deploy and cron stay healthy. Add RESEND_API_KEY later to enable them.
  const resendKey = process.env.RESEND_API_KEY;
  if (!resendKey) {
    return NextResponse.json({ ok: true, sent: 0, skipped: "RESEND_API_KEY not set" });
  }

  const supabase = createAdminClient();
  const resend = new Resend(resendKey);
  const from = process.env.REMINDER_FROM_EMAIL ?? "Family Tasks <onboarding@resend.dev>";
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "";

  const today = isoDate(0);
  const tomorrow = isoDate(1);

  const passes: { due: string; flag: "reminded_day_before" | "reminded_day_of"; phrase: string }[] = [
    { due: tomorrow, flag: "reminded_day_before", phrase: "due tomorrow" },
    { due: today, flag: "reminded_day_of", phrase: "due today" },
  ];

  let sent = 0;
  const errors: string[] = [];

  for (const pass of passes) {
    const { data, error } = await supabase
      .from("tasks")
      .select("id, title, due_date, assigned_to, profiles:profiles!tasks_assigned_to_fkey (full_name, email)")
      .eq("done", false)
      .eq("due_date", pass.due)
      .eq(pass.flag, false)
      .not("assigned_to", "is", null);

    if (error) {
      errors.push(`query ${pass.flag}: ${error.message}`);
      continue;
    }

    for (const row of (data ?? []) as unknown as Row[]) {
      const email = row.profiles?.email;
      if (!email) continue;

      const name = row.profiles?.full_name || "there";
      const link = appUrl ? `${appUrl}/tasks` : "";

      try {
        await resend.emails.send({
          from,
          to: email,
          subject: `Reminder: "${row.title}" is ${pass.phrase}`,
          html: `
            <div style="font-family: system-ui, sans-serif; font-size: 15px; color: #0f172a;">
              <p>Hi ${name},</p>
              <p>Your task <strong>${row.title}</strong> is <strong>${pass.phrase}</strong> (${row.due_date}).</p>
              ${link ? `<p><a href="${link}" style="color:#2563eb;">Open Family Tasks →</a></p>` : ""}
              <p style="color:#64748b;font-size:13px;">— Family Task Tracker</p>
            </div>`,
        });

        await supabase
          .from("tasks")
          .update({ [pass.flag]: true })
          .eq("id", row.id);

        sent++;
      } catch (e) {
        errors.push(`send ${row.id}: ${(e as Error).message}`);
      }
    }
  }

  return NextResponse.json({ ok: true, sent, errors });
}
