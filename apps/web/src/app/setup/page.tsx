/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { BrandMark } from "@qingjian/ui";

import { isSetupInitialized } from "@/lib/setup-service";
import { getOrgPresetOptions, getOrgTemplateOptions } from "@/lib/site";

import { SetupForm } from "./setup-form";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "安装向导 · 青简 Qingjian",
  robots: { index: false, follow: false },
};

export default async function SetupPage() {
  if (await isSetupInitialized()) {
    redirect("/login");
  }
  const presets = getOrgPresetOptions();
  const templates = getOrgTemplateOptions();

  return (
    <main className="min-h-dvh bg-paper px-5 py-10 sm:py-14">
      <div className="mx-auto w-full max-w-3xl">
        <div className="flex items-center gap-3">
          <BrandMark size={44} />
          <div>
            <p className="font-serif-cn text-2xl font-bold tracking-wide">初始化青简</p>
            <p className="mt-0.5 text-xs text-ink/55">
              选择组织类型并填写站点信息，系统会自动生成对应的前台术语、首页布局、默认栏目与单页。
            </p>
          </div>
        </div>
        <div className="mt-8 rounded-3xl border border-ink/10 bg-white/70 p-6 shadow-sm sm:p-8">
          <SetupForm presets={presets} templates={templates} />
        </div>
        <p className="mt-6 text-center text-sm text-ink/55">
          已经完成安装？
          <a className="ml-1 font-medium text-bamboo hover:underline" href="/login">
            前往登录
          </a>
        </p>
      </div>
    </main>
  );
}
