import { Activity, Coins, LockKeyhole, Users, type LucideIcon } from "lucide-react";
import Link from "next/link";

import type { getOverviewDailyUsage, getOverviewUsage } from "@/features/admin/model/overview";
import { OverviewUsageChart } from "@/features/admin/ui/overview-usage-chart";
import { Button } from "@/shared/ui/button";

const numbers = new Intl.NumberFormat("vi-VN");
const panel =
  "min-w-0 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)]";
const cardGrid = "grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6";

export function AdminOverviewPending() {
  return (
    <div role="status" className="space-y-4 motion-safe:animate-pulse">
      <span className="sr-only">Đang tải số liệu tổng quan…</span>
      <div className={cardGrid} aria-hidden="true">
        {[
          "members",
          "locked",
          "coaching-tokens",
          "coaching-calls",
          "nutrition-tokens",
          "nutrition-calls",
        ].map((item) => (
          <div key={item} className={`${panel} min-h-28`} />
        ))}
      </div>
      <div className={`${panel} min-h-80`} aria-hidden="true" />
    </div>
  );
}

type Usage = ReturnType<typeof getOverviewUsage>;
type DailyUsage = ReturnType<typeof getOverviewDailyUsage>;
const sourceList = new Intl.ListFormat("vi-VN");

function tokenDetail(usage: DailyUsage | null) {
  return usage && usage.measured > 0n
    ? `Vào ${numbers.format(usage.input)} · Ra ${numbers.format(usage.output)}`
    : "7 ngày gần nhất";
}

export function AdminOverview({
  members,
  usage,
  nutritionUsage,
}: {
  members: { total: number; locked: number } | null;
  usage: Usage | null;
  nutritionUsage: DailyUsage | null;
}) {
  const totalTokens =
    usage && (usage.measured > 0n || usage.calls === 0n) ? usage.tokens : undefined;
  const nutritionTokens =
    nutritionUsage && (nutritionUsage.measured > 0n || nutritionUsage.calls === 0n)
      ? nutritionUsage.tokens
      : undefined;
  const unavailable = [
    members ? "" : "số liệu người dùng",
    usage ? "" : "mức sử dụng Coaching",
    nutritionUsage ? "" : "mức sử dụng Dinh dưỡng",
  ].filter(Boolean);

  return (
    <div className="space-y-5">
      {unavailable.length > 0 && (
        <form
          action="/admin"
          method="get"
          className={`${panel} flex flex-wrap items-center justify-between gap-3 p-3`}
        >
          <p role="alert" className="text-sm text-[var(--color-danger)]">
            {unavailable.length === 3
              ? "Không tải được số liệu tổng quan."
              : `Không tải được ${sourceList.format(unavailable)}.`}
          </p>
          <Button type="submit" variant="secondary">
            Thử lại
          </Button>
        </form>
      )}

      <div className={cardGrid}>
        <OverviewCard
          label="Tổng người dùng"
          value={members?.total}
          href="/admin/users"
          icon={Users}
        />
        <OverviewCard
          label="Tài khoản bị khóa"
          value={members?.locked}
          href="/admin/users?status=banned"
          icon={LockKeyhole}
        />
        <OverviewCard
          label="Tổng token Coaching"
          value={totalTokens}
          href="/admin/ai-usage"
          icon={Coins}
          detail={tokenDetail(usage)}
        />
        <OverviewCard
          label="Lượt gọi AI Coaching"
          value={usage?.calls}
          href="/admin/ai-usage"
          icon={Activity}
          detail="7 ngày gần nhất"
        />
        <OverviewCard
          label="Tổng token Dinh dưỡng"
          value={nutritionTokens}
          href="/admin/ai-usage?module=nutrition"
          icon={Coins}
          detail={tokenDetail(nutritionUsage)}
        />
        <OverviewCard
          label="Lượt gọi AI Dinh dưỡng"
          value={nutritionUsage?.calls}
          href="/admin/ai-usage?module=nutrition"
          icon={Activity}
          detail="7 ngày gần nhất"
        />
      </div>

      {(usage || nutritionUsage) && (
        <section className={`${panel} p-4 md:p-5`} aria-labelledby="overview-tokens-by-feature">
          <h2 id="overview-tokens-by-feature" className="font-semibold">
            Token AI theo ngày
          </h2>
          <p className="mt-1 text-xs text-[var(--color-text-muted)]">
            Token vào + ra · 7 ngày gần nhất theo giờ Việt Nam
          </p>
          <div className="mt-4">
            <OverviewUsageChart coaching={usage} nutrition={nutritionUsage} />
          </div>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--color-text-muted)]">
            {usage && usage.calls > 0n && (
              <p className="tabular-nums">
                Coaching · {numbers.format(usage.measured)} / {numbers.format(usage.calls)} lượt có
                số liệu token
              </p>
            )}
            {nutritionUsage && nutritionUsage.calls > 0n && (
              <p className="tabular-nums">
                Dinh dưỡng · {numbers.format(nutritionUsage.measured)} /{" "}
                {numbers.format(nutritionUsage.calls)} lượt có số liệu token
              </p>
            )}
          </div>
        </section>
      )}
    </div>
  );
}

function OverviewCard({
  label,
  value,
  href,
  icon: Icon,
  detail,
}: {
  label: string;
  value?: number | bigint;
  href: string;
  icon: LucideIcon;
  detail?: string;
}) {
  return (
    <Link
      href={href}
      className={`${panel} flex flex-col gap-2 p-3 hover:border-[var(--color-action)] md:p-4`}
    >
      <div className="flex items-start gap-2 text-xs font-medium text-[var(--color-text-muted)] sm:text-sm">
        <Icon aria-hidden="true" className="size-4 shrink-0 text-[var(--color-action)]" />
        <span>{label}</span>
      </div>
      <span className="break-words text-xl font-semibold tabular-nums md:text-2xl">
        {value === undefined ? "—" : numbers.format(value)}
      </span>
      {detail && <span className="text-xs text-[var(--color-text-muted)]">{detail}</span>}
    </Link>
  );
}
