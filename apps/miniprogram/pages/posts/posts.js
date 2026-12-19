/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

const { request, formatDate } = require("../../utils/api");

Page({
  data: { loading: true, error: "", posts: [] },

  onLoad() {
    this.load();
  },

  onPullDownRefresh() {
    this.load().then(() => wx.stopPullDownRefresh());
  },

  load() {
    this.setData({ loading: true, error: "" });
    return request("/api/v1/posts", { limit: 50 })
      .then((res) => {
        this.setData({
          loading: false,
          posts: (res.data || []).map((item) => ({
            ...item,
            date: formatDate(item.publishedAt),
            categoryName: item.category ? item.category.name : "",
          })),
        });
      })
      .catch((error) => this.setData({ loading: false, error: error.message || "加载失败" }));
  },

  openPost(event) {
    const slug = event.currentTarget.dataset.slug;
    wx.navigateTo({ url: `/pages/post/post?slug=${encodeURIComponent(slug)}` });
  },
});
