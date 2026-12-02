type MobileOAuthState = { kind: "web" } | { kind: "invalid" } | { kind: "mobile"; url: string };

export function parseMobileOAuthReturn(
  provider: string,
  params: URLSearchParams,
): MobileOAuthState {
  const state = params.get("state");
  if (!state?.startsWith("m1.")) return { kind: "web" };
  if (state.length > 4096) return { kind: "invalid" };
  const parts = state.split(".");
  if (parts.length !== 3 || !/^[0-9a-f]{64}$/.test(parts[2])) return { kind: "invalid" };
  try {
    const encoded = parts[1].replaceAll("-", "+").replaceAll("_", "/");
    const claims: unknown = JSON.parse(
      new TextDecoder().decode(
        Uint8Array.from(atob(encoded.padEnd(Math.ceil(encoded.length / 4) * 4, "=")), (char) =>
          char.charCodeAt(0),
        ),
      ),
    );
    if (
      !claims ||
      typeof claims !== "object" ||
      !("provider" in claims) ||
      claims.provider !== provider ||
      !("returnUri" in claims) ||
      typeof claims.returnUri !== "string" ||
      !/^fitai(?:-(?:development|preview|e2e))?:\/\/oauth-return$/.test(claims.returnUri)
    )
      return { kind: "invalid" };
    const target = new URL(claims.returnUri);
    target.searchParams.set("state", state);
    const code = params.get("code");
    if (code && code.length <= 4096 && !params.has("error")) target.searchParams.set("code", code);
    else target.searchParams.set("error", "access_denied");
    return { kind: "mobile", url: target.href };
  } catch {
    return { kind: "invalid" };
  }
}
