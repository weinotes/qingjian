/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

const { request, formatDate } = require("../../utils/api");

Page({
  data: { loading: true, error: "", papers: [] },

  onLoad() {
    this.load();
  },

  onPullDownRefresh() {
    this.load().then(() => wx.stopPullDownRefresh());
  },

  load() {
    this.setData({ loading: true, error: "" });
    return request("/api/v1/papers", { limit: 50 })
      .then((res) => {
        this.setData({
          loading: false,
          papers: (res.data || []).map((item) => ({
            ...item,
            statusLabel: item.status === "open" ? "征稿中" : "已截止",
            closesText: item.closesAt ? `截止 ${formatDate(item.closesAt)}` : "",
          })),
        });
      })
      .catch((error) => this.setData({ loading: false, error: error.message || "加载失败" }));
  },

  openPaper(event) {
    const slug = event.currentTarget.dataset.slug;
    wx.navigateTo({ url: `/pages/paper/paper?slug=${encodeURIComponent(slug)}` });
  },
});
