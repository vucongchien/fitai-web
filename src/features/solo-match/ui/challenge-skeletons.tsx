const BLOCK = "animate-pulse rounded-xl bg-neutral-100 motion-reduce:animate-none";

export function ChallengeLobbySkeleton({ label }: { label: string }) {
  return (
    <output aria-busy="true" aria-label={label} className="block pt-2 pb-8">
      <div className={`${BLOCK} mx-auto mb-4 h-[104px] w-full max-w-[420px]`} />
      <div className="grid h-[76px] grid-cols-3 gap-2 sm:gap-2.5">
        <div className={BLOCK} />
        <div className={BLOCK} />
        <div className={BLOCK} />
      </div>
      <div className={`${BLOCK} mt-4 h-12 w-full`} />
      <div className={`${BLOCK} mt-3 h-12 w-full`} />
    </output>
  );
}

export function ChallengeMatchedCardSkeleton({ label }: { label: string }) {
  return (
    <output aria-busy="true" aria-label={label} className="block pt-2 pb-6">
      <div className="rounded-2xl border border-neutral-200/90 bg-white p-4 sm:p-6">
        <div className="flex items-center justify-between">
          <div className={`${BLOCK} h-6 w-36 rounded-full`} />
          <div className={`${BLOCK} h-6 w-24 rounded-full`} />
        </div>
        <div className={`${BLOCK} mt-4 h-[68px] w-full`} />
        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:gap-3">
          <div className={`${BLOCK} h-[104px]`} />
          <div className={`${BLOCK} h-[104px]`} />
        </div>
        <div className={`${BLOCK} mt-5 h-12 w-full`} />
      </div>
    </output>
  );
}

export function ChallengeHistorySkeleton({ label }: { label: string }) {
  return (
    <output aria-busy="true" aria-label={label} className="block space-y-2">
      {[0, 1, 2].map((row) => (
        <div
          className="flex items-center justify-between gap-3.5 rounded-xl border border-neutral-200/90 bg-neutral-50/70 p-3.5"
          key={row}
        >
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex items-center gap-2">
              <div className={`${BLOCK} h-4 w-14 rounded-full`} />
              <div className={`${BLOCK} h-4 w-24 rounded-md`} />
            </div>
            <div className={`${BLOCK} h-3 w-32 rounded-md`} />
          </div>
          <div className="space-y-1.5">
            <div className={`${BLOCK} ml-auto h-4 w-12 rounded-md`} />
            <div className={`${BLOCK} h-3 w-16 rounded-md`} />
          </div>
        </div>
      ))}
    </output>
  );
}
