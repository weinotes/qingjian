/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

const { request, formatDateTime } = require("../../utils/api");

Page({
  data: { loading: true, error: "", post: null },

  onLoad(options) {
    const slug = options && options.slug ? decodeURIComponent(options.slug) : "";
    if (!slug) {
      this.setData({ loading: false, error: "缺少文章参数" });
      return;
    }
    this.slug = slug;
    this.load();
  },

  load() {
    this.setData({ loading: true, error: "" });
    request(`/api/v1/posts/${encodeURIComponent(this.slug)}`)
      .then((res) => {
        const post = res.data || null;
        if (post && post.title) {
          wx.setNavigationBarTitle({ title: post.title });
        }
        this.setData({
          loading: false,
          post: post
            ? {
                ...post,
                date: formatDateTime(post.publishedAt),
                categoryName: post.category ? post.category.name : "",
              }
            : null,
        });
      })
      .catch((error) => this.setData({ loading: false, error: error.message || "加载失败" }));
  },
});
