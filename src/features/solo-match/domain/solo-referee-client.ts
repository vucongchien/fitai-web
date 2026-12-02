// Solo Match (1v1) real-time referee client over WebTransport (HTTP/3) with WebSocket fallback

import { create, fromBinary, toBinary } from "@bufbuild/protobuf";

import {
  UvarintFrameDecoder,
  encodeUvarintPrefixed,
} from "@/features/solo-match/domain/uvarint-framing";
import type { KeypointInput, WtServerConfig } from "@/features/solo-match/domain/uvarint-framing";
import {
  SkeletonLandmarkSchema,
  SoloChallengeType,
  SoloTrackingAbortSchema,
  SoloTrackingConfigSchema,
  SoloTrackingFrameSchema,
  SoloTrackingSubmitSchema,
  StreamSoloMatchTrackingRequestSchema,
  StreamSoloMatchTrackingResponseSchema,
} from "@/shared/api/gen/contracts/core/workout_execution/v1/message/workout_execution_messages_pb";
import type {
  StreamSoloMatchTrackingRequest,
  StreamSoloMatchTrackingResponse,
} from "@/shared/api/gen/contracts/core/workout_execution/v1/message/workout_execution_messages_pb";

export interface SoloRefereeClientOptions {
  cameraAngle?: string;
  challengeType?: SoloChallengeType;
  exerciseId: string;
  matchId: string;
  onClose?: () => void;
  onConnected?: (transport: "webtransport" | "websocket") => void;
  onError?: (err: Error) => void;
  onReconnecting?: (attempt: number) => void;
  onResponse: (response: StreamSoloMatchTrackingResponse) => void;
  planId?: string;
  // Override backoff schedule in tests; defaults to exponential backoff within 45s grace window.
  reconnectDelaysMs?: number[];
  timeCeilingSeconds?: number;
}

const DEFAULT_SOLO_RECONNECT_DELAYS_MS = [1000, 2000, 4000, 8000, 8000, 8000, 8000];

export class SoloRefereeClient {
  private transportKind: "webtransport" | "websocket" | "disconnected" = "disconnected";
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private transport: any = null;
  private ws: WebSocket | null = null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private wtWriter: any = null;
  private closed = false;
  private matchEnded = false;
  private options: SoloRefereeClientOptions | null = null;
  private reconnectAttempt = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;

  get kind(): "webtransport" | "websocket" | "disconnected" {
    return this.transportKind;
  }

  get isConnected(): boolean {
    return this.transportKind !== "disconnected" && !this.closed;
  }

