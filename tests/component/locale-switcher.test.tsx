import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.unmock("next-intl");

import { LocaleSwitcher } from "@/shared/i18n/locale-switcher";

const setLocaleAction = vi.fn<(locale: string) => Promise<boolean>>();

vi.mock("@/shared/i18n/actions", () => ({
  setLocaleAction: (locale: string) => setLocaleAction(locale),
}));

const MESSAGES = {
  en: { common: { language: { label: "Language", name: { en: "English", vi: "Vietnamese" } } } },
  vi: { common: { language: { label: "Ngôn ngữ", name: { en: "Tiếng Anh", vi: "Tiếng Việt" } } } },
};

function renderIn(locale: "en" | "vi") {
  return render(
    <NextIntlClientProvider locale={locale} messages={MESSAGES[locale]}>
      <LocaleSwitcher />
    </NextIntlClientProvider>,
  );
}

describe("LocaleSwitcher", () => {
  const reload = vi.fn();

  beforeEach(() => {
    setLocaleAction.mockReset();
    reload.mockReset();
    vi.stubGlobal("location", { ...window.location, reload });
  });

  it("lists each language by its native name with the current one checked", () => {
    renderIn("vi");

    expect(screen.getByRole("group", { name: "Ngôn ngữ" })).toBeTruthy();
    expect(screen.getByText("Tiếng Anh")).toBeTruthy();

    expect(screen.getByRole("radio", { name: /Tiếng Việt/ })).toHaveProperty("checked", true);
    expect(screen.getByRole("radio", { name: /English/ })).toHaveProperty("checked", false);
  });

  it("saves the choice and reloads into the new locale", async () => {
    setLocaleAction.mockResolvedValue(true);
    renderIn("en");

    fireEvent.click(screen.getByRole("radio", { name: /Tiếng Việt/ }));

    await waitFor(() => expect(reload).toHaveBeenCalledOnce());
    expect(setLocaleAction).toHaveBeenCalledWith("vi");
  });

  it("stays put when the save is rejected", async () => {
    setLocaleAction.mockResolvedValue(false);
    renderIn("en");

    fireEvent.click(screen.getByRole("radio", { name: /Tiếng Việt/ }));

    await waitFor(() => expect(setLocaleAction).toHaveBeenCalledOnce());
    expect(reload).not.toHaveBeenCalled();
  });
});
