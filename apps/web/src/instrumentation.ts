/** Runs once per server boot — announce active providers (principle 2). */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { logProviders } = await import("@kakicare/adapters");
    logProviders("web");
  }
}
