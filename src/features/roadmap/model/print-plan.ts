import { buildRoadmapPrintHtml, type RoadmapPrintOptions } from "@/shared/roadmap/print-plan-html";
import type { RoadmapPageData } from "@/shared/roadmap/roadmap-page.types";

export * from "@/shared/roadmap/print-plan-html";

/** Triggers browser Print / Save as PDF via a hidden iframe. */
export function printRoadmapPlan(
  data: RoadmapPageData,
  options?: Partial<RoadmapPrintOptions>,
): void {
  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "1px";
  iframe.style.height = "1px";
  iframe.style.border = "0";
  iframe.style.visibility = "hidden";
  iframe.setAttribute("aria-hidden", "true");

  const cleanup = () => {
    setTimeout(() => {
      iframe.remove();
    }, 500);
  };

  iframe.addEventListener(
    "load",
    () => {
      const win = iframe.contentWindow;
      if (!win) {
        cleanup();
        return;
      }
      win.addEventListener("afterprint", cleanup, { once: true });
      win.requestAnimationFrame(() => {
        win.focus();
        win.print();
      });
    },
    { once: true },
  );

  iframe.srcdoc = buildRoadmapPrintHtml(data, options);
  document.body.append(iframe);
}
