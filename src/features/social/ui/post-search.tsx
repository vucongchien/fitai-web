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
  const t = useTranslations("social");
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
      setError(t("search.error"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="bg-white">
      <form
        className="flex items-center gap-2 p-4 border-b border-neutral-100"
        onSubmit={(event) => {
          event.preventDefault();
          void search(query);
        }}
      >
        <label className="sr-only" htmlFor="community-post-search">
          {t("search.label")}
        </label>
        <input
          id="community-post-search"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t("search.placeholder")}
          className="min-w-0 flex-1 rounded-xl border border-neutral-300 px-3 py-2 text-sm"
        />
        <button
          type="submit"
          disabled={loading || !query.trim()}
          aria-label={t("search.submitAria")}
          className="rounded-xl p-2 hover:bg-neutral-100 disabled:opacity-50"
        >
          <Search size={20} />
        </button>
        <button
          type="button"
          onClick={onClose}
          aria-label={t("search.closeAria")}
          className="rounded-xl p-2 hover:bg-neutral-100"
        >
          <X size={20} />
        </button>
      </form>
      {loading && (
        <output className="block p-4 text-center text-sm">{t("search.searching")}</output>
      )}
      {error && (
        <p role="alert" className="p-4 text-center text-sm text-red-600">
          {error}
        </p>
      )}
      {results && !loading && !error && results.items.length === 0 && (
        <p className="p-8 text-center text-sm text-neutral-500">{t("search.empty")}</p>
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
          {t("search.loadMore")}
        </button>
      )}
    </div>
  );
}
