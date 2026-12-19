/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

const { request, formatDate, formatDateTime } = require("../../utils/api");

Page({
  data: { loading: true, error: "", site: null, posts: [], activities: [] },

  onLoad() {
    this.load();
  },

  onPullDownRefresh() {
    this.load().then(() => wx.stopPullDownRefresh());
  },

  load() {
    this.setData({ loading: true, error: "" });
    return Promise.all([
      request("/api/v1/meta"),
      request("/api/v1/posts", { limit: 5 }),
      request("/api/v1/activities", { limit: 3 }),
    ])
      .then(([meta, posts, activities]) => {
        const site = meta.data || null;
        if (site && site.name) {
          wx.setNavigationBarTitle({ title: site.name });
        }
        this.setData({
          loading: false,
          site,
          posts: (posts.data || []).map((item) => ({
            ...item,
            date: formatDate(item.publishedAt),
            categoryName: item.category ? item.category.name : "",
          })),
          activities: (activities.data || []).map((item) => ({
            ...item,
            time: formatDateTime(item.startAt),
            feeText: item.feeAmount > 0 ? `报名费 ¥${(item.feeAmount / 100).toFixed(2)}` : "免费",
          })),
        });
      })
      .catch((error) => {
        this.setData({ loading: false, error: error.message || "加载失败" });
      });
  },

  goPosts() {
    wx.navigateTo({ url: "/pages/posts/posts" });
  },

  goActivities() {
    wx.navigateTo({ url: "/pages/activities/activities" });
  },

  goPapers() {
    wx.navigateTo({ url: "/pages/papers/papers" });
  },

  openPost(event) {
    const slug = event.currentTarget.dataset.slug;
    wx.navigateTo({ url: `/pages/post/post?slug=${encodeURIComponent(slug)}` });
  },
});
