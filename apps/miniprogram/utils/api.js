/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

const config = require("../config");

function request(path, params) {
  return new Promise((resolve, reject) => {
    const query = params
      ? Object.keys(params)
          .filter((key) => params[key] !== undefined && params[key] !== null && params[key] !== "")
          .map((key) => `${encodeURIComponent(key)}=${encodeURIComponent(params[key])}`)
          .join("&")
      : "";
    const base = config.apiBase.replace(/\/+$/, "");
    const url = `${base}${path}${query ? `?${query}` : ""}`;
    wx.request({
      url,
      method: "GET",
      timeout: config.timeout || 10000,
      header: {
        "content-type": "application/json",
        authorization: config.apiToken ? `Bearer ${config.apiToken}` : "",
      },
      success(res) {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve(res.data);
        } else if (res.statusCode === 401) {
          reject({ code: 401, message: "API 令牌未配置或已失效，请在后台「开放 API」重新生成并更新 config.js" });
        } else {
          reject({ code: res.statusCode, message: (res.data && res.data.error) || `请求失败（${res.statusCode}）` });
        }
      },
      fail(err) {
        reject({ code: 0, message: (err && err.errMsg) || "网络异常，请稍后重试" });
      },
    });
  });
}

function pad(value) {
  return value < 10 ? `0${value}` : String(value);
}

function formatDate(iso) {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function formatDateTime(iso) {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return `${formatDate(iso)} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

module.exports = { request, formatDate, formatDateTime };
