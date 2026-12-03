import { Code, ConnectError } from "@connectrpc/connect";

export async function optionalResult<T>(read: () => Promise<T>) {
  try {
    return await read();
  } catch (cause) {
    if (ConnectError.from(cause).code === Code.NotFound) return null;
    throw cause;
  }
}
