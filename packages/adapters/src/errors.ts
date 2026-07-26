/**
 * Thrown by real-provider stubs until credentials + verified API shapes exist.
 * Never let a stub silently pretend to work (principle 3).
 */
export class ProviderNotConfiguredError extends Error {
  constructor(provider: string, todo: string) {
    super(
      `Provider "${provider}" is not configured yet. ${todo} — flip the env switch back to mock, or supply credentials.`,
    );
    this.name = "ProviderNotConfiguredError";
  }
}
