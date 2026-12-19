import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";

import { ProgressMascotPreload, progressMascots } from "@/shared/mascots/progress";

it.each(["nutrition", "workout"] as const)(
  "sends only the %s ring artwork in its loading shell",
  (kind) => {
    expect.hasAssertions();
    const html = renderToStaticMarkup(<ProgressMascotPreload kind={kind} />);
    const doc = new DOMParser().parseFromString(html, "text/html");
    const links = doc.querySelectorAll('link[rel="preload"][as="image"][fetchpriority="low"]');
    expect(Array.from(links, (link) => link.getAttribute("href"))).toEqual(
      Object.values(progressMascots[kind]),
    );
    expect(links).toHaveLength(3);
  },
);
