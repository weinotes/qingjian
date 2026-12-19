/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

const { request, formatDateTime } = require("../../utils/api");

const MODE_LABELS = { offline: "线下", online: "线上", hybrid: "线上 + 线下" };

Page({
  data: { loading: true, error: "", activities: [] },

  onLoad() {
    this.load();
  },

  onPullDownRefresh() {
    this.load().then(() => wx.stopPullDownRefresh());
  },

  load() {
    this.setData({ loading: true, error: "" });
    return request("/api/v1/activities", { limit: 50 })
      .then((res) => {
        this.setData({
          loading: false,
          activities: (res.data || []).map((item) => ({
            ...item,
            time: formatDateTime(item.startAt),
            modeLabel: MODE_LABELS[item.mode] || item.mode,
            feeText: item.feeAmount > 0 ? `报名费 ¥${(item.feeAmount / 100).toFixed(2)}` : "免费",
          })),
        });
      })
      .catch((error) => this.setData({ loading: false, error: error.message || "加载失败" }));
  },
});
