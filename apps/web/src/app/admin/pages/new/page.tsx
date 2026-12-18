import type { Metadata } from "next";

import { PageForm } from "@/components/admin/page-form";
import { requireAdmin } from "@/lib/session";

export const metadata: Metadata = { title: "新建单页 · 青简管理后台" };

export default async function NewPagePage() {
  await requireAdmin("content.manage");
  return (
    <div className="max-w-3xl">
      <h1 className="font-serif-cn text-2xl font-bold">新建单页</h1>
      <div className="mt-6 rounded-2xl border border-ink/10 bg-white/60 p-6">
        <PageForm />
      </div>
    </div>
  );
}
