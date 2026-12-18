import type { Metadata } from "next";
import Link from "next/link";

import { and, auditLog, desc, eq, gte, ilike, lt, or, user } from "@qingjian/core";

import { nextCalendarDate, parseCalendarDate, shanghaiDayStart } from "@/lib/admin/date-range";
import { getDb } from "@/lib/db";
import { requireAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "操作日志 · 青简管理后台" };

const actionLabels: Record<string, string> = {
  "system.setup": "完成系统初始化",
  "settings.update_org_profile": "更新组织资料",
  "admin.create": "创建管理员",
  "admin.role.grant": "授予管理员角色",
  "admin.role.revoke": "移除管理员角色",
  "membership.approve": "通过入会申请",
  "membership.reject": "驳回入会申请",
  "member.import": "批量导入会员",
  "member.update": "更新会员档案",
  "member_type.delete": "删除会员类型",
  "fee_order.create": "创建会费订单",
  "fee_order.transfer_submitted": "提交转账信息",
  "fee_order.manual_confirm": "人工核销会费",
  "activity.create": "创建活动",
  "activity.update": "更新活动",
  "activity.delete": "删除活动",
  "activity.registration_created": "活动报名",
  "activity.registration_promoted": "候补转为正式报名",
  "activity.registration_cancelled": "取消活动报名",
  "post.delete": "删除文章",
  "category.delete": "删除栏目",
  "page.delete": "删除单页",
  "media.upload": "上传媒体",
  "media.delete": "删除媒体",
};

const targetTypeLabels: Record<string, string> = {
  activity: "活动",
  activity_registration: "活动报名",
  category: "栏目",
  fee_order: "会费订单",
  media: "媒体",
  member: "会员",
  member_type: "会员类型",
  membership_application: "入会申请",
  page: "单页",
  post: "文章",
  setting: "系统设置",
  user: "账号",
};

const targetTypes = Object.keys(targetTypeLabels);

