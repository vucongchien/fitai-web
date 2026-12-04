import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it, vi } from "vitest";

const setLocaleAction = vi.fn<(locale: string) => Promise<boolean>>();

vi.mock("@/shared/i18n/actions", () => ({
  setLocaleAction: (locale: string) => setLocaleAction(locale),
}));

const MESSAGES = { common: { language: { label: "Language" } } };

async function renderToggle(enabled: boolean) {
  vi.resetModules();
  vi.doMock("@/shared/i18n/config", async (importOriginal) => ({
    ...(await importOriginal<typeof import("@/shared/i18n/config")>()),
    LOCALE_SWITCHING_ENABLED: enabled,
  }));
  const { LocaleToggle } = await import("@/shared/i18n/locale-toggle");
  return render(
    <NextIntlClientProvider locale="en" messages={MESSAGES}>
      <LocaleToggle />
    </NextIntlClientProvider>,
  );
}

describe("LocaleToggle", () => {
  it("renders nothing while switching is disabled", async () => {
    const { container } = await renderToggle(false);
    expect(container.innerHTML).toBe("");
  });

  it("shows the current flag and switches from the menu", async () => {
    const reload = vi.fn();
    vi.stubGlobal("location", { ...window.location, reload });
    setLocaleAction.mockResolvedValue(true);
    await renderToggle(true);

    const trigger = screen.getByRole("button", { name: "Language: English" });
    const menu = screen.getByRole("menu", { hidden: true });
    expect(trigger.getAttribute("popovertarget")).toBe(menu.id);
    expect(menu.getAttribute("aria-label")).toBe("Language");
    expect(
      screen
        .getByRole("menuitemradio", { hidden: true, name: /English/ })
        .getAttribute("aria-checked"),
    ).toBe("true");

    fireEvent.click(screen.getByRole("menuitemradio", { hidden: true, name: /Tiếng Việt/ }));
    await waitFor(() => expect(reload).toHaveBeenCalledOnce());
    expect(setLocaleAction).toHaveBeenCalledWith("vi");
  });
});
