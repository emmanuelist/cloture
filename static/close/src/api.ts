import { invoke } from '@forge/bridge';

/**
 * Typed wrapper over the Forge bridge. We never request invoke metadata, so the
 * response is the resolver's return value itself.
 */
export async function call<T>(functionKey: string, payload?: Record<string, unknown>): Promise<T> {
  return (await invoke<T>(functionKey, payload)) as T;
}
