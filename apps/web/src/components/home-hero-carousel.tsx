/**
 * Copyright 2026 Davey Wong <wgwcko@gmail.com>
 * SPDX-License-Identifier: Apache-2.0
 */

"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { BrandMark } from "@qingjian/ui";

export interface HeroSlide {
  id: string;
  title: string;
  excerpt: string | null;
  href: string | null;
  external?: boolean;
  dateLabel?: string;
  coverUrl: string | null;
}

export function HomeHeroCarousel({
  siteName,
  englishName,
  slogan,
  slides,
  eyebrow = "首页新闻",
}: {
  siteName: string;
  englishName?: string;
  slogan?: string;
  slides: HeroSlide[];
  eyebrow?: string;
}) {
  const [index, setIndex] = useState(0);
  const active = slides[index] ?? slides[0] ?? null;
  const slideCount = slides.length;

  useEffect(() => {
    if (slideCount <= 1) return;
    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % slideCount);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [slideCount]);

  const activeBody = active ? (
    <>
      <h1 className="site-hero font-serif-cn text-2xl font-bold leading-snug tracking-wide transition-colors group-hover:text-gold sm:text-3xl">
        {active.title}
      </h1>
      {active.excerpt ? (
        <p className="mt-3 line-clamp-3 max-w-xl text-sm leading-relaxed text-paper/65">
          {active.excerpt}
        </p>
      ) : null}
    </>
  ) : null;

  return (
    <section className="relative overflow-hidden bg-ink text-paper">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_85%_10%,rgba(158,42,43,0.45),transparent_48%),radial-gradient(circle_at_6%_90%,rgba(176,138,74,0.18),transparent_42%)]" />
      <div className="relative mx-auto grid w-full max-w-6xl lg:grid-cols-[1.05fr_1.1fr]">
        {/* 左侧：焦点文字面板 */}
        <div className="flex min-h-[340px] flex-col justify-center px-5 py-10 sm:px-8 sm:py-12">
          {active ? (
            <>
              <div className="flex items-center gap-3">
                <span className="flex items-center gap-2 font-serif-cn text-lg font-bold tracking-wide text-gold">
                  <span aria-hidden className="text-xs">◆</span>
                  {eyebrow}
                </span>
                <span className="border-l border-paper/20 pl-3 text-[10px] font-medium tracking-[0.24em] text-paper/45">
                  FOCUS
                </span>
              </div>
              {active.href ? (
                active.external ? (
                  <a
                    href={active.href}
                    target="_blank"
                    rel="noreferrer"
                    className="group mt-5 block"
                  >
                    {activeBody}
                  </a>
                ) : (
                  <Link href={active.href} className="group mt-5 block">
                    {activeBody}
                  </Link>
                )
              ) : (
                <div className="mt-5">{activeBody}</div>
              )}
              <div className="mt-6 flex flex-wrap items-center gap-4">
                {active.href ? (
                  active.external ? (
                    <a
                      href={active.href}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-9 items-center rounded-md border border-gold/60 px-5 text-sm font-medium text-gold transition-colors hover:bg-gold/10"
                    >
                      详情
                    </a>
                  ) : (
                    <Link
                      href={active.href}
                      className="inline-flex h-9 items-center rounded-md border border-gold/60 px-5 text-sm font-medium text-gold transition-colors hover:bg-gold/10"
                    >
                      详情
                    </Link>
                  )
                ) : null}
                {active.dateLabel ? (
                  <span className="text-xs text-paper/45">{active.dateLabel}</span>
                ) : null}
              </div>
              {slideCount > 1 ? (
                <div className="mt-8 flex items-center gap-2">
                  {slides.map((slide, slideIndex) => (
                    <button
                      key={slide.id}
                      type="button"
                      aria-label={`切换到第 ${slideIndex + 1} 条推荐内容`}
                      aria-current={slideIndex === index}
                      onClick={() => setIndex(slideIndex)}
                      className={`h-2 rounded-full transition-all ${
                        slideIndex === index ? "w-6 bg-gold" : "w-2 bg-paper/25 hover:bg-paper/50"
                      }`}
                    />
                  ))}
                  <span className="ml-2 text-[11px] tracking-wider text-paper/40">
                    {index + 1} / {slideCount}
                  </span>
                </div>
              ) : null}
            </>
          ) : (
            <div>
              {englishName ? (
                <p className="text-[11px] tracking-[0.3em] text-paper/45">{englishName}</p>
              ) : null}
              <h1 className="site-hero mt-4 font-serif-cn text-3xl font-bold leading-tight tracking-wide sm:text-4xl">
                {siteName}
              </h1>
              {slogan ? (
                <p className="mt-4 font-serif-cn text-lg tracking-wide text-paper/80">{slogan}</p>
              ) : null}
            </div>
          )}
        </div>

        {/* 右侧：封面图或品牌视觉 */}
        <div className="relative hidden min-h-[340px] lg:block">
          {active?.coverUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={active.coverUrl}
              alt={active.title}
              className="absolute inset-0 h-full w-full object-cover"
            />
          ) : (
            <div className="relative flex h-full w-full flex-col items-center justify-center overflow-hidden bg-[linear-gradient(135deg,#9e2a2b_0%,#7c1f20_55%,#3a1112_100%)] px-10 text-center">
              <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full border border-paper/10" />
              <div className="pointer-events-none absolute -bottom-20 -left-10 h-56 w-56 rounded-full border border-gold/20" />
              <BrandMark size={96} />
              <p className="mt-6 font-serif-cn text-2xl font-bold tracking-[0.14em] text-paper">
                {siteName}
              </p>
              {englishName ? (
                <p className="mt-2 max-w-md text-[11px] font-medium tracking-[0.22em] text-paper/60">
                  {englishName}
                </p>
              ) : null}
              {slogan ? (
                <p className="mt-4 text-sm tracking-widest text-gold">{slogan}</p>
              ) : null}
            </div>
          )}
        </div>
        {active?.coverUrl ? (
          <div className="relative h-44 w-full sm:h-56 lg:hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={active.coverUrl}
              alt={active.title}
              className="absolute inset-0 h-full w-full object-cover"
            />
          </div>
        ) : null}
      </div>
    </section>
  );
}
