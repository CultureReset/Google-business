/**
 * Runs a data fetch, returning a fallback if it throws.
 *
 * A failing section should degrade rather than blank the whole page, but it
 * must never fail silently: an ambiguous PostgREST embed once cost an
 * afternoon precisely because the error was swallowed.
 */
export async function safe<T>(label: string, promise: PromiseLike<T>, fallback: T): Promise<T> {
  try {
    return await promise;
  } catch (error) {
    console.error(`[data] ${label} failed:`, error instanceof Error ? error.message : error);
    return fallback;
  }
}
