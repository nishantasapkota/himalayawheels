/**
 * Runs once when a Next.js server instance starts. Loading the env module here
 * means a misconfigured deployment crashes on boot rather than on first request.
 */
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    await import("@/config/env");
  }
}
