"use client";

import { UsersRound } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import type { FormEvent } from "react";
import { useId, useState, useTransition } from "react";

import { createPostAction } from "@/features/social/server/social-actions";
import { Button } from "@/shared/ui/button";
import { SelectField } from "@/shared/ui/compact-select";

export function InviteCommunityShare({ path }: { path: string }) {
  const t = useTranslations("challenge.inviteShare");
  const formId = useId();
  const audienceId = useId();
  const [visibility, setVisibility] = useState("PUBLIC");
  const [expanded, setExpanded] = useState(false);
  const [postId, setPostId] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function publish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || postId) return;
    const fields = new FormData(event.currentTarget);
    const caption = String(fields.get("caption") ?? "").trim();
    setError("");

    startTransition(async () => {
      try {
        const result = await createPostAction({
          caption: [caption, path].filter(Boolean).join("\n\n"),
          visibility,
        });
        if (result.success && result.item) {
          setPostId(result.item.id);
          return;
        }
        setError(result.message || "Couldn’t share the invitation. Try again.");
      } catch {
        setError("Couldn’t share the invitation. Try again.");
      }
    });
  }

  if (postId) {
    return (
      <p role="status" className="flex flex-wrap items-baseline gap-x-2 text-sm">
        {t("sharedToast")}
        <Link
          href={`/community/posts/${encodeURIComponent(postId)}`}
          className="font-semibold text-[var(--color-action)] underline underline-offset-4"
        >
          {t("viewPost")}
        </Link>
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <Button
        aria-controls={formId}
        aria-expanded={expanded}
        className="w-full"
        disabled={pending}
        onClick={() => setExpanded(!expanded)}
        size="large"
        type="button"
      >
        <UsersRound aria-hidden="true" size={18} />
        {t("title")}
      </Button>
      <form
        className="space-y-4 rounded-[var(--radius-surface)] border border-[var(--color-border)] bg-white p-4"
        hidden={!expanded}
        id={formId}
        onSubmit={publish}
      >
        <label className="block space-y-1.5 text-sm font-semibold">
          {t("messageLabel")}
          <textarea
            className="block w-full rounded-[10px] border border-[var(--color-border)] px-3 py-2.5 font-normal"
            defaultValue="Who’s up for a one-on-one workout?"
            maxLength={1000 - path.length - 2}
            name="caption"
            rows={3}
          />
        </label>
        <p className="flex items-center gap-2 text-sm text-[var(--color-text-muted)]">
          <UsersRound aria-hidden="true" size={16} />
          {t("linkAttached")}
        </p>
        <div className="grid items-end gap-3 sm:grid-cols-[1fr_auto]">
          <div className="space-y-1.5 text-sm font-semibold">
            <label htmlFor={audienceId} className="block">
              {t("audienceLabel")}
            </label>
            <SelectField
              id={audienceId}
              label={t("audienceLabel")}
              className="min-h-12 w-full rounded-[10px] border border-[var(--color-border)] bg-white px-3 font-normal"
              value={visibility}
              onChange={setVisibility}
              options={[
                { value: "PUBLIC", label: t("public") },
                { value: "FOLLOWERS_ONLY", label: t("followersOnly") },
              ]}
            />
          </div>
          <Button loading={pending} size="large" type="submit">
            {t("postInvite")}
          </Button>
        </div>
        {error ? (
          <p className="text-sm" role="alert">
            {error}
          </p>
        ) : null}
      </form>
    </div>
  );
}
