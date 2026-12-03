import { requireNativeModule } from "expo-modules-core";

import type { GrpcBridge } from "./grpc-transport";

export const nativeGrpc = requireNativeModule<GrpcBridge>("FitaiGrpc");
