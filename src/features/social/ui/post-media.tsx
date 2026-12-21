import { useTranslations } from "next-intl";
import Image from "next/image";

const WEB_URL = /^https?:\/\//i;

export function PostMedia({ urls, authorName }: { urls: readonly string[]; authorName: string }) {
  const t = useTranslations("social.feed");
  const images = urls.filter((url) => WEB_URL.test(url) && URL.canParse(url));
  if (images.length === 0) return null;

  const single = images.length === 1;

  return (
    <div
      className={`mt-2.5 grid gap-1 overflow-hidden rounded-xl border border-neutral-200/80 ${single ? "" : "grid-cols-2"}`}
    >
      {images.map((url, index) => (
        <div
          className={`relative bg-neutral-100 ${single ? "aspect-[4/3]" : "aspect-square"} ${images.length === 3 && index === 0 ? "col-span-2 !aspect-[2/1]" : ""}`}
          key={`${index}-${url}`}
        >
          {/* Posts accept image links from any host, which the optimizer would reject. */}
          <Image
            alt={t("photoAlt", { index: index + 1, name: authorName })}
            className="object-cover"
            fill
            sizes="(max-width: 640px) 100vw, 560px"
            src={url}
            unoptimized
          />
        </div>
      ))}
    </div>
  );
}
