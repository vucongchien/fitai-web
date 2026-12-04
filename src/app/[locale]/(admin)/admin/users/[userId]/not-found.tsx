import Link from "next/link";

export default function MemberNotFound() {
  return (
    <div className="space-y-3 py-10">
      <h1 className="font-display text-xl font-semibold">Không tìm thấy người dùng</h1>
      <Link
        href="/admin/users"
        className="text-sm font-semibold text-[var(--color-action)] hover:underline"
      >
        Về danh sách người dùng
      </Link>
    </div>
  );
}
