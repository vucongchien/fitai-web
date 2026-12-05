"use client";

import { Code, ConnectError } from "@connectrpc/connect";
import { Coins, Shield } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, useSyncExternalStore } from "react";

import {
  type GetShopResponse,
  type ShopItem,
  ShopReward,
} from "@/shared/api/gen/contracts/supporting/gamification/v1/message/gamification_messages_pb";
import type { AppLocale } from "@/shared/i18n/config";
import { Button } from "@/shared/ui/button";

import { createGamificationBrowserClient } from "../api/shop-client";
import { useShopSnapshot } from "../model/use-shop-snapshot";
import { FramedAvatar } from "./framed-avatar";

import styles from "./shop-view.module.css";

const copy = {
  en: {
    title: "FitCoins Shop",
    balance: "Balance",
    freeze: "Streak Freeze",
    freezeDescription: "Protects one missed day. It is used automatically when that day closes.",
    frame: "Relay avatar frame",
    frameDescription: "Wear it on your profile, in Community and in Solo.",
    owned: "You have one",
    equipped: "Equipped",
    redeem: "Redeem",
    confirm: "Confirm",
    cancel: "Cancel",
    equip: "Equip",
    remove: "Remove",
    retry: "Try again",
    loadError: "The shop could not load.",
    empty: "No rewards are available.",
    confirmPrefix: "Redeem for",
    insufficient: "Not enough FitCoins",
    pending: "Checking your request…",
    success: "Reward redeemed.",
    tryAgain: "The result could not be confirmed. Retry to check the same request.",
    unavailable: "This reward changed or is no longer available.",
    alreadyOwned: "You already own",
    signInAgain: "Your session expired. Sign in again to continue.",
    appearanceError: "Your frame could not be updated.",
    check: "Check redemption",
    updated: "Frame updated.",
  },
  vi: {
    title: "Đổi FitCoins",
    balance: "Số dư",
    freeze: "Giữ chuỗi",
    freezeDescription: "Bảo vệ một ngày bỏ lỡ. Khiên tự dùng khi ngày đó kết thúc.",
    frame: "Khung avatar Relay",
    frameDescription: "Hiện trên hồ sơ, bài đăng Community và trong Solo.",
    owned: "Đã có 1",
    equipped: "Đang trang bị",
    redeem: "Đổi",
    confirm: "Xác nhận",
    cancel: "Hủy",
    equip: "Trang bị",
    remove: "Tháo khung",
    retry: "Thử lại",
    loadError: "Chưa tải được cửa hàng.",
    empty: "Chưa có vật phẩm để đổi.",
    confirmPrefix: "Đổi với giá",
    insufficient: "Chưa đủ FitCoins",
    pending: "Đang kiểm tra yêu cầu…",
    success: "Đã đổi vật phẩm.",
    tryAgain: "Chưa xác nhận được kết quả. Hãy thử lại để kiểm tra cùng giao dịch.",
    unavailable: "Vật phẩm đã thay đổi hoặc hiện không thể đổi.",
    alreadyOwned: "Bạn đã sở hữu",
    signInAgain: "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.",
    appearanceError: "Chưa cập nhật được khung.",
    check: "Kiểm tra giao dịch",
    updated: "Đã cập nhật khung.",
  },
} as const;

type PendingOrder = { sku: string; price: bigint; key: string };

function savePending(storageKey: string, order: PendingOrder) {
  try {
    sessionStorage.setItem(storageKey, JSON.stringify({ ...order, price: order.price.toString() }));
  } catch {
    // The in-memory order still supports retries in this view.
  }
}

function clearPending(storageKey: string) {
  try {
    sessionStorage.removeItem(storageKey);
  } catch {
    // The browser can disable storage.
  }
}

const subscribePending = () => () => {};

function readPending(storageKey: string): string | null {
  try {
    return sessionStorage.getItem(storageKey);
  } catch {
    return null;
  }
}

function restorePending(stored: string | null): PendingOrder | undefined {
  try {
    if (!stored) return;
    const value = JSON.parse(stored) as { sku?: unknown; price?: unknown; key?: unknown };
    if (
      typeof value.sku === "string" &&
      typeof value.price === "string" &&
      typeof value.key === "string"
    ) {
      return { sku: value.sku, price: BigInt(value.price), key: value.key };
    }
  } catch {
    // An invalid stored request cannot be retried.
  }
}

interface ShopViewProps {
  initialShop: GetShopResponse | null;
  userId: string;
  locale: AppLocale;
  athlete: { name: string; avatarUrl: string };
}

