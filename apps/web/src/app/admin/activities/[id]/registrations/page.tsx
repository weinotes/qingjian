import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { asc, desc, eq, activity, activityRegistration, user } from "@qingjian/core";

import { cancelRegistrationAction } from "@/lib/admin/activity-actions";
import { getDb } from "@/lib/db";
import { requireAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "报名名单 · 青简管理后台" };

const statusLabels: Record<string, string> = {
  confirmed: "已确认",
  waitlisted: "候补",
  cancelled: "已取消",
  attended: "已签到",
};

export default async function ActivityRegistrationsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdmin("activities.manage");
  const { id } = await params;
  const db = getDb();
  const actRows = await db.select().from(activity).where(eq(activity.id, id));
  const act = actRows[0];
  if (!act) notFound();

  const rows = await db
    .select({
      registration: activityRegistration,
      userEmail: user.email,
    })
    .from(activityRegistration)
    .leftJoin(user, eq(activityRegistration.userId, user.id))
    .where(eq(activityRegistration.activityId, act.id))
    .orderBy(asc(activityRegistration.createdAt), desc(activityRegistration.id));

  const activeCount = rows.filter((r) =>
    ["confirmed", "attended"].includes(r.registration.status),
  ).length;

  return (
    <div>
      <p className="text-sm">
        <Link className="text-bamboo hover:underline" href="/admin/activities">
          ← 返回活动管理
        </Link>
      </p>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif-cn text-2xl font-bold">报名名单 · {act.title}</h1>
          <p className="mt-1 text-sm text-ink/60">
            共 {rows.length} 条记录，确认/签到 {activeCount} 人
            {act.capacity ? ` / 限额 ${act.capacity}` : "（不限名额）"}
          </p>
        </div>
        <a
          href={`/admin/activities/${act.id}/registrations/export`}
          className="inline-flex h-10 items-center rounded-full border border-ink/15 px-5 text-sm font-medium text-ink/80 hover:bg-ink/5"
        >
          导出 CSV
        </a>
      </div>

      {rows.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-ink/20 bg-white/40 p-10 text-center text-sm text-ink/60">
          暂无报名记录。
        </div>
      ) : (
        <ul className="mt-6 space-y-3">
          {rows.map(({ registration, userEmail }) => {
            const form = (registration.formData ?? {}) as Record<string, string | undefined>;
            return (
              <li
                key={registration.id}
                className="flex flex-col gap-3 rounded-2xl border border-ink/10 bg-white/60 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-serif-cn text-lg font-bold">{form.name ?? "—"}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                        registration.status === "confirmed" || registration.status === "attended"
                          ? "bg-bamboo/15 text-bamboo"
                          : registration.status === "waitlisted"
                            ? "bg-cinnabar/15 text-cinnabar"
                            : "bg-ink/10 text-ink/55"
                      }`}
                    >
                      {statusLabels[registration.status] ?? registration.status}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-ink/55">
                    {form.organization || "未填单位"} · {form.phone || "未填电话"}
                    {userEmail ? ` · ${userEmail}` : ""}
                    {form.remark ? ` · 备注：${form.remark}` : ""}
                  </p>
                  <p className="mt-0.5 text-xs text-ink/45">
                    报名于 {registration.createdAt.toLocaleString("zh-CN")}
                  </p>
                </div>
                {registration.status === "confirmed" || registration.status === "waitlisted" ? (
                  <form action={cancelRegistrationAction} className="shrink-0">
                    <input type="hidden" name="registrationId" value={registration.id} />
                    <input type="hidden" name="activityId" value={act.id} />
                    <button
                      type="submit"
                      className="rounded-full border border-cinnabar/30 px-3 py-1.5 text-xs font-medium text-cinnabar hover:bg-cinnabar/10"
                    >
                      取消报名
                    </button>
                  </form>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
