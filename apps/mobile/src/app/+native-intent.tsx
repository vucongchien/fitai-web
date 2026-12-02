import { pendingInviteCode } from "../arena/model";

export function redirectSystemPath({ path }: { path: string; initial: boolean }) {
  const code = pendingInviteCode(path, process.env.EXPO_PUBLIC_ASSET_URL);
  return code ? `/invite/${code}` : path;
}
