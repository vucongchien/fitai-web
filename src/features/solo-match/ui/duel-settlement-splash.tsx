import { CheckCircle2, Swords } from "lucide-react";

type DuelSettlementSplashProps = {
  myName: string;
  myScore: string;
  opponentName: string;
  opponentScore: string;
};

export function DuelSettlementSplash({
  myName,
  myScore,
  opponentName,
  opponentScore,
}: DuelSettlementSplashProps) {
  return (
    <div
      aria-live="assertive"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-md"
      data-testid="settlement-splash"
      role="status"
    >
      <div className="w-full max-w-[420px] rounded-3xl border border-neutral-200/20 bg-neutral-900/95 p-7 text-center shadow-2xl text-white">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--color-action)] text-white shadow-lg shadow-indigo-500/30">
          <Swords aria-hidden="true" size={32} />
        </div>

        <h2 className="mt-4 text-2xl font-black tracking-tight text-white">Match Complete!</h2>
        <p className="mt-1.5 text-xs sm:text-sm text-neutral-300">
          Calculating official verdict and locking rankings...
        </p>

        {/* Symmetrical Duel Score Preview */}
        <div className="mt-6 rounded-2xl border border-white/10 bg-white/5 p-4 text-left">
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
            {/* User */}
            <div className="flex flex-col items-start min-w-0">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--color-action)] truncate max-w-[120px]">
                {myName}
              </span>
              <div className="mt-1 text-3xl font-extrabold text-white tabular-nums [font-family:var(--font-display)]">
                {myScore}
              </div>
              <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold text-neutral-300">
                <CheckCircle2 size={11} className="text-emerald-400" />
                Locked
              </span>
            </div>

            {/* Center VS */}
            <div className="flex items-center justify-center">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/10 text-[10px] font-extrabold text-neutral-400">
                VS
              </span>
            </div>

            {/* Rival */}
            <div className="flex flex-col items-end min-w-0">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-neutral-400 truncate max-w-[120px]">
                {opponentName}
              </span>
              <div className="mt-1 text-3xl font-extrabold text-white tabular-nums [font-family:var(--font-display)]">
                {opponentScore}
              </div>
              <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold text-neutral-300">
                <CheckCircle2 size={11} className="text-emerald-400" />
                Locked
              </span>
            </div>
          </div>
        </div>

        {/* Spinner indicator */}
        <div className="mt-6 flex items-center justify-center gap-2 text-xs font-semibold text-neutral-400">
          <span className="h-2 w-2 rounded-full bg-[var(--color-action)] animate-ping" />
          <span>Finalizing match report...</span>
        </div>
      </div>
    </div>
  );
}
