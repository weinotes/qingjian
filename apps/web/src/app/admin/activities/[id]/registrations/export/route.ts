import { eq } from "@qingjian/core";
import { activity, activityRegistration, user } from "@qingjian/core";

import { getDb } from "@/lib/db";
import { getRolesForUser, getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

function csvCell(value: string | number | null | undefined): string {
  const text = String(value ?? "");
  return `"${text.replace(/"/g, '""')}"`;
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const sessionUser = await getSessionUser();
  if (!sessionUser) return new Response("Unauthorized", { status: 401 });
  const roles = await getRolesForUser(sessionUser.id);
  if (!roles.some((role) => role === "super_admin" || role === "secretary")) {
    return new Response("Forbidden", { status: 403 });
  }

  const { id } = await context.params;
  const db = getDb();
  const actRows = await db.select().from(activity).where(eq(activity.id, id));
  const act = actRows[0];
  if (!act) return new Response("Not Found", { status: 404 });

  const rows = await db
    .select({ registration: activityRegistration, userEmail: user.email })
    .from(activityRegistration)
    .leftJoin(user, eq(activityRegistration.userId, user.id))
    .where(eq(activityRegistration.activityId, id));

  const header = ["姓名", "联系电话", "工作单位", "备注", "状态", "账号邮箱", "报名时间"];
  const lines = [header.map(csvCell).join(",")];
  for (const { registration, userEmail } of rows) {
    const form = (registration.formData ?? {}) as Record<string, string | undefined>;
    lines.push(
      [
        form.name ?? "",
        form.phone ?? "",
        form.organization ?? "",
        form.remark ?? "",
        registration.status,
        userEmail ?? "",
        registration.createdAt.toISOString(),
      ]
        .map(csvCell)
        .join(","),
    );
  }
  const csv = `\uFEFF${lines.join("\r\n")}\r\n`;
  const filename = `registrations-${act.slug}.csv`;
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
