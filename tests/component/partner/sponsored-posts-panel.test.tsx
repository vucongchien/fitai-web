import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { checkCoverFile, parseSponsoredForm } from "@/features/partner/model/sponsored-form";
import { SponsoredPostsPanel } from "@/features/partner/ui/sponsored-posts-panel";
import type { FeedItemVM } from "@/features/social/model/social.types";
import { toast } from "@/shared/ui/toast";

import { renderWithIntl } from "../../support/intl";

const create = vi.fn();
const end = vi.fn();
const upload = vi.fn();
const remove = vi.fn();
vi.mock("@/features/partner/server/sponsored-actions", () => ({
  createSponsoredPostAction: (input: unknown) => create(input),
  updateSponsoredPostAction: vi.fn(),
  endSponsoredPostAction: (id: string) => end(id),
  createSponsoredImageUploadAction: (name: string, type: string) => upload(name, type),
  deleteSponsoredPostAction: (id: string) => remove(id),
}));

vi.mock("@/shared/ui/toast", () => ({
  toast: { error: vi.fn(() => "sponsored-validation"), dismiss: vi.fn() },
}));

const adItem = (id: string, title: string, running = true): FeedItemVM => ({
  id,
  userId: "brand-1",
  authorName: "Gym Brand",
  authorAvatarUrl: "",
  itemType: "SPONSORED",
  caption: title,
  reactionCount: 3,
  commentCount: 1,
  userReaction: "",
  createdAt: "2026-11-30T09:00:00Z",
  sponsored: {
    title,
    coverImageUrl: "https://cdn.example.com/a.jpg",
    ctaLabel: "Shop now",
    ctaUrl: "https://shop.example.com",
    description: "",
    promoCode: "",
    running,
  },
});

const valid = {
  title: "Winter sale",
  coverImageUrl: "https://cdn.example.com/a.jpg",
  ctaLabel: "Shop now",
  ctaUrl: "https://shop.example.com",
  description: "",
  promoCode: "FITAI30",
  endsOn: "",
};

describe("parseSponsoredForm", () => {
  it("accepts a valid ad and rejects unsafe or oversized fields", () => {
    expect(parseSponsoredForm(valid).ok).toBe(true);
    expect(parseSponsoredForm({ ...valid, ctaUrl: "javascript:alert(1)" })).toMatchObject({
      ok: false,
      error: expect.stringMatching(/https/i),
    });
    expect(parseSponsoredForm({ ...valid, coverImageUrl: "http://x.com/a.jpg" }).ok).toBe(false);
    expect(parseSponsoredForm({ ...valid, title: "a".repeat(81) }).ok).toBe(false);
    expect(parseSponsoredForm({ ...valid, promoCode: "FIT AI" }).ok).toBe(false);
    expect(parseSponsoredForm({ ...valid, endsOn: "2000-01-01" }).ok).toBe(false);
  });

  it("limits cover uploads to images up to 5 MB", () => {
    expect(checkCoverFile({ size: 1024, type: "image/png" })).toBeNull();
    expect(checkCoverFile({ size: 6 * 1024 * 1024, type: "image/png" })).toMatch(/5 MB/);
    expect(checkCoverFile({ size: 1024, type: "image/gif" })).toMatch(/JPEG, PNG or WebP/);
  });
});

