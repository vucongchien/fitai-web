"use client";

import { ImageUp, Plus } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useId, useState, useTransition } from "react";

import {
  checkCoverFile,
  emptySponsoredForm,
  parseSponsoredForm,
} from "@/features/partner/model/sponsored-form";
import type {
  SponsoredFieldErrors,
  SponsoredFormValues,
} from "@/features/partner/model/sponsored-form";
import {
  createSponsoredImageUploadAction,
  createSponsoredPostAction,
  deleteSponsoredPostAction,
  endSponsoredPostAction,
  updateSponsoredPostAction,
} from "@/features/partner/server/sponsored-actions";
import type { FeedItemVM } from "@/features/social/model/social.types";
import { SponsoredCardBody } from "@/features/social/ui/sponsored-card-body";
import { FormFeedback, invalidField } from "@/shared/ui/form-feedback";

/** yyyy-mm-dd in local time, for a date input. */
function localDay(iso?: string): string {
  if (!iso) {
    return "";
  }
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function formFromItem(item: FeedItemVM): SponsoredFormValues {
  const s = item.sponsored;
  if (!s) {
    return emptySponsoredForm;
  }
  return {
    title: s.title,
    coverImageUrl: s.coverImageUrl,
    ctaLabel: s.ctaLabel,
    ctaUrl: s.ctaUrl,
    description: s.description,
    promoCode: s.promoCode,
    endsOn: s.running ? localDay(s.endsAt) : "",
  };
}

interface FieldSpec {
  key: keyof SponsoredFormValues;
  label: string;
  hint?: string;
  optional?: boolean;
  long?: boolean;
  type?: "text" | "url" | "date";
}

const FIELDS: FieldSpec[] = [
  { key: "title", label: "Title", hint: "Up to 80 characters" },
  {
    key: "coverImageUrl",
    label: "Cover image URL",
    hint: "https link, or upload below",
    type: "url",
  },
  { key: "ctaLabel", label: "Button label", hint: "e.g. Shop now" },
  { key: "ctaUrl", label: "Button link", hint: "https link to your site", type: "url" },
  {
    key: "description",
    label: "Description",
    hint: "Up to 500 characters",
    optional: true,
    long: true,
  },
  { key: "promoCode", label: "Promo code", hint: "Letters, digits, - or _", optional: true },
];

const END_DATE: FieldSpec = {
  key: "endsOn",
  label: "End date",
  hint: "Leave empty to run until you end it",
  optional: true,
  type: "date",
};

/** Where a partner creates, edits and ends its sponsored posts. */
export function SponsoredPostsPanel({ initialItems }: { initialItems: FeedItemVM[] }) {
  const t = useTranslations("common.partnerDashboard");
  const format = useFormatter();
  const feedbackId = useId();
  const [items, setItems] = useState(initialItems);
  const [editing, setEditing] = useState<{ id: string | null; values: SponsoredFormValues } | null>(
    null,
  );
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<SponsoredFieldErrors>({});
  const [uploading, setUploading] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const setField = (key: keyof SponsoredFormValues, value: string) => {
    setError("");
    setFieldErrors((cur) => ({ ...cur, [key]: undefined }));
    setEditing((cur) => (cur ? { ...cur, values: { ...cur.values, [key]: value } } : cur));
  };

  const upsert = (item: FeedItemVM) =>
    setItems((cur) => [item, ...cur.filter((it) => it.id !== item.id)]);

  const save = (form: HTMLFormElement) => {
    if (!editing) {
      return;
    }
    const parsed = parseSponsoredForm(editing.values);
    if (!parsed.ok) {
      setError("");
      setFieldErrors(parsed.fieldErrors);
      const [field] = Object.keys(parsed.fieldErrors);
      const input = field ? form.elements.namedItem(field) : null;
      if (input instanceof HTMLElement) {
        input.focus();
      }
      return;
    }
    setError("");
    setFieldErrors({});
    startTransition(async () => {
      const res = editing.id
        ? await updateSponsoredPostAction(editing.id, parsed.input)
        : await createSponsoredPostAction(parsed.input);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      upsert(res.item);
      setEditing(null);
    });
  };

  const endAd = (id: string) =>
    startTransition(async () => {
      const res = await endSponsoredPostAction(id);
      if (res.ok) {
        upsert(res.item);
      } else {
        setError(res.error);
      }
    });

  const deleteAd = (id: string) =>
    startTransition(async () => {
      const res = await deleteSponsoredPostAction(id);
      setConfirmDelete(null);
      if (res.ok) {
        setItems((cur) => cur.filter((it) => it.id !== id));
      } else {
        setError(res.error);
      }
    });

  const uploadCover = async (file: File | undefined) => {
    if (!file) {
      return;
    }
    const problem = checkCoverFile(file);
    if (problem) {
      setError(problem);
      return;
    }
    setError("");
    setUploading(true);
    try {
      const signed = await createSponsoredImageUploadAction(file.name, file.type);
      if (!signed.ok) {
        setError(signed.error);
        return;
      }
      const put = await fetch(signed.uploadUrl, { method: "PUT", body: file });
      if (!put.ok) {
        setError("The upload failed. Try again or paste an image link.");
        return;
      }
      setField("coverImageUrl", signed.publicUrl);
    } catch {
      setError("The upload failed. Try again or paste an image link.");
    } finally {
      setUploading(false);
    }
  };

  const preview = editing?.values;
  const previewReady = preview && preview.title && preview.coverImageUrl && preview.ctaLabel;

  const renderField = (f: FieldSpec) => {
    if (!editing) {
      return null;
    }
    const id = `sponsored-${f.key}`;
    const problem = fieldErrors[f.key];
    const control = {
      ...invalidField(problem, feedbackId),
      "aria-describedby": problem ? `${id}-note ${feedbackId}` : `${id}-note`,
      name: f.key,
      "aria-required": f.optional ? undefined : true,
      id,
      onChange: (e: { target: { value: string } }) => setField(f.key, e.target.value),
      value: editing.values[f.key],
    };
    return (
      <div className="sponsored-panel__field" key={f.key}>
        <label htmlFor={id}>
          {f.label}
          {f.optional ? " (Optional)" : ""}
        </label>
        {f.long ? (
          <textarea rows={3} {...control} />
        ) : (
          <input type={f.type ?? "text"} {...control} />
        )}
        <small id={`${id}-note`}>{f.hint}</small>
      </div>
    );
  };

  return (
    <section className="sponsored-panel" aria-labelledby="sponsored-panel-title">
      <div className="sponsored-panel__head">
        <div>
          <h2 className="text-lg font-bold font-display" id="sponsored-panel-title">
            {t("sponsoredTitle")}
          </h2>
          <p className="text-sm text-[var(--color-text-muted)]">
            {t("sponsoredSubtitle")}
          </p>
        </div>
        {!editing ? (
          <button
            className="sponsored-panel__primary"
            onClick={() => {
              setError("");
              setFieldErrors({});
              setEditing({ id: null, values: emptySponsoredForm });
            }}
            type="button"
          >
            <Plus aria-hidden="true" size={16} />
            {t("newPost")}
          </button>
        ) : null}
      </div>

      <FormFeedback id={feedbackId} messages={[error, ...Object.values(fieldErrors)]} />

      {editing ? (
        <div className="sponsored-panel__editor">
          <form
            className="sponsored-panel__form"
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              save(e.currentTarget);
            }}
          >
            {FIELDS.map(renderField)}
            <label className="sponsored-panel__upload">
              <ImageUp aria-hidden="true" size={16} />
              <span>{uploading ? "Uploading…" : `${t("uploadCover")} (JPEG, PNG, WebP, ≤ 5 MB)`}</span>
              <input
                accept="image/jpeg,image/png,image/webp"
                aria-label={t("uploadCover")}
                disabled={uploading}
                onChange={(e) => void uploadCover(e.target.files?.[0])}
                type="file"
              />
            </label>
            {renderField(END_DATE)}
            <div className="sponsored-panel__buttons">
              <button
                className="sponsored-panel__primary"
                disabled={pending || uploading}
                type="submit"
              >
                {editing.id ? "Save" : "Publish"}
              </button>
              <button
                className="sponsored-panel__quiet"
                disabled={pending}
                onClick={() => {
                  setError("");
                  setFieldErrors({});
                  setEditing(null);
                }}
                type="button"
              >
                {t("cancel")}
              </button>
            </div>
          </form>
          <div className="sponsored-panel__preview" aria-label={t("preview")}>
            <p className="sponsored-panel__preview-label">{t("preview")}</p>
            {previewReady ? (
              <SponsoredCardBody
                sponsored={{
                  title: preview.title,
                  coverImageUrl: preview.coverImageUrl,
                  ctaLabel: preview.ctaLabel,
                  ctaUrl: preview.ctaUrl,
                  description: preview.description,
                  promoCode: preview.promoCode,
                  endsAt: preview.endsOn ? `${preview.endsOn}T23:59:59` : undefined,
                  running: true,
                }}
              />
            ) : (
              <p className="text-sm text-[var(--color-text-muted)]">
                {t("previewHint")}
              </p>
            )}
          </div>
        </div>
      ) : null}

      {items.length === 0 && !editing ? (
        <p className="text-sm text-[var(--color-text-muted)]">{t("noPosts")}</p>
      ) : (
        <ul className="sponsored-panel__list">
          {items.map((item) => {
            const running = item.sponsored?.running ?? false;
            return (
              <li className="sponsored-panel__item" key={item.id}>
                <div className="min-w-0">
                  <p className="font-semibold truncate">{item.sponsored?.title ?? item.caption}</p>
                  <p className="text-xs text-[var(--color-text-muted)]">
                    ♥ {item.reactionCount} · 💬 {item.commentCount}
                    {item.sponsored?.endsAt && running
                      ? ` · ends ${format.dateTime(new Date(item.sponsored.endsAt))}`
                      : ""}
                  </p>
                </div>
                <span
                  className={
                    running ? "sponsored-panel__status--on" : "sponsored-panel__status--off"
                  }
                >
                  {running ? "Running" : "Ended"}
                </span>
                <div className="sponsored-panel__item-actions">
                  <button
                    className="sponsored-panel__quiet"
                    disabled={pending}
                    onClick={() => {
                      setError("");
                      setFieldErrors({});
                      setEditing({ id: item.id, values: formFromItem(item) });
                    }}
                    type="button"
                  >
                    {t("edit")}
                  </button>
                  {running ? (
                    <button
                      className="sponsored-panel__quiet"
                      disabled={pending}
                      onClick={() => endAd(item.id)}
                      type="button"
                    >
                      {t("end")}
                    </button>
                  ) : null}
                  {confirmDelete === item.id ? (
                    <>
                      <button
                        className="sponsored-panel__danger"
                        disabled={pending}
                        onClick={() => deleteAd(item.id)}
                        type="button"
                      >
                        {t("yesDelete")}
                      </button>
                      <button
                        className="sponsored-panel__quiet"
                        disabled={pending}
                        onClick={() => setConfirmDelete(null)}
                        type="button"
                      >
                        {t("keep")}
                      </button>
                    </>
                  ) : (
                    <button
                      className="sponsored-panel__quiet"
                      disabled={pending}
                      onClick={() => setConfirmDelete(item.id)}
                      type="button"
                    >
                      {t("del")}
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