  async connect(options: SoloRefereeClientOptions): Promise<void> {
    this.options = options;
    this.closed = false;
    this.matchEnded = false;
    this.reconnectAttempt = 0;
    this.clearReconnectTimer();

    try {
      await this.openTransportAndInit(options);
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));
      console.warn(
        "[SoloRefereeClient] Initial connection failed, scheduling reconnect:",
        error.message,
      );
      options.onError?.(error);
      if (!this.closed && !this.matchEnded) {
        this.handleUnexpectedDisconnect();
      }
      throw error;
    }
  }

  private async fetchConfig(): Promise<WtServerConfig> {
    try {
      const res = await fetch("/api/execution/wt-config", { cache: "no-store" });
      if (!res.ok) {
        throw new Error(`wt-config failed with status ${res.status}`);
      }
      const raw = (await res.json()) as Record<string, unknown>;
      return {
        certHashBase64:
          typeof raw.certHashBase64 === "string"
            ? raw.certHashBase64
            : typeof raw.cert_hash_b64 === "string"
              ? raw.cert_hash_b64
              : "",
        soloFallbackPath:
          typeof raw.soloFallbackPath === "string"
            ? raw.soloFallbackPath
            : typeof raw.solo_fallback_path === "string"
              ? raw.solo_fallback_path
              : "/api/v1/execution/solo-stream",
        soloUrl:
          typeof raw.soloUrl === "string"
            ? raw.soloUrl
            : typeof raw.solo_url === "string"
              ? raw.solo_url
              : "https://localhost:8443/api/v1/execution/solo-wt",
        token: typeof raw.token === "string" ? raw.token : undefined,
        wsBaseUrl:
          typeof raw.wsBaseUrl === "string"
            ? raw.wsBaseUrl
            : typeof raw.ws_base_url === "string"
              ? raw.ws_base_url
              : undefined,
      };
    } catch {
      const host = typeof window !== "undefined" ? window.location.hostname : "";
      const isLocal = host === "localhost" || host === "127.0.0.1";
      return {
        certHashBase64: "",
        soloFallbackPath: "/api/v1/execution/solo-stream",
        soloUrl: isLocal ? "https://localhost:8443/api/v1/execution/solo-wt" : "",
      };
    }
  }

  private async openTransportAndInit(options: SoloRefereeClientOptions): Promise<void> {
    if (this.closed || this.matchEnded) {
      return;
    }

    const config = await this.fetchConfig();
    if (this.closed || this.matchEnded) {
      return;
    }

    console.info("[SoloRefereeClient] Loaded wt-config:", {
      hasCertHash: Boolean(config.certHashBase64),
      hasToken: Boolean(config.token),
      soloFallbackPath: config.soloFallbackPath,
      soloUrl: config.soloUrl,
      wsBaseUrl: config.wsBaseUrl,
    });

    let connected = false;
    const isWebTransportAvailable = typeof window !== "undefined" && "WebTransport" in window;

    if (isWebTransportAvailable && config.soloUrl) {
      try {
        console.info(
          `[SoloRefereeClient] Connecting WebTransport (UDP/HTTP3) -> ${config.soloUrl}`,
        );
        await this.connectWebTransport(config, options);
        this.transportKind = "webtransport";
        connected = true;
      } catch (err) {
        console.warn(
          "[SoloRefereeClient] WebTransport (UDP/HTTP3) failed, falling back to WebSocket:",
          err instanceof Error ? err.message : err,
        );
      }
    } else if (!isWebTransportAvailable) {
      console.info(
        "[SoloRefereeClient] WebTransport not supported in this browser, falling back to WebSocket.",
      );
    }

    if (!connected) {
      await this.connectWebSocket(config, options);
      this.transportKind = "websocket";
    }

    await this.sendConfig();
    console.info(
      `[SoloRefereeClient] Connected via ${this.transportKind} for match=${options.matchId}`,
    );
    options.onConnected?.(this.transportKind === "webtransport" ? "webtransport" : "websocket");
  }

  private async connectWebTransport(
    config: WtServerConfig,
    options: SoloRefereeClientOptions,
  ): Promise<void> {
    const certHashStr = config.certHashBase64 || "";
    const targetUrl = config.soloUrl || "https://localhost:8443/api/v1/execution/solo-wt";
    const wtUrl = new URL(targetUrl);
    if (config.token) {
      wtUrl.searchParams.set("token", config.token);
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const WT = (window as any).WebTransport;
    const wtOptions = certHashStr
      ? {
          serverCertificateHashes: [
            {
              algorithm: "sha-256",
              value: Uint8Array.from(atob(certHashStr), (c) => c.charCodeAt(0)).buffer,
            },
          ],
        }
      : undefined;
    const transport = wtOptions ? new WT(wtUrl.toString(), wtOptions) : new WT(wtUrl.toString());
    // Attach no-op handlers so closing during handshake/teardown never triggers unhandled rejections
    Promise.resolve(transport.ready).catch(() => {});
    Promise.resolve(transport.closed).catch(() => {});

    let wtTimer: ReturnType<typeof setTimeout> | null = null;
    try {
      const timeout = new Promise<never>((_, reject) => {
        wtTimer = setTimeout(() => {
          try {
            transport.close();
          } catch {
            // ignore
          }
          reject(new Error("Solo WebTransport handshake timeout"));
        }, 3000);
      });
      await Promise.race([transport.ready, timeout]);
    } finally {
      if (wtTimer !== null) {
        clearTimeout(wtTimer);
        wtTimer = null;
      }
    }

    const bidiStream = await transport.createBidirectionalStream();
    this.transport = transport;
    this.wtWriter = bidiStream.writable.getWriter();

    const reader = bidiStream.readable.getReader();
    const decoder = new UvarintFrameDecoder();

    void (async () => {
      try {
        while (!this.closed) {
          const { done, value } = await reader.read();
          if (done) {
            console.warn("[SoloRefereeClient] WebTransport bidi stream closed by server (EOF)");
            break;
          }
          if (value) {
            decoder.append(value);
            let msgBytes = decoder.nextMessage();
            while (msgBytes) {
              try {
                const resp = fromBinary(StreamSoloMatchTrackingResponseSchema, msgBytes);
                this.handleIncomingResponse(resp, options);
              } catch (decodeErr) {
                const err = decodeErr instanceof Error ? decodeErr : new Error(String(decodeErr));
                console.warn(
                  "[SoloRefereeClient] Failed to decode WebTransport frame:",
                  err.message,
                );
                options.onError?.(err);
              }
              msgBytes = decoder.nextMessage();
            }
          }
        }
      } catch (err) {
        if (!this.closed) {
          const error = err instanceof Error ? err : new Error(String(err));
          console.warn("[SoloRefereeClient] WebTransport reader error:", error.message);
          options.onError?.(error);
        }
      } finally {
        if (!this.closed) {
          this.handleUnexpectedDisconnect();
        }
      }
    })();
  }

  private async connectWebSocket(
    config: WtServerConfig,
    options: SoloRefereeClientOptions,
  ): Promise<void> {
    const loc = typeof window !== "undefined" ? window.location : undefined;
    const wsProto = loc?.protocol === "https:" ? "wss:" : "ws:";
    const fallbackPath = config.soloFallbackPath || "/api/v1/execution/solo-stream";
    let wsUrl: URL;
    if (/^wss?:\/\//i.test(fallbackPath)) {
      wsUrl = new URL(fallbackPath);
    } else if (config.wsBaseUrl && /^wss?:\/\//i.test(config.wsBaseUrl)) {
      wsUrl = new URL(fallbackPath, config.wsBaseUrl);
    } else {
      let targetAuthority = loc?.host || "localhost:8000";
      const baseTarget = config.soloUrl || config.url;
      if (baseTarget) {
        try {
          const parsed = new URL(baseTarget);
          if (
            parsed.hostname &&
            parsed.hostname !== "localhost" &&
            parsed.hostname !== "127.0.0.1"
          ) {
            // Avoid reusing WebTransport HTTP/3 port (8443) for WebSocket fallback
            targetAuthority = parsed.port === "8443" ? parsed.hostname : parsed.host;
          } else if (loc?.hostname === "localhost" || loc?.hostname === "127.0.0.1") {
            targetAuthority = `${loc.hostname}:8000`;
          }
        } catch {
          // keep loc.host
        }
      }
      wsUrl = new URL(`${wsProto}//${targetAuthority}${fallbackPath}`);
    }
    if (config.token) {
      wsUrl.searchParams.set("token", config.token);
    }

    console.info(`[SoloRefereeClient] Connecting WebSocket -> ${wsUrl.origin}${wsUrl.pathname}`);
    await new Promise<void>((resolve, reject) => {
      const ws = new WebSocket(wsUrl.toString());
      ws.binaryType = "arraybuffer";
      let settled = false;

      const timer = setTimeout(() => {
        if (settled) {
          return;
        }
        settled = true;
        ws.onopen = null;
        ws.onerror = null;
        ws.onclose = null;
        try {
          ws.close();
        } catch {
          // ignore
        }
        reject(new Error(`Solo WebSocket connection timeout (${wsUrl.origin}${wsUrl.pathname})`));
      }, 4000);

      ws.onopen = () => {
        if (settled) {
          return;
        }
        settled = true;
        clearTimeout(timer);
        if (this.closed) {
          ws.close();
          resolve();
          return;
        }
        this.ws = ws;
        ws.onclose = (evt?: CloseEvent) => {
          if (!this.closed) {
            console.warn(
              `[SoloRefereeClient] WebSocket closed (code=${evt?.code ?? "?"}, reason="${evt?.reason || ""}", wasClean=${evt?.wasClean ?? false})`,
            );
            this.handleUnexpectedDisconnect();
          }
        };
        resolve();
      };

      ws.onerror = (evt) => {
        if (settled) {
          return;
        }
        settled = true;
        clearTimeout(timer);
        ws.onopen = null;
        ws.onclose = null;
        reject(new Error(`Solo WebSocket connection error: ${JSON.stringify(evt)}`));
      };

      ws.onmessage = (evt) => {
        try {
          const buf = new Uint8Array(evt.data as ArrayBuffer);
          const resp = fromBinary(StreamSoloMatchTrackingResponseSchema, buf);
          this.handleIncomingResponse(resp, options);
        } catch (err) {
          options.onError?.(err instanceof Error ? err : new Error(String(err)));
        }
      };

      ws.onclose = () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          reject(new Error(`Solo WebSocket closed before open (${wsUrl.origin}${wsUrl.pathname})`));
        }
      };
    });
  }

  private handleIncomingResponse(
    resp: StreamSoloMatchTrackingResponse,
    options: SoloRefereeClientOptions,
  ): void {
    this.reconnectAttempt = 0;
    if (resp.matchEnded) {
      this.matchEnded = true;
      this.clearReconnectTimer();
    }
    options.onResponse(resp);
  }

  private handleUnexpectedDisconnect(): void {
    this.cleanupActiveTransportOnly();
    const options = this.options;
    if (!options || this.closed || this.matchEnded || this.reconnectTimer !== null) {
      if (!options || this.closed || this.matchEnded) {
        options?.onClose?.();
      }
      return;
    }

    const delays = options.reconnectDelaysMs ?? DEFAULT_SOLO_RECONNECT_DELAYS_MS;
    const delay = delays[this.reconnectAttempt];
    if (delay === undefined) {
      options.onClose?.();
      return;
    }

    this.reconnectAttempt += 1;
    options.onReconnecting?.(this.reconnectAttempt);

    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      if (this.closed || this.matchEnded || !this.options) {
        return;
      }
      this.openTransportAndInit(this.options).catch((err) => {
        this.options?.onError?.(err instanceof Error ? err : new Error(String(err)));
        this.handleUnexpectedDisconnect();
      });
    }, delay);
  }

  private clearReconnectTimer(): void {
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private async sendConfig(): Promise<void> {
    if (!this.options || this.closed) {
      return;
    }
    const defaultChallengeType =
      this.options.exerciseId === "plank" ? SoloChallengeType.DURATION : SoloChallengeType.REPS;

    const req = create(StreamSoloMatchTrackingRequestSchema, {
      payload: {
        case: "config",
        value: create(SoloTrackingConfigSchema, {
          cameraAngle: this.options.cameraAngle || "side",
          challengeType: this.options.challengeType ?? defaultChallengeType,
          exerciseId: this.options.exerciseId,
          matchId: this.options.matchId,
          planId: this.options.planId || "",
          timeCeilingSeconds: this.options.timeCeilingSeconds ?? 300,
        }),
      },
    });
    await this.sendRequest(req);
  }

  async sendFrame(
    landmarks: KeypointInput[],
    timestampMs?: number,
    cameraAngle?: string,
  ): Promise<void> {
    if (this.closed || this.matchEnded) {
      return;
    }
    const now = timestampMs ?? Date.now();
    const seconds = BigInt(Math.floor(now / 1000));
    const nanos = (now % 1000) * 1_000_000;

    const req = create(StreamSoloMatchTrackingRequestSchema, {
      payload: {
        case: "frame",
        value: create(SoloTrackingFrameSchema, {
          cameraAngle: cameraAngle || this.options?.cameraAngle || "side",
          landmarks: landmarks.map((k, idx) =>
            create(SkeletonLandmarkSchema, {
              landmarkIndex: idx,
              presence: k.score,
              visibility: k.score,
              x: k.x,
              y: k.y,
              z: 0,
            }),
          ),
          timestamp: {
            nanos,
            seconds,
          },
        }),
      },
    });
    await this.sendRequest(req);
  }

  async submit(): Promise<void> {
    if (this.closed || this.matchEnded) {
      return;
    }
    const req = create(StreamSoloMatchTrackingRequestSchema, {
      payload: {
        case: "submit",
        value: create(SoloTrackingSubmitSchema, {}),
      },
    });
    await this.sendRequest(req);
  }

  async abort(reason = "USER_FORFEITED"): Promise<void> {
    if (this.closed || this.matchEnded) {
      return;
    }
    const req = create(StreamSoloMatchTrackingRequestSchema, {
      payload: {
        case: "abort",
        value: create(SoloTrackingAbortSchema, {
          reason,
        }),
      },
    });
    await this.sendRequest(req);
  }

  private async sendRequest(req: StreamSoloMatchTrackingRequest): Promise<void> {
    const bytes = toBinary(StreamSoloMatchTrackingRequestSchema, req);
    if (this.transportKind === "webtransport" && this.wtWriter) {
      const framed = encodeUvarintPrefixed(bytes);
      try {
        await this.wtWriter.write(framed);
      } catch (err) {
        if (!this.closed) {
          console.warn(
            "[SoloRefereeClient] WebTransport write failed:",
            err instanceof Error ? err.message : err,
          );
        }
      }
    } else if (
      this.transportKind === "websocket" &&
      this.ws &&
      this.ws.readyState === WebSocket.OPEN
    ) {
      this.ws.send(bytes);
    }
  }

  private cleanupActiveTransportOnly(): void {
    const writer = this.wtWriter;
    const transport = this.transport;
    const ws = this.ws;

    this.wtWriter = null;
    this.transport = null;
    this.ws = null;
    this.transportKind = "disconnected";

    try {
      Promise.resolve(writer?.abort?.()).catch(() => {});
    } catch {
      // ignore
    }
    try {
      transport?.close?.();
    } catch {
      // ignore
    }
    try {
      ws?.close?.();
    } catch {
      // ignore
    }
  }

  close(): void {
    if (this.closed) {
      return;
    }
    this.closed = true;
    this.clearReconnectTimer();
    this.cleanupActiveTransportOnly();
  }
}
