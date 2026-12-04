import { Code, ConnectError } from "@connectrpc/connect";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";

import { fetchAdminMemberById } from "@/features/admin/api/admin-user-service";
import { AdminForbiddenView } from "@/features/admin/ui/admin-forbidden-view";
import { MemberDetailView } from "@/features/admin/ui/member-detail-view";

type MemberPageProps = { params: Promise<{ userId: string }> };

async function MemberDetail({ params }: MemberPageProps) {
  const { userId } = await params;
  const user = await fetchAdminMemberById(userId).catch((error) => {
    const code = ConnectError.from(error).code;
    if (code === Code.Unauthenticated) {
      const target = `/admin/users/${encodeURIComponent(userId)}`;
      redirect(`/admin/login?redirect=${encodeURIComponent(target)}`);
    }
    if (code === Code.PermissionDenied) return "forbidden" as const;
    throw error;
  });
  if (user === "forbidden") return <AdminForbiddenView />;
  if (!user) notFound();

  return <MemberDetailView key={user.userId} user={user} />;
}

export default function AdminMemberPage(props: MemberPageProps) {
  return (
    <Suspense
      fallback={
        <p role="status" className="py-8 text-sm text-[var(--color-text-muted)]">
          Đang tải thông tin người dùng…
        </p>
      }
    >
      <MemberDetail {...props} />
    </Suspense>
  );
}
