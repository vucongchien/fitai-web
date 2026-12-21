const STORAGE_KEY = "fitai:push-offer-snoozed-until";
const SNOOZE_MS = 14 * 24 * 60 * 60 * 1000;

export function isPushOfferSnoozed(now = Date.now()): boolean {
  try {
    return now < Number(localStorage.getItem(STORAGE_KEY) ?? 0);
  } catch {
    // Without storage "Not now" cannot be remembered, so do not ask at all.
    return true;
  }
}

export function snoozePushOffer(now = Date.now()) {
  try {
    localStorage.setItem(STORAGE_KEY, String(now + SNOOZE_MS));
  } catch {
    // Reads fail too in this case, which already hides the offer.
  }
}
