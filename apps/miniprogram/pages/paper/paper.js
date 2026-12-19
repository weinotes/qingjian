/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

const { request, formatDate } = require("../../utils/api");

Page({
  data: { loading: true, error: "", paper: null },

  onLoad(options) {
    const slug = options && options.slug ? decodeURIComponent(options.slug) : "";
    if (!slug) {
      this.setData({ loading: false, error: "缺少征文参数" });
      return;
    }
    this.slug = slug;
    this.load();
  },

  load() {
    this.setData({ loading: true, error: "" });
    request(`/api/v1/papers/${encodeURIComponent(this.slug)}`)
      .then((res) => {
        const paper = res.data || null;
        if (paper && paper.title) {
          wx.setNavigationBarTitle({ title: paper.title });
        }
        this.setData({
          loading: false,
          paper: paper
            ? {
                ...paper,
                statusLabel: paper.status === "open" ? "征稿中" : "已截止",
                closesText: paper.closesAt ? formatDate(paper.closesAt) : "",
              }
            : null,
        });
      })
      .catch((error) => this.setData({ loading: false, error: error.message || "加载失败" }));
  },
});
