import { connection } from "next/server";

export async function GET() {
  await connection();
  const fingerprints = [
    ...new Set(
      (process.env.FITAI_ANDROID_APP_LINKS_SHA256 ?? "")
        .split(",")
        .map((value) => value.trim().toUpperCase())
        .filter((value) => /^(?:[A-F\d]{2}:){31}[A-F\d]{2}$/.test(value)),
    ),
  ];
  if (!fingerprints.length) return new Response(null, { status: 404 });
  return Response.json([
    {
      relation: ["delegate_permission/common.handle_all_urls"],
      target: {
        namespace: "android_app",
        package_name: "com.fitai.mobile",
        sha256_cert_fingerprints: fingerprints,
      },
    },
  ]);
}
