import "@/app/globals.css";
import { Suspense, type ReactNode } from "react";

import { getAuthenticatedSession } from "@/shared/auth/session";
import { ForegroundPushListener } from "@/shared/push/foreground-push-listener";

async function WorkoutPushListener() {
  const { accessToken, userId } = await getAuthenticatedSession();
  return accessToken && userId ? <ForegroundPushListener /> : null;
}

export default function WorkoutLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <Suspense fallback={null}>
        <WorkoutPushListener />
      </Suspense>
      {children}
    </>
  );
}
