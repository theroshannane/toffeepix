import { AsyncLocalStorage } from "node:async_hooks";

/**
 * Work started with a test developer key. While it is on, every job uses a
 * labelled sample model, costs nothing, and no paid text model is asked.
 */
const store = new AsyncLocalStorage<boolean>();

export const isTestMode = (): boolean => store.getStore() === true;
export const inTestMode = <T>(on: boolean, fn: () => T): T => (on ? store.run(true, fn) : fn());
