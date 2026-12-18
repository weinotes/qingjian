import Link from "next/link";

export interface ColumnItem {
  id: string;
  title: string;
  href?: string;
  meta?: string;
}

export interface BandColumn {
  key: string;
  title: string;
  href?: string;
  items: ColumnItem[];
  emptyText?: string;
}

export function shortDate(date: Date | null): { month: string; day: string; full: string } {
  if (!date) return { month: "--", day: "--", full: "" };
  const parts = new Intl.DateTimeFormat("zh-CN", {
    timeZone: "Asia/Shanghai",
    month: "2-digit",
    day: "2-digit",
    year: "numeric",
  }).formatToParts(date);
  const year = parts.find((p) => p.type === "year")?.value ?? "";
  const month = parts.find((p) => p.type === "month")?.value ?? "";
  const day = parts.find((p) => p.type === "day")?.value ?? "";
  return { month, day, full: `${year}-${month}-${day}` };
}

function VerticalRail({ label }: { label: string }) {
  return (
    <div className="relative flex w-12 shrink-0 items-center justify-center border-r border-ink/15 bg-paper/70 py-10 sm:w-16">
      <span
        aria-hidden
        className="absolute top-3 left-1/2 h-3 w-5 -translate-x-1/2 bg-ink/70 [clip-path:polygon(0_0,100%_0,50%_100%)]"
      />
      <span
        aria-hidden
        className="absolute bottom-3 left-1/2 h-3 w-5 -translate-x-1/2 rotate-180 bg-ink/70 [clip-path:polygon(0_0,100%_0,50%_100%)]"
      />
      <span className="font-serif-cn text-xl font-bold tracking-[0.32em] text-ink [writing-mode:vertical-rl] sm:text-2xl">
        {label}
      </span>
    </div>
  );
}

export function ModuleBand({
  railLabel,
  columns,
}: {
  railLabel: string;
  columns: BandColumn[];
}) {
  const columnCount = columns.length;

  return (
    <section className="flex border border-ink/10 bg-white/75 shadow-sm shadow-ink/[0.03]">
      <VerticalRail label={railLabel} />
      <div
        className={`grid min-w-0 flex-1 gap-x-8 gap-y-8 p-5 sm:p-7 ${
          columnCount >= 3 ? "sm:grid-cols-2 lg:grid-cols-3" : "sm:grid-cols-2"
        }`}
      >
        {columns.map((column, index) => (
          <div
            key={column.key}
            className={`min-w-0 ${
              columnCount === 3 && index === 2 ? "sm:col-span-2 lg:col-span-1" : ""
            }`}
          >
            <div className="flex items-end justify-between gap-3 border-b-2 border-ink/80 pb-2.5">
              <h2 className="font-serif-cn text-xl font-bold sm:text-2xl">{column.title}</h2>
              {column.href ? (
                <Link
                  className="shrink-0 text-xs text-ink/55 transition-colors hover:text-ink sm:text-sm"
                  href={column.href}
                >
                  更多 ›
                </Link>
              ) : null}
            </div>
            {column.items.length === 0 ? (
              <p className="py-8 text-center text-sm text-ink/45">
                {column.emptyText ?? "暂无内容"}
              </p>
            ) : (
              <ul className="divide-y divide-ink/10">
                {column.items.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-3 py-2.5 text-sm sm:text-[15px]"
                  >
                    {item.href ? (
                      <Link
                        href={item.href}
                        className="min-w-0 flex-1 truncate transition-colors hover:text-bamboo"
                      >
                        {item.title}
                      </Link>
                    ) : (
                      <span className="min-w-0 flex-1 truncate text-ink/80">{item.title}</span>
                    )}
                    {item.meta ? (
                      <span className="shrink-0 text-xs text-ink/45 tabular-nums">{item.meta}</span>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
