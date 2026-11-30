import { ImageResponse } from "next/og";

import { getSoloInvite } from "@/features/solo-match/server/get-solo-invite";
import { InviteStatus } from "@/shared/api/gen/contracts/core/solo_match/v1/message/invite_message_pb";
import { safeInternalRedirect } from "@/shared/auth/solo-invite-redirect";

export const alt = "FITAI Solo Challenge invitation";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function InviteImage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const valid = safeInternalRedirect(`/challenge/invite/${code}`);
  const invite = valid ? await getSoloInvite(code).catch(() => null) : null;
  const name = invite?.status === InviteStatus.OPEN ? invite.inviterDisplayName : "";

  return new ImageResponse(
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        width: "100%",
        height: "100%",
        background: "#ffffff",
        color: "#101214",
        padding: 80,
        justifyContent: "center",
      }}
    >
      <div style={{ display: "flex", fontSize: 27, fontWeight: 700, color: "#4B57F2" }}>FITAI</div>
      <div style={{ display: "flex", alignItems: "center", gap: 36, marginTop: 42 }}>
        <div
          style={{
            display: "flex",
            background: "#EEF0FF",
            color: "#4B57F2",
            padding: "24px 32px",
            borderRadius: 20,
            fontSize: 48,
            fontWeight: 700,
          }}
        >
          {name ? name.slice(0, 2).toUpperCase() : "VS"}
        </div>
        <div style={{ display: "flex", fontSize: 72, fontWeight: 700 }}>Solo Challenge</div>
      </div>
      <div style={{ display: "flex", fontSize: 34, color: "#50565C", marginTop: 30 }}>
        {name
          ? `${name.slice(0, 55)} invited you to a live workout.`
          : "A live one-on-one workout."}
      </div>
    </div>,
    size,
  );
}