function formatDateTime(date: Date): string {
  return date.toLocaleString("zh-CN", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
}

export default async function AdminAuditPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    action?: string;
    targetType?: string;
    from?: string;
    to?: string;
  }>;
}) {
  await requireAdmin("audit.view");
  const query = await searchParams;
  const keyword = (query.q ?? "").trim().slice(0, 100);
  const action = (query.action ?? "").trim().slice(0, 80);
  const targetType = targetTypes.includes(query.targetType ?? "") ? query.targetType : undefined;
  const from = parseCalendarDate(query.from);
  const to = parseCalendarDate(query.to);
  const hasFilters = Boolean(keyword || action || targetType || from || to);

  const where = and(
    keyword
      ? or(
          ilike(user.name, `%${keyword}%`),
          ilike(user.email, `%${keyword}%`),
          ilike(auditLog.action, `%${keyword}%`),
          ilike(auditLog.targetType, `%${keyword}%`),
          ilike(auditLog.targetId, `%${keyword}%`),
        )
      : undefined,
    action ? eq(auditLog.action, action) : undefined,
    targetType ? eq(auditLog.targetType, targetType) : undefined,
    from ? gte(auditLog.createdAt, shanghaiDayStart(from)) : undefined,
    to ? lt(auditLog.createdAt, shanghaiDayStart(nextCalendarDate(to))) : undefined,
  );

  const baseQuery = getDb()
    .select({
      log: auditLog,
      actorName: user.name,
      actorEmail: user.email,
    })
    .from(auditLog)
    .leftJoin(user, eq(auditLog.actorId, user.id));
  const rows = await (where ? baseQuery.where(where) : baseQuery)
    .orderBy(desc(auditLog.createdAt))
    .limit(200);

  return (
    <div>
      <div>
        <h1 className="font-serif-cn text-2xl font-bold">操作日志</h1>
        <p className="mt-1 text-sm text-ink/60">
          查询管理员与会员的关键操作记录，最多显示最新 200 条。
        </p>
      </div>

      <form
        action="/admin/audit"
        className="mt-5 grid gap-3 rounded-2xl border border-ink/10 bg-white/60 p-4 sm:grid-cols-2 lg:grid-cols-6"
      >
        <input
          name="q"
          defaultValue={keyword}
          placeholder="操作人 / 邮箱 / 对象 ID"
          className="h-10 rounded-xl border border-ink/15 bg-white px-3 text-sm outline-none focus:border-bamboo lg:col-span-2"
        />
        <input
          name="action"
          defaultValue={action}
          placeholder="动作，如 member.update"
          className="h-10 rounded-xl border border-ink/15 bg-white px-3 text-sm outline-none focus:border-bamboo"
        />
        <select
          name="targetType"
          defaultValue={targetType ?? ""}
          aria-label="操作对象类型"
          className="h-10 rounded-xl border border-ink/15 bg-white px-3 text-sm outline-none focus:border-bamboo"
        >
          <option value="">全部对象</option>
          {targetTypes.map((value) => (
            <option key={value} value={value}>
              {targetTypeLabels[value]}
            </option>
          ))}
        </select>
        <label className="flex items-center gap-1.5 text-xs text-ink/55">
          从
          <input
            type="date"
            name="from"
            defaultValue={from ?? ""}
            className="h-10 min-w-0 flex-1 rounded-xl border border-ink/15 bg-white px-2 text-sm text-ink outline-none focus:border-bamboo"
          />
        </label>
        <label className="flex items-center gap-1.5 text-xs text-ink/55">
          至
          <input
            type="date"
            name="to"
            defaultValue={to ?? ""}
            className="h-10 min-w-0 flex-1 rounded-xl border border-ink/15 bg-white px-2 text-sm text-ink outline-none focus:border-bamboo"
          />
        </label>
        <div className="flex items-center gap-2 sm:col-span-2 lg:col-span-6">
          <button
            type="submit"
            className="inline-flex h-9 items-center rounded-full bg-ink px-4 text-xs font-semibold text-paper hover:bg-ink/90"
          >
            查询
          </button>
          {hasFilters ? (
            <Link className="text-xs text-ink/55 hover:text-ink" href="/admin/audit">
              重置条件
            </Link>
          ) : null}
        </div>
      </form>

      {rows.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-ink/20 bg-white/40 p-10 text-center text-sm text-ink/60">
          {hasFilters ? "没有符合条件的操作记录。" : "还没有操作日志。"}
        </div>
      ) : (
        <ul className="mt-6 space-y-3">
          {rows.map(({ log, actorName, actorEmail }) => (
            <li key={log.id} className="rounded-2xl border border-ink/10 bg-white/60 p-4">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-serif-cn text-base font-bold">
                      {actionLabels[log.action] ?? log.action}
                    </span>
                    <code className="rounded bg-ink/5 px-1.5 py-0.5 text-[11px] text-ink/55">
                      {log.action}
                    </code>
                  </div>
                  <p className="mt-1 text-xs text-ink/55">
                    操作人：{actorName ?? "系统 / 已删除账号"}
                    {actorEmail ? `（${actorEmail}）` : ""}
                    {log.targetType
                      ? ` · 对象：${targetTypeLabels[log.targetType] ?? log.targetType}`
                      : ""}
                    {log.targetId ? ` · ${log.targetId}` : ""}
                  </p>
                </div>
                <time className="shrink-0 text-xs tabular-nums text-ink/45">
                  {formatDateTime(log.createdAt)}
                </time>
              </div>
              {log.diff ? (
                <details className="mt-3">
                  <summary className="cursor-pointer text-xs font-medium text-bamboo">
                    查看变更内容
                  </summary>
                  <pre className="mt-2 max-h-72 overflow-auto rounded-xl bg-ink/[0.04] p-3 text-xs leading-relaxed whitespace-pre-wrap text-ink/70">
                    {JSON.stringify(log.diff, null, 2)}
                  </pre>
                </details>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
