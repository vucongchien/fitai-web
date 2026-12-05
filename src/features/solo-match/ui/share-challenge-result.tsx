"use client";

import { Share2 } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { CreatePostModal } from "@/features/social/ui/create-post-modal";
import { Button, buttonVariants } from "@/shared/ui/button";

export function ShareChallengeResult({ caption }: { caption: string }) {
  const t = useTranslations("challenge.resultPage");
  const [open, setOpen] = useState(false);
  const [postId, setPostId] = useState("");

  if (postId) {
    return (
      <Link
        className={buttonVariants({ size: "large", variant: "secondary" })}
        href={`/community/posts/${encodeURIComponent(postId)}`}
      >
        {t("viewSharedPost")}
      </Link>
    );
  }

  return (
    <>
      <Button onClick={() => setOpen(true)} size="large" type="button" variant="secondary">
        <Share2 aria-hidden="true" size={17} />
        {t("shareResult")}
      </Button>
      {open ? (
        <CreatePostModal
          initialCaption={caption}
          isOpen
          onClose={() => setOpen(false)}
          onPostCreated={(post) => setPostId(post.id)}
        />
      ) : null}
    </>
  );
}