function fill(label: RegExp, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

describe("SponsoredPostsPanel", () => {
  beforeEach(() => vi.clearAllMocks());

  it("lists the partner's ads with their status", () => {
    renderWithIntl(
      <SponsoredPostsPanel
        initialItems={[adItem("ad-1", "Running ad"), adItem("ad-2", "Old ad", false)]}
      />,
    );
    expect(screen.getByText("Running ad")).toBeInTheDocument();
    expect(screen.getByText("Running")).toBeInTheDocument();
    expect(screen.getByText("Ended")).toBeInTheDocument();
  });

  it("refuses an unsafe link before calling the server", () => {
    renderWithIntl(<SponsoredPostsPanel initialItems={[]} />);
    fireEvent.click(screen.getByRole("button", { name: /new sponsored post/i }));
    fill(/^title/i, "Winter sale");
    fill(/cover image url/i, "https://cdn.example.com/a.jpg");
    fill(/button label/i, "Shop now");
    fill(/button link/i, "javascript:alert(1)");
    fireEvent.click(screen.getByRole("button", { name: /^publish$/i }));
    expect(toast.error).toHaveBeenCalledWith(expect.stringMatching(/https/i));
    expect(create).not.toHaveBeenCalled();
  });

  it("publishes with a live preview and shows the new ad", async () => {
    create.mockResolvedValue({ ok: true, item: adItem("ad-9", "Winter sale") });
    renderWithIntl(<SponsoredPostsPanel initialItems={[]} />);
    fireEvent.click(screen.getByRole("button", { name: /new sponsored post/i }));
    fill(/^title/i, "Winter sale");
    fill(/cover image url/i, "https://cdn.example.com/a.jpg");
    fill(/button label/i, "Shop now");
    fill(/button link/i, "https://shop.example.com");
    expect(screen.getByRole("heading", { name: "Winter sale" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /^publish$/i }));
    await waitFor(() =>
      expect(create).toHaveBeenCalledWith(
        expect.objectContaining({ title: "Winter sale", ctaUrl: "https://shop.example.com" }),
      ),
    );
    expect(await screen.findByText("Running")).toBeInTheDocument();
  });

  it("ends a running ad", async () => {
    end.mockResolvedValue({ ok: true, item: adItem("ad-1", "Running ad", false) });
    renderWithIntl(<SponsoredPostsPanel initialItems={[adItem("ad-1", "Running ad")]} />);
    fireEvent.click(screen.getByRole("button", { name: /^end$/i }));
    await waitFor(() => expect(end).toHaveBeenCalledWith("ad-1"));
    expect(await screen.findByText("Ended")).toBeInTheDocument();
  });

  it("rejects a cover over 5 MB without asking for an upload URL", () => {
    renderWithIntl(<SponsoredPostsPanel initialItems={[]} />);
    fireEvent.click(screen.getByRole("button", { name: /new sponsored post/i }));
    const big = new File([new Uint8Array(6 * 1024 * 1024)], "big.png", { type: "image/png" });
    fireEvent.change(screen.getByLabelText(/upload cover/i), { target: { files: [big] } });
    expect(toast.error).toHaveBeenCalledWith(expect.stringMatching(/5 MB/));
    expect(upload).not.toHaveBeenCalled();
  });

  it("clears an old error once the partner edits the form", () => {
    renderWithIntl(<SponsoredPostsPanel initialItems={[]} />);
    fireEvent.click(screen.getByRole("button", { name: /new sponsored post/i }));
    const big = new File([new Uint8Array(6 * 1024 * 1024)], "big.png", { type: "image/png" });
    fireEvent.change(screen.getByLabelText(/upload cover/i), { target: { files: [big] } });
    expect(toast.error).toHaveBeenCalled();
    fill(/cover image url/i, "https://cdn.example.com/a.jpg");
    expect(toast.dismiss).toHaveBeenCalledWith("sponsored-validation", { immediate: true });
  });

  it("deletes a post only after confirming", async () => {
    remove.mockResolvedValue({ ok: true });
    renderWithIntl(
      <SponsoredPostsPanel
        initialItems={[adItem("ad-1", "Old ad", false), adItem("ad-2", "Keep me")]}
      />,
    );
    fireEvent.click(screen.getAllByRole("button", { name: /^delete$/i })[0]);
    expect(remove).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: /yes, delete/i }));
    await waitFor(() => expect(remove).toHaveBeenCalledWith("ad-1"));
    await waitFor(() => expect(screen.queryByText("Old ad")).toBeNull());
    expect(screen.getByText("Keep me")).toBeInTheDocument();
  });

  it("marks optional fields like onboarding and leaves required ones plain", () => {
    renderWithIntl(<SponsoredPostsPanel initialItems={[]} />);
    fireEvent.click(screen.getByRole("button", { name: /new sponsored post/i }));
    for (const label of ["Title", "Cover image URL", "Button label", "Button link"]) {
      expect(screen.getByLabelText(label)).toHaveAttribute("aria-required", "true");
    }
    for (const label of [
      "Description (Optional)",
      "Promo code (Optional)",
      "End date (Optional)",
    ]) {
      expect(screen.getByLabelText(label)).not.toHaveAttribute("aria-required");
    }
  });

  it("marks every missing field and shows one notification without adding rows", () => {
    renderWithIntl(<SponsoredPostsPanel initialItems={[]} />);
    fireEvent.click(screen.getByRole("button", { name: /new sponsored post/i }));
    fireEvent.click(screen.getByRole("button", { name: /^publish$/i }));

    expect(toast.error).toHaveBeenCalledTimes(1);
    expect(toast.error).toHaveBeenCalledWith(
      expect.stringMatching(/Add a title[\s\S]*Add a button label/),
    );
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByLabelText("Title")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText("Description (Optional)")).not.toHaveAttribute("aria-invalid");
    expect(create).not.toHaveBeenCalled();

    fill(/^title/i, "Winter sale");
    expect(screen.getByLabelText("Title")).not.toHaveAttribute("aria-invalid");
  });
});
