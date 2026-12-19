import { createClient } from "@connectrpc/connect";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const cookieValues = new Map<string, string>();
const headerValues = new Map<string, string>();
let shouldThrowHeaders = false;

vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => {
    if (shouldThrowHeaders) {
      throw new Error("outside request scope");
    }
    return {
      get: (name: string) => {
        const value = cookieValues.get(name);
        return value === undefined ? undefined : { name, value };
      },
      set: vi.fn(),
      delete: vi.fn(),
    };
  }),
  headers: vi.fn(async () => {
    if (shouldThrowHeaders) {
      throw new Error("outside request scope");
    }
    return {
      get: (name: string) => headerValues.get(name.toLowerCase()) ?? null,
    };
  }),
}));

vi.mock("@/shared/api/bff/allowed-services", () => ({
  isAllowedRpcPath: () => true,
}));

vi.mock("@/shared/observability/tracer", () => ({
  recordServerError: vi.fn(),
}));

import { POST } from "@/app/rpc/[...path]/route";
import { ExerciseService } from "@/shared/api/gen/contracts/supporting/exercise/v1/service/exercise_service_pb";
import { createServerTransport } from "@/shared/api/server/transport";

describe("RPC locale forwarding", () => {
  const originalRpcUrl = process.env.FITAI_RPC_URL;
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    cookieValues.clear();
    headerValues.clear();
    shouldThrowHeaders = false;
    process.env.FITAI_RPC_URL = "http://gateway.local:8000";
    fetchMock.mockReset();
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({}), {
        headers: { "content-type": "application/json" },
        status: 200,
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    process.env.FITAI_RPC_URL = originalRpcUrl;
    vi.unstubAllGlobals();
  });

  it("forwards x-locale from NEXT_LOCALE cookie in /rpc BFF", async () => {
    cookieValues.set("NEXT_LOCALE", "vi");

    const req = new Request("http://localhost:3000/rpc/exercise.v1.ExerciseService/ListExercises", {
      body: "{}",
      headers: {
        "accept-language": "en-US,en;q=0.9",
        "content-type": "application/json",
      },
      method: "POST",
    });

    const res = await POST(req, {
      params: Promise.resolve({ path: ["exercise.v1.ExerciseService", "ListExercises"] }),
    });

    expect(res.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [, init] = fetchMock.mock.calls[0];
    const forwarded = new Headers(init?.headers);
    expect(forwarded.get("x-locale")).toBe("vi");
    expect(forwarded.get("accept-language")).toBe("en-US,en;q=0.9");
  });

  it("prefers explicit x-locale header over NEXT_LOCALE cookie in /rpc BFF", async () => {
    cookieValues.set("NEXT_LOCALE", "en");

    const req = new Request("http://localhost:3000/rpc/exercise.v1.ExerciseService/ListExercises", {
      body: "{}",
      headers: {
        "content-type": "application/json",
        "x-locale": "vi",
      },
      method: "POST",
    });

    await POST(req, {
      params: Promise.resolve({ path: ["exercise.v1.ExerciseService", "ListExercises"] }),
    });

    const [, init] = fetchMock.mock.calls[0];
    const forwarded = new Headers(init?.headers);
    expect(forwarded.get("x-locale")).toBe("vi");
  });

  it("falls back to accept-language in /rpc BFF when NEXT_LOCALE cookie is absent", async () => {
    const req = new Request("http://localhost:3000/rpc/exercise.v1.ExerciseService/ListExercises", {
      body: "{}",
      headers: {
        "accept-language": "vi-VN,vi;q=0.9,en;q=0.8",
        "content-type": "application/json",
      },
      method: "POST",
    });

    await POST(req, {
      params: Promise.resolve({ path: ["exercise.v1.ExerciseService", "ListExercises"] }),
    });

    const [, init] = fetchMock.mock.calls[0];
    const forwarded = new Headers(init?.headers);
    expect(forwarded.get("x-locale")).toBe("vi");
  });

  it("attaches x-locale from NEXT_LOCALE cookie in createServerTransport", async () => {
    cookieValues.set("NEXT_LOCALE", "vi");

    const client = createClient(ExerciseService, createServerTransport("token-123"));
    try {
      await client.searchExercises({});
    } catch {
      // Response decoding is not under test; only outgoing request headers matter.
    }

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [, init] = fetchMock.mock.calls[0];
    const sentHeaders = new Headers(init?.headers);
    expect(sentHeaders.get("x-locale")).toBe("vi");
    expect(sentHeaders.get("authorization")).toBe("Bearer token-123");
  });

  it("falls back to default locale in createServerTransport outside request scope", async () => {
    shouldThrowHeaders = true;

    const client = createClient(ExerciseService, createServerTransport());
    try {
      await client.searchExercises({});
    } catch {
      // Response decoding is not under test.
    }

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [, init] = fetchMock.mock.calls[0];
    const sentHeaders = new Headers(init?.headers);
    expect(sentHeaders.get("x-locale")).toBe("en");
  });
});
