import { render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { usePathname } from "next/navigation";
import { describe, expect, it } from "vitest";

import { BottomNavigation } from "@/shared/ui/bottom-navigation";

import enCommon from "../../messages/en/common.json";

vi.mock<typeof import("next/navigation")>(import("next/navigation"), () => ({
  usePathname: vi.fn(),
}));

vi.mock<typeof import("next/link")>(import("next/link"), () => ({
  default: ({ children, href, ...props }: React.ComponentPropsWithRef<"a">) => (
    <a href={href as string} {...props}>
      {children}
    </a>
  ),
}));

describe(BottomNavigation, () => {
  const renderBottomNav = () =>
    render(
      <NextIntlClientProvider locale="en" messages={{ common: enCommon }}>
        <BottomNavigation />
      </NextIntlClientProvider>,
    );

  it("renders a nav landmark with descriptive aria-label", () => {
    vi.mocked(usePathname).mockReturnValue("/home");
    renderBottomNav();

    expect(screen.getByRole("navigation", { name: /primary navigation/i })).toBeInTheDocument();
  });

  it("marks the active route with aria-current='page'", () => {
    vi.mocked(usePathname).mockReturnValue("/nutrition");
    renderBottomNav();

    const activeLink = screen.getByRole("link", { name: /nutrition/i });
    expect(activeLink).toHaveAttribute("aria-current", "page");
  });

  it("does NOT set aria-current on inactive routes", () => {
    vi.mocked(usePathname).mockReturnValue("/nutrition");
    renderBottomNav();

    const homeLink = screen.getByRole("link", { name: /today/i });
    expect(homeLink).not.toHaveAttribute("aria-current");

    const profileLink = screen.getByRole("link", { name: /profile/i });
    expect(profileLink).not.toHaveAttribute("aria-current");
  });

  it("renders all 6 navigation destinations", () => {
    vi.mocked(usePathname).mockReturnValue("/home");
    renderBottomNav();

    expect(screen.getByRole("link", { name: /today/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /nutrition/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /workout/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /arena/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /community/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /profile/i })).toBeInTheDocument();
  });

  it("treats /schedule sub-paths as the Workout route being active", () => {
    vi.mocked(usePathname).mockReturnValue("/schedule");
    renderBottomNav();

    const workoutLink = screen.getByRole("link", { name: /workout/i });
    expect(workoutLink).toHaveAttribute("aria-current", "page");
  });

  it("hides decorative icons from assistive technology", () => {
    vi.mocked(usePathname).mockReturnValue("/home");
    const { container } = renderBottomNav();

    const hiddenSvgs = container.querySelectorAll("svg[aria-hidden='true']");
    // 6 nav icons should all be aria-hidden
    expect(hiddenSvgs.length).toBeGreaterThanOrEqual(6);
  });
});
