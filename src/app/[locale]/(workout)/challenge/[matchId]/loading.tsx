import { Swords } from "lucide-react";

export default function ArenaLoading() {
  return (
    <section className="mx-auto max-w-[960px] px-4 pt-8 sm:px-7">
      <Swords aria-hidden="true" className="mb-3 text-[var(--color-action)]" size={24} />
      <h1 className="text-2xl font-bold">1v1 Live Arena</h1>
      <p className="mt-2 text-sm text-neutral-600" role="status">
        Getting your duel ready…
      </p>
    </section>
  );
}
