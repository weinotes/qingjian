/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

import { expect, test } from "@playwright/test";

const ADMIN_EMAIL = "e2e-admin@example.test";
const ADMIN_PASSWORD = "e2etestpass";

async function adminLogin(page: import("@playwright/test").Page): Promise<void> {
  await page.goto("/login");
  await page.locator("#account").fill(ADMIN_EMAIL);
  await page.locator("#password").fill(ADMIN_PASSWORD);
  await page.getByRole("button", { name: "登录", exact: true }).click();
  await expect(page).toHaveURL(/\/admin/);
}

test("admin publishes a post and visitors can read it", async ({ page }) => {
  await adminLogin(page);

  const slug = `e2e-post-${Date.now()}`;
  await page.goto("/admin/posts/new");
  await page.locator("#title").fill("E2E 测试公告");
  await page.locator("#slug").fill(slug);
  await page.locator("#status").selectOption("published");
  await page.locator("#content").fill("## E2E 正文\n\n这是端到端测试内容。");
  await page.getByRole("button", { name: "保存", exact: true }).click();

  await expect(page).toHaveURL(/\/admin\/posts$/);
  await expect(page.getByText("E2E 测试公告").first()).toBeVisible();

  await page.goto(`/posts/${slug}`);
  await expect(page.getByRole("heading", { level: 1, name: "E2E 测试公告" })).toBeVisible();
  await expect(page.getByText("这是端到端测试内容。")).toBeVisible();

  await page.goto("/admin/banners");
  await expect(page.getByRole("heading", { name: "首页横幅宣传图" })).toBeVisible();
  await page.goto("/admin/works");
  await expect(page.getByRole("heading", { name: "会员作品", exact: true })).toBeVisible();

  await page.goto("/admin");
  await page.getByRole("button", { name: "退出登录" }).click();
  await expect(page).toHaveURL(/\/login/);
});

test("visitor registers, applies, admin approves and an admission order is created", async ({
  page,
  browser,
}) => {
  const email = `e2e-member-${Date.now()}@example.test`;

  await page.goto("/register");
  await page.locator("#name").fill("E2E 会员");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill("e2etestpass");
  await page.getByRole("button", { name: "注册", exact: true }).click();
  await expect(page).toHaveURL(/\/member$/);

  await page.goto("/member/apply");
  const typeSelect = page.locator("#memberTypeId");
  const optionValue = await typeSelect
    .locator("option", { hasText: "E2E 测试会员" })
    .first()
    .getAttribute("value");
  expect(optionValue).toBeTruthy();
  await typeSelect.selectOption(optionValue as string);
  await page.locator("#field-organization").fill("E2E 测试单位");
  await page.getByRole("button", { name: "提交申请", exact: true }).click();
  await expect(page).toHaveURL(/\/member$/);
  await expect(page.getByText("您的入会申请正在审核中")).toBeVisible();

  const origin = new URL(page.url()).origin;
  const adminContext = await browser.newContext({ baseURL: origin });
  const adminPage = await adminContext.newPage();
  await adminLogin(adminPage);
  await adminPage.goto("/admin/members/applications");
  const applicationItem = adminPage.locator("li", { hasText: email }).first();
  await expect(applicationItem).toBeVisible();
  await applicationItem.getByRole("button", { name: "通过申请", exact: true }).click();
  await expect(adminPage).toHaveURL(/\/admin\/members\/applications/);

  await page.goto("/member");
  await expect(page.getByText("待缴会费")).toBeVisible();
  await page.getByRole("link", { name: "缴纳会费" }).click();
  await expect(page).toHaveURL(/\/member\/orders$/);
  await expect(page.getByText("¥ 20.00").first()).toBeVisible();
  await expect(page.getByText("待支付").first()).toBeVisible();

  await page.locator('a[href^="/member/orders/"]', { hasText: "¥ 20.00" }).first().click();
  await expect(page).toHaveURL(/\/member\/orders\/[^/]+$/);
  await expect(page.getByText("一键复制收款信息")).toBeVisible();
  await expect(page.getByRole("button", { name: "复制订单号" })).toBeVisible();

  // member submits a work, admin approves it, public works page shows it
  const workTitle = `E2E 作品-${Date.now()}`;
  await page.goto("/member/works");
  await page.locator("#work-title").fill(workTitle);
  await page.locator("#work-type").selectOption("poetry");
  await page.locator("#work-content").fill("七律·咏E2E\n春风又绿江南岸");
  await page.getByRole("button", { name: /提交作品/ }).click();
  await expect(page).toHaveURL(/\/member\/works\?submitted=1$/);
  await expect(page.getByText("作品已提交，等待秘书处审核。")).toBeVisible();

  await adminPage.goto("/admin/works");
  const workItem = adminPage.locator("li", { hasText: workTitle }).first();
  await expect(workItem).toBeVisible();
  await workItem.getByRole("button", { name: "审核通过并发布" }).click();
  await expect(adminPage).toHaveURL(/\/admin\/works/);
  await adminContext.close();

  await page.goto("/works");
  await expect(page.getByRole("heading", { level: 1, name: "会员作品" })).toBeVisible();
  const workLink = page.locator('a[href^="/works/"]', { hasText: workTitle }).first();
  await expect(workLink).toBeVisible();
  await workLink.click();
  await expect(page).toHaveURL(/\/works\/[^/]+$/);
  await expect(page.getByRole("heading", { level: 1, name: workTitle })).toBeVisible();
  await expect(page.getByText("春风又绿江南岸")).toBeVisible();
});
