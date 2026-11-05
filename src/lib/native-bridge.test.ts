import { afterEach, describe, expect, it, vi } from "vitest";
import { nascondiSplash } from "./native-bridge";

const g = globalThis as unknown as { window?: unknown };
const prima = g.window;

afterEach(() => {
  g.window = prima;
});

describe("lo splash dell'app", () => {
  it("nel browser non fa niente: Capacitor non c'è", async () => {
    g.window = {};
    await expect(nascondiSplash()).resolves.toBeUndefined();
  });

  it("nell'app lo chiude, una volta", async () => {
    const hide = vi.fn().mockResolvedValue(undefined);
    g.window = { Capacitor: { isNativePlatform: () => true, Plugins: { SplashScreen: { hide } } } };
    await nascondiSplash();
    expect(hide).toHaveBeenCalledTimes(1);
  });

  it("un plugin che manca o che fallisce non rompe la pagina", async () => {
    g.window = { Capacitor: { isNativePlatform: () => true, Plugins: {} } };
    await expect(nascondiSplash()).resolves.toBeUndefined();
    g.window = { Capacitor: { isNativePlatform: () => true, Plugins: { SplashScreen: { hide: () => Promise.reject(new Error("no")) } } } };
    await expect(nascondiSplash()).resolves.toBeUndefined();
  });
});
