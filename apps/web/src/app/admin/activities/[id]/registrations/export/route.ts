import {
  activity,
  activityRegistration,
  eq,
  getActivityRegistrationFields,
  serializeCsv,
  user,
} from "@qingjian/core";

import { getDb } from "@/lib/db";
import { getRolesForUser, getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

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

  const fields = getActivityRegistrationFields(act.formSchema);
  const rowsToExport = [
    [...fields.map((field) => field.label), "状态", "账号邮箱", "报名时间"],
  ];
  for (const { registration, userEmail } of rows) {
    const form = (registration.formData ?? {}) as Record<string, string | undefined>;
    rowsToExport.push([
      ...fields.map((field) => form[field.key] ?? ""),
      registration.status,
      userEmail ?? "",
      registration.createdAt.toISOString(),
    ]);
  }
  const filename = `registrations-${act.slug}.csv`;
  return new Response(serializeCsv(rowsToExport), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
