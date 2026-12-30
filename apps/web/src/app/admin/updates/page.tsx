/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";

import {
  cancelUpdateRequestAction,
  refreshUpdateCheckAction,
  requestUpdateAction,
  saveUpdatePolicyAction,
} from "@/lib/admin/update-actions";
import { requireAdmin } from "@/lib/session";
import { checkForUpdates } from "@/lib/update/check";
import { getActiveUpdateJob, getUpdatePolicy, listRecentUpdateJobs } from "@/lib/update/jobs";
import { APP_VERSION, SCHEMA_VERSION } from "@/lib/version";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "系统更新 · 青简管理后台" };

function formatTime(value: string | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("zh-CN", { timeZone: "Asia/Shanghai", hour12: false });
}

const statusLabels: Record<string, string> = {
  update_available: "有新版本可用",
  up_to_date: "已是最新版本",
  unavailable: "暂时无法检查更新",
  disabled: "已关闭更新检查",
};

const jobStatusLabels: Record<string, string> = {
  pending: "等待宿主机执行",
  running: "执行中",
  succeeded: "已完成",
  failed: "失败",
  cancelled: "已取消",
};

function jobBadgeClass(status: string): string {
  if (status === "succeeded") return "bg-bamboo/15 text-bamboo";
  if (status === "failed") return "bg-cinnabar/15 text-cinnabar";
  if (status === "running" || status === "pending") return "bg-cinnabar/10 text-cinnabar";
  return "bg-ink/10 text-ink/55";
}

