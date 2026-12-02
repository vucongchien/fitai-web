import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { LanguageSwitcherRow } from "@/features/profile/components/language-switcher-row";

import viSettings from "../../../messages/vi/settings.json";

const mockRefresh = vi.fn();
const mockSetLocaleAction = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    refresh: mockRefresh,
  }),
}));

vi.mock("@/shared/i18n/actions", () => ({
  setLocaleAction: (...args: unknown[]) => mockSetLocaleAction(...args),
}));

function renderSwitcher(locale: "vi" | "en" = "vi") {
  return render(
    <NextIntlClientProvider locale={locale} messages={{ settings: viSettings }}>
      <LanguageSwitcherRow />
    </NextIntlClientProvider>,
  );
}

describe("LanguageSwitcherRow", () => {
  beforeEach(() => {
    mockRefresh.mockReset();
    mockSetLocaleAction.mockReset();
    document.documentElement.lang = "vi";
  });

  it("marks the active locale and switches locale on click", async () => {
    mockSetLocaleAction.mockResolvedValue({ ok: true, locale: "en" });

    renderSwitcher("vi");

    const viButton = screen.getByRole("button", { name: "Tiếng Việt" });
    const enButton = screen.getByRole("button", { name: "English" });

    expect(viButton).toHaveAttribute("aria-pressed", "true");
    expect(enButton).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(enButton);

    await waitFor(() => {
      expect(mockSetLocaleAction).toHaveBeenCalledWith("en");
      expect(mockRefresh).toHaveBeenCalledTimes(1);
    });
    expect(document.documentElement.lang).toBe("en");
  });

  it("does nothing when clicking the already active locale", () => {
    renderSwitcher("vi");

    fireEvent.click(screen.getByRole("button", { name: "Tiếng Việt" }));

    expect(mockSetLocaleAction).not.toHaveBeenCalled();
    expect(mockRefresh).not.toHaveBeenCalled();
  });

  it("shows an error alert when updating locale fails", async () => {
    mockSetLocaleAction.mockResolvedValue({ ok: false, error: "Unsupported locale." });

    renderSwitcher("vi");
    fireEvent.click(screen.getByRole("button", { name: "English" }));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(viSettings.rows.language.error);
    });
    expect(mockRefresh).not.toHaveBeenCalled();
  });
});
