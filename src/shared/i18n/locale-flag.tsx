import type { AppLocale } from "./config";

const STRIPES = [0, 2, 4, 6, 8, 10, 12];

function UsFlag() {
  return (
    <>
      <rect width="19" height="13" fill="#fff" />
      {STRIPES.map((y) => (
        <rect key={y} y={y} width="19" height="1" fill="#b22234" />
      ))}
      <rect width="8" height="7" fill="#3c3b6e" />
    </>
  );
}

function VnFlag() {
  return (
    <>
      <rect width="19" height="13" fill="#da251d" />
      <path
        fill="#ff0"
        d="M9.5 2.6l.93 2.86h3.01l-2.43 1.77.93 2.86L9.5 8.32 7.06 10.1l.93-2.86-2.43-1.77h3.01z"
      />
    </>
  );
}

/** Small flag for a locale, drawn inline because flag emoji do not render on Windows. */
export function LocaleFlag({ locale }: { locale: AppLocale }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 19 13"
      className="h-3.5 w-5 shrink-0 overflow-hidden rounded-[3px] ring-1 ring-black/10"
    >
      {locale === "vi" ? <VnFlag /> : <UsFlag />}
    </svg>
  );
}
