"use client";

import { Search, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import type { ActivityFeedVM } from "../model/social.types";
import { searchPostsAction } from "../server/social-actions";
import { FeedCard } from "./feed-card";

export function PostSearch({
  onClose,
  currentUserId,
}: {
  onClose: () => void;
  currentUserId?: string;
}) {
  const t = useTranslations("social.search");
  const [query, setQuery] = useState("");
  const [submitted, setSubmitted] = useState("");
  const [results, setResults] = useState<ActivityFeedVM | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function search(term: string, cursor = "") {
    if (!term.trim() || loading) {
      return;
    }
    setLoading(true);
    setError("");
    try {
      const next = await searchPostsAction(term, cursor);
      setResults((previous) =>
        cursor && previous
          ? { items: [...previous.items, ...next.items], nextCursor: next.nextCursor }
          : next,
      );
      setSubmitted(term);
    } catch {
      setError(t("error"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="bg-white">
      <form
        className="flex items-center gap-2 border-b border-neutral-100 px-4 py-3 sm:px-6"
        onSubmit={(event) => {
          event.preventDefault();
          void search(query);
        }}
      >
        <label className="sr-only" htmlFor="community-post-search">
          {t("label")}
        </label>
        <input
          id="community-post-search"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t("placeholder")}
          className="min-h-12 min-w-0 flex-1 rounded-xl border border-neutral-300 px-3 text-sm focus-visible:outline-2 focus-visible:outline-action"
        />
        <button
          type="submit"
          disabled={loading || !query.trim()}
          aria-label={t("submitAria")}
          className="grid size-12 shrink-0 place-items-center rounded-xl bg-neutral-100 text-neutral-700 hover:bg-neutral-200 focus-visible:outline-2 focus-visible:outline-action disabled:opacity-50"
        >
          <Search size={18} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onClose}
          aria-label={t("closeAria")}
          className="grid size-12 shrink-0 place-items-center rounded-xl text-neutral-700 hover:bg-neutral-100 focus-visible:outline-2 focus-visible:outline-action"
        >
          <X size={18} aria-hidden="true" />
        </button>
      </form>
      {loading && <output className="block p-4 text-center text-sm">{t("searching")}</output>}
      {error && (
        <p role="alert" className="p-4 text-center text-sm text-red-600">
          {error}
        </p>
      )}
      {results && !loading && !error && results.items.length === 0 && (
        <p className="p-8 text-center text-sm text-neutral-500">{t("empty")}</p>
      )}
      <div className="divide-y divide-neutral-100">
        {results?.items.map((item) => (
          <FeedCard key={item.id} item={item} currentUserId={currentUserId} />
        ))}
      </div>
      {results?.nextCursor && (
        <button
          type="button"
          disabled={loading}
          onClick={() => void search(submitted, results.nextCursor)}
          className="block mx-auto p-4 text-sm font-semibold disabled:opacity-50"
        >
          {t("loadMore")}
        </button>
      )}
    </div>
  );
}
