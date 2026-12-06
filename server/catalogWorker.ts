// Child process entry: evaluates parts off the watch server's event loop (the kernel is synchronous WASM).
// Protocol over IPC: { id, text } → { id, analysis } | { id, error }.
import { analyzePart } from "./partAnalysis";
import { errorMessage, isFatalKernelError } from "../src/kernel/errors";

process.on("disconnect", () => process.exit(0)); // parent server stopped

process.on("message", async (m: { id: number; text: string }) => {
  try {
    process.send?.({ id: m.id, analysis: await analyzePart(m.text) });
  } catch (e) {
    process.send?.({ id: m.id, error: errorMessage(e) });
    if (isFatalKernelError(e)) process.exit(1); // the parent restarts us with a fresh WASM runtime
  }
});
