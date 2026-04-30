import { afterEach, describe, expect, it, vi } from "vitest";

const PREFERENCES_STORAGE_KEY = "onekey-files:web-ui:preferences";

interface StorageMock {
  clear: ReturnType<typeof vi.fn>;
  getItem: ReturnType<typeof vi.fn>;
  removeItem: ReturnType<typeof vi.fn>;
  setItem: ReturnType<typeof vi.fn>;
  snapshot: () => Record<string, string>;
}

function createLocalStorageMock(initial: Record<string, string> = {}): StorageMock {
  const store = new Map(Object.entries(initial));

  return {
    getItem: vi.fn((key: string) => store.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => {
      store.set(key, value);
    }),
    removeItem: vi.fn((key: string) => {
      store.delete(key);
    }),
    clear: vi.fn(() => {
      store.clear();
    }),
    snapshot: () => Object.fromEntries(store.entries()),
  };
}

async function loadPreferencesModule(initial: Record<string, string> = {}) {
  vi.resetModules();
  const localStorage = createLocalStorageMock(initial);
  vi.stubGlobal("window", {
    localStorage,
  });

  const module = await import("./preferences");
  return {
    localStorage,
    store: module.usePreferencesStore(),
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe("preferences store", () => {
  it("defaults tree view visibility to visible", async () => {
    const { store } = await loadPreferencesModule();

    expect(store.treeViewPanelVisible.value).toBe(true);
  });

  it("persists tree view visibility and restores it on reload", async () => {
    const firstLoad = await loadPreferencesModule();

    firstLoad.store.setTreeViewPanelVisible(false);

    expect(firstLoad.store.treeViewPanelVisible.value).toBe(false);
    expect(firstLoad.localStorage.setItem).toHaveBeenCalledWith(
      PREFERENCES_STORAGE_KEY,
      expect.stringContaining('"treeViewPanelVisible":false'),
    );

    const secondLoad = await loadPreferencesModule(firstLoad.localStorage.snapshot());

    expect(secondLoad.store.treeViewPanelVisible.value).toBe(false);
  });
});