export function ShopView({ initialShop, userId, locale, athlete }: ShopViewProps) {
  const t = copy[locale];
  const formatNumber = new Intl.NumberFormat(locale);
  const { shop, refresh, setAppearance } = useShopSnapshot(initialShop);
  const [selected, setSelected] = useState<string>();
  const [inMemoryOrder, setRetryOrder] = useState<PendingOrder | null>();
  const [working, setWorking] = useState(false);
  const [notice, setNotice] = useState<{ text: string; error?: boolean }>();
  const lock = useRef(false);
  const router = useRouter();
  const storageKey = `fitai/shop/${userId}`;

  const stored = useSyncExternalStore(
    subscribePending,
    () => readPending(storageKey),
    () => null,
  );
  const retryOrder = inMemoryOrder === undefined ? restorePending(stored) : inMemoryOrder;

  async function action(run: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setWorking(true);
    setNotice(undefined);
    try {
      await run();
    } finally {
      lock.current = false;
      setWorking(false);
    }
  }

  function loadShop() {
    void action(async () => {
      try {
        await refresh();
      } catch {
        setNotice({ text: t.loadError, error: true });
      }
    });
  }

  function redeem(item: ShopItem) {
    void action(async () => {
      const order = retryOrder ?? {
        sku: item.sku,
        price: item.price,
        key: crypto.randomUUID(),
      };
      savePending(storageKey, order);
      try {
        await createGamificationBrowserClient().redeemShopItem(
          { sku: order.sku, expectedPrice: order.price, idempotencyKey: order.key },
          { timeoutMs: 8_000 },
        );
      } catch (error) {
        const connectError = ConnectError.from(error);
        const { code } = connectError;
        if (
          code === Code.FailedPrecondition ||
          code === Code.AlreadyExists ||
          code === Code.NotFound ||
          code === Code.InvalidArgument ||
          code === Code.Unauthenticated ||
          code === Code.PermissionDenied
        ) {
          clearPending(storageKey);
          setRetryOrder(null);
          setSelected(undefined);
          const itemName = item.reward === ShopReward.STREAK_FREEZE ? t.freeze : t.frame;
          const raw = connectError.rawMessage.toLowerCase();
          const text =
            code === Code.Unauthenticated
              ? t.signInAgain
              : code === Code.FailedPrecondition && raw.includes("insufficient")
                ? t.insufficient
                : code === Code.FailedPrecondition && raw.includes("already owned")
                  ? `${t.alreadyOwned}: ${itemName}.`
                  : t.unavailable;
          setNotice({ text, error: true });
          if (code !== Code.Unauthenticated) {
            await refresh().catch(() => undefined);
          }
          return;
        }
        setRetryOrder(order);
        setNotice({ text: t.tryAgain, error: true });
        return;
      }
      clearPending(storageKey);
      setRetryOrder(null);
      setSelected(undefined);
      setNotice({ text: t.success });
      await refresh().catch(() => undefined);
      router.refresh();
    });
  }

  function setFrame(key: string) {
    void action(async () => {
      try {
        const result = await createGamificationBrowserClient().setAvatarFrame(
          { frameKey: key },
          { timeoutMs: 5_000 },
        );
        if (result.appearance) setAppearance(result.appearance);
        setNotice({ text: t.updated });
      } catch {
        setNotice({ text: t.appearanceError, error: true });
      }
    });
  }

  return (
    <section className={styles.shop} aria-busy={working}>
      <header className={styles.header}>
        <h1>{t.title}</h1>
        {shop && (
          <span className={styles.balance}>
            <Coins size={17} aria-hidden /> {t.balance}
            <strong>{formatNumber.format(shop.balance)} FitCoins</strong>
          </span>
        )}
      </header>
      {notice && (
        <p
          className={notice.error ? `${styles.notice} ${styles.noticeError}` : styles.notice}
          role={notice.error ? "alert" : "status"}
        >
          {notice.text}
        </p>
      )}
      {working && !notice && (
        <p className={styles.notice} role="status">
          {t.pending}
        </p>
      )}
      {!shop && (
        <div className={styles.empty}>
          <p>{t.loadError}</p>
          <Button variant="secondary" type="button" disabled={working} onClick={loadShop}>
            {t.retry}
          </Button>
        </div>
      )}
      {shop?.items.length === 0 && <p className={styles.empty}>{t.empty}</p>}
      {shop &&
        shop.items.map((item) => {
          const freeze = item.reward === ShopReward.STREAK_FREEZE;
          const isEquipped = !freeze && shop.appearance?.frameKey === item.frameKey;
          const isRetry = retryOrder?.sku === item.sku;
          const insufficient = item.price > shop.balance;
          const waitingForAnother = Boolean(retryOrder) && !isRetry;
          return (
            <article className={styles.item} key={item.sku}>
              <div className={styles.itemVisual}>
                {freeze ? (
                  <Shield size={28} aria-hidden />
                ) : (
                  <FramedAvatar
                    name={athlete.name}
                    src={athlete.avatarUrl}
                    frameKey={item.frameKey}
                    size="medium"
                  />
                )}
              </div>
              <div className={styles.itemCopy}>
                <h2>{freeze ? t.freeze : t.frame}</h2>
                <p>{freeze ? t.freezeDescription : t.frameDescription}</p>
                <strong>
                  {item.owned && !freeze
                    ? isEquipped
                      ? t.equipped
                      : t.owned
                    : `${formatNumber.format(item.price)} FitCoins`}
                </strong>
                {!item.owned && insufficient && !isRetry && <p>{t.insufficient}</p>}
              </div>
              <div className={styles.actions}>
                {isRetry || selected === item.sku ? (
                  <>
                    <span>
                      {t.confirmPrefix} {formatNumber.format(retryOrder?.price ?? item.price)}{" "}
                      FitCoins
                    </span>
                    <Button
                      type="button"
                      variant="primary"
                      disabled={working || (!isRetry && (item.owned || insufficient))}
                      onClick={() => redeem(item)}
                    >
                      {isRetry ? t.check : t.confirm}
                    </Button>
                    {!isRetry && (
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={working}
                        onClick={() => setSelected(undefined)}
                      >
                        {t.cancel}
                      </Button>
                    )}
                  </>
                ) : item.owned ? (
                  freeze ? (
                    <Button type="button" variant="secondary" disabled>
                      {t.owned}
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={working}
                      onClick={() => setFrame(isEquipped ? "" : item.frameKey)}
                    >
                      {isEquipped ? t.remove : t.equip}
                    </Button>
                  )
                ) : (
                  <Button
                    type="button"
                    variant="primary"
                    disabled={working || insufficient || waitingForAnother}
                    onClick={() => setSelected(item.sku)}
                  >
                    {t.redeem}
                  </Button>
                )}
              </div>
            </article>
          );
        })}
    </section>
  );
}
