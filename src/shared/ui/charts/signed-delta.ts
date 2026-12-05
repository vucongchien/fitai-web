/** Signed change for chart tooltip rows, e.g. "+1.3 kg" or "-250 kcal". */
export function signedDelta(value: number, unit = "", locale = "en-US"): string {
  const rounded = Math.round(value * 10) / 10;
  return `${rounded > 0 ? "+" : ""}${rounded.toLocaleString(locale)}${unit}`;
}
