import Storage from 'expo-sqlite/kv-store';

const memoryFallback = new Map<string, string>();

export const kairoStorage = {
  async getItem(key: string): Promise<string | null> {
    try {
      return await Storage.getItemAsync(key);
    } catch {
      return memoryFallback.get(key) ?? null;
    }
  },

  async setItem(key: string, value: string): Promise<void> {
    memoryFallback.set(key, value);
    try {
      await Storage.setItemAsync(key, value);
    } catch {
      // Fallback already populated
    }
  },

  async removeItem(key: string): Promise<void> {
    memoryFallback.delete(key);
    try {
      await Storage.removeItemAsync(key);
    } catch {
      // Ignore
    }
  },
};