export default async function AdminUpdatesPage({
  searchParams,
}: {
  searchParams: Promise<{
    requested?: string;
    cancelled?: string;
    policy_saved?: string;
    error?: string;
  }>;
}) {
  await requireAdmin("settings.manage");
  const { requested, cancelled, policy_saved, error } = await searchParams;
  const [result, activeJob, jobs, policy] = await Promise.all([
    checkForUpdates(),
    getActiveUpdateJob(),
    listRecentUpdateJobs(5),
    getUpdatePolicy(),
  ]);

  const badgeClass =
    result.status === "update_available"
      ? "bg-cinnabar/15 text-cinnabar"
      : result.status === "up_to_date"
        ? "bg-bamboo/15 text-bamboo"
        : "bg-ink/10 text-ink/60";

  return (
    <div className="max-w-3xl">
      <div>
        <h1 className="font-serif-cn text-2xl font-bold">系统更新</h1>
        <p className="mt-1 text-sm text-ink/60">
          查看当前版本与最新发布版本。当前版本需在服务器上执行升级脚本完成更新（先备份、再迁移、后重启），后台一键更新将在后续版本提供。
        </p>
      </div>

      {requested === "1" ? (
        <p className="mt-4 rounded-xl bg-bamboo/10 px-4 py-2.5 text-sm text-bamboo" role="status">
          更新请求已登记，等待宿主机更新代理执行；执行结果会显示在下方更新记录中。
        </p>
      ) : null}
      {cancelled === "1" ? (
        <p className="mt-4 rounded-xl bg-bamboo/10 px-4 py-2.5 text-sm text-bamboo" role="status">
          更新请求已取消。
        </p>
      ) : null}
      {policy_saved === "1" ? (
        <p className="mt-4 rounded-xl bg-bamboo/10 px-4 py-2.5 text-sm text-bamboo" role="status">
          自动更新策略已保存。
        </p>
      ) : null}
      {error ? (
        <p className="mt-4 rounded-xl bg-cinnabar/10 px-4 py-2.5 text-sm text-cinnabar" role="alert">
          {error}
        </p>
      ) : null}

      <section className="mt-6 rounded-2xl border border-ink/10 bg-white/60 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-serif-cn text-lg font-bold">版本信息</h2>
          <span className={`rounded-full px-3 py-1 text-xs font-medium ${badgeClass}`}>
            {statusLabels[result.status] ?? result.status}
          </span>
        </div>
        <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-ink/55">当前系统版本</dt>
            <dd className="mt-0.5 font-semibold">v{APP_VERSION}</dd>
          </div>
          <div>
            <dt className="text-ink/55">数据库迁移版本</dt>
            <dd className="mt-0.5 break-all font-mono text-xs font-semibold">{SCHEMA_VERSION}</dd>
          </div>
          <div>
            <dt className="text-ink/55">最新发布版本</dt>
            <dd className="mt-0.5 font-semibold">
              {result.latestVersion ? `v${result.latestVersion}` : "—"}
            </dd>
          </div>
          <div>
            <dt className="text-ink/55">最近检查时间</dt>
            <dd className="mt-0.5">{formatTime(result.checkedAt)}</dd>
          </div>
          {result.publishedAt ? (
            <div>
              <dt className="text-ink/55">最新版本发布时间</dt>
              <dd className="mt-0.5">{formatTime(result.publishedAt)}</dd>
            </div>
          ) : null}
        </dl>

        {result.status === "unavailable" ? (
          <p className="mt-4 rounded-xl bg-ink/5 px-4 py-2.5 text-xs leading-relaxed text-ink/65">
            无法获取发布信息：{result.error ?? "未知原因"}。自托管内网环境属于正常现象，可通过
            <code className="mx-1 font-mono text-[11px]">UPDATE_CHECK_DISABLED=true</code>
            关闭检查，或通过
            <code className="mx-1 font-mono text-[11px]">UPDATE_CHECK_URL</code>
            指定镜像更新源。
          </p>
        ) : null}
        {result.status === "disabled" ? (
          <p className="mt-4 rounded-xl bg-ink/5 px-4 py-2.5 text-xs leading-relaxed text-ink/65">
            当前部署已通过环境变量关闭更新检查（`UPDATE_CHECK_DISABLED=true`）。
          </p>
        ) : null}

        <form action={refreshUpdateCheckAction} className="mt-4">
          <button
            type="submit"
            className="inline-flex h-9 items-center rounded-full border border-ink/15 px-4 text-xs font-medium text-ink/75 hover:bg-ink/5"
          >
            重新检查更新
          </button>
        </form>

        <form action={saveUpdatePolicyAction} className="mt-5 space-y-3 border-t border-ink/10 pt-5">
          <div>
            <label className="block text-sm font-medium text-ink/80" htmlFor="update-policy">
              自动更新策略
            </label>
            <select
              id="update-policy"
              name="policy"
              defaultValue={policy}
              className="mt-1.5 h-11 w-full max-w-md rounded-xl border border-ink/15 bg-white px-3.5 text-sm outline-none focus:border-bamboo"
            >
              <option value="manual">仅手动：仅管理员登记更新请求</option>
              <option value="patch">自动补丁：每小时检查发布源，自动为补丁版本登记更新请求</option>
              <option value="off">关闭自动：不检查也不自动登记（仍可手动检查与登记）</option>
            </select>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              className="inline-flex h-9 items-center rounded-full bg-ink px-4 text-xs font-semibold text-paper hover:bg-ink/90"
            >
              保存策略
            </button>
            <p className="text-xs leading-relaxed text-ink/55">
              「自动补丁」由 worker 的 updates.check 队列（每小时第 15 分）执行：发布源存在同主次版本的更高补丁版本时自动登记一条更新请求，随后仍需宿主机更新代理执行升级。
            </p>
          </div>
        </form>
      </section>

      {result.status === "update_available" ? (
        <section className="mt-5 rounded-2xl border border-cinnabar/20 bg-cinnabar/5 p-5 sm:p-6">
          <h2 className="font-serif-cn text-lg font-bold text-cinnabar">
            发现新版本 v{result.latestVersion}
          </h2>
          {result.releaseUrl ? (
            <p className="mt-2 text-sm">
              <a
                className="font-medium text-bamboo underline"
                href={result.releaseUrl}
                target="_blank"
                rel="noreferrer"
              >
                查看发布说明 →
              </a>
            </p>
          ) : null}
          {result.releaseNotes ? (
            <pre className="mt-3 max-h-72 overflow-auto whitespace-pre-wrap rounded-xl bg-white/70 p-4 text-xs leading-relaxed text-ink/75">
              {result.releaseNotes}
            </pre>
          ) : null}
          <div className="mt-4">
            {activeJob ? (
              <div className="flex flex-wrap items-center gap-3 text-sm text-ink/70">
                <span className="rounded-full bg-cinnabar/10 px-3 py-1 text-xs font-medium text-cinnabar">
                  更新请求 v{activeJob.targetVersion} · {jobStatusLabels[activeJob.status] ?? activeJob.status}
                </span>
                {activeJob.status === "pending" ? (
                  <form action={cancelUpdateRequestAction}>
                    <input type="hidden" name="jobId" value={activeJob.id} />
                    <button
                      type="submit"
                      className="inline-flex h-9 items-center rounded-full border border-cinnabar/30 px-4 text-xs font-medium text-cinnabar hover:bg-cinnabar/10"
                    >
                      取消请求
                    </button>
                  </form>
                ) : null}
              </div>
            ) : (
              <form action={requestUpdateAction}>
                <input type="hidden" name="targetVersion" value={result.latestVersion} />
                <button
                  type="submit"
                  className="inline-flex h-10 items-center rounded-full bg-ink px-5 text-sm font-semibold text-paper hover:bg-ink/90"
                >
                  登记一键更新请求（v{result.latestVersion}）
                </button>
                <p className="mt-2 text-xs leading-relaxed text-ink/55">
                  登记后由宿主机更新代理（deploy/qingjian-updater.timer，执行
                  <code className="mx-1 font-mono text-[11px]">pnpm --filter @qingjian/core updater</code>
                  ）自动执行备份、升级脚本与健康检查；未安装代理时请求会保持「等待宿主机执行」，也可继续按下方命令手动升级。
                </p>
              </form>
            )}
          </div>
        </section>
      ) : null}

      <section className="mt-5 rounded-2xl border border-ink/10 bg-white/60 p-5 sm:p-6">
        <h2 className="font-serif-cn text-lg font-bold">更新记录</h2>
        {jobs.length === 0 ? (
          <p className="mt-3 text-sm text-ink/55">尚无更新请求记录。</p>
        ) : (
          <ul className="mt-4 space-y-3">
            {jobs.map((job) => (
              <li key={job.id} className="rounded-xl border border-ink/10 bg-white/70 p-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium">目标版本 v{job.targetVersion}</span>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${jobBadgeClass(job.status)}`}>
                    {jobStatusLabels[job.status] ?? job.status}
                  </span>
                </div>
                <p className="mt-1 text-xs text-ink/50">
                  登记 {formatTime(job.createdAt.toISOString())}
                  {job.startedAt ? ` · 开始 ${formatTime(job.startedAt.toISOString())}` : ""}
                  {job.finishedAt ? ` · 结束 ${formatTime(job.finishedAt.toISOString())}` : ""}
                </p>
                {job.log ? (
                  <details className="mt-2">
                    <summary className="cursor-pointer text-xs font-medium text-ink/60">执行日志</summary>
                    <pre className="mt-2 max-h-56 overflow-auto whitespace-pre-wrap rounded-lg bg-paper/70 p-3 text-[11px] leading-relaxed text-ink/70">
                      {job.log}
                    </pre>
                  </details>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-5 rounded-2xl border border-ink/10 bg-white/60 p-5 sm:p-6">
        <h2 className="font-serif-cn text-lg font-bold">升级步骤</h2>
        <p className="mt-1 text-sm text-ink/60">
          请先在服务器完成备份，再按部署方式升级；升级后访问 <code className="font-mono text-xs">/healthz</code>{" "}
          与后台确认正常运行。完整兼容性约定见 docs/11_upgrade_compatibility_and_extensibility.md。
        </p>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-ink/75">
          <li>
            在服务器项目目录执行备份：
            <pre className="mt-1 overflow-x-auto rounded-lg bg-paper/70 px-3 py-2 font-mono text-xs">
              bash deploy/scripts/backup.sh
            </pre>
          </li>
          <li>
            更新源码 / 镜像后执行升级脚本（自动备份、迁移与重启）：
            <pre className="mt-1 overflow-x-auto rounded-lg bg-paper/70 px-3 py-2 font-mono text-xs">
              bash deploy/scripts/upgrade.sh
            </pre>
          </li>
          <li>访问 /healthz 并登录后台核对版本号与更新日志。</li>
        </ol>
      </section>
    </div>
  );
}
