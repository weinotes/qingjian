/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

export interface NotificationTemplateValues {
  titleTemplate?: string | null;
  bodyTemplate?: string | null;
}

/**
 * Applies an optional admin override template to a notification message.
 * `{title}` and `{body}` in the template are replaced with the generated text;
 * an empty template keeps the built-in wording.
 */
export function applyNotificationTemplate(
  template: NotificationTemplateValues | null | undefined,
  message: { title: string; body?: string | null },
): { title: string; body: string } {
  const body = message.body ?? "";
  const titleTemplate = template?.titleTemplate?.trim() ?? "";
  const bodyTemplate = template?.bodyTemplate?.trim() ?? "";
  const title = titleTemplate ? titleTemplate.replaceAll("{title}", message.title) : message.title;
  const renderedBody = bodyTemplate ? bodyTemplate.replaceAll("{body}", body) : body;
  return { title: title.slice(0, 200), body: renderedBody.slice(0, 2000) };
}
