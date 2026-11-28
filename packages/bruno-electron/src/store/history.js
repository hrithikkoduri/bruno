const crypto = require('crypto');
const Store = require('electron-store');

// Newest entries are kept; older ones fall off once the list is longer than this.
const HISTORY_MAX_ENTRIES = 200;

class HistoryStore {
  constructor() {
    this.store = new Store({
      name: 'history',
      clearInvalidConfig: true,
      defaults: {
        entries: []
      }
    });
  }

  // A corrupt or missing stored value reads as an empty list rather than throwing.
  #readEntries() {
    const entries = this.store.get('entries', []);
    if (!Array.isArray(entries)) {
      return [];
    }
    return entries.filter((entry) => entry && typeof entry === 'object');
  }

  // Entries are kept newest first by prepending, so the stored order is the list order.
  addEntry(entry) {
    const stored = {
      ...entry,
      id: entry?.id || crypto.randomUUID()
    };
    const entries = [stored, ...this.#readEntries()].slice(0, HISTORY_MAX_ENTRIES);
    this.store.set('entries', entries);
    return stored;
  }

  listEntries() {
    return this.#readEntries();
  }

  deleteEntry(id) {
    const entries = this.#readEntries();
    const remaining = entries.filter((entry) => entry.id !== id);
    const removed = remaining.length !== entries.length;
    if (removed) {
      this.store.set('entries', remaining);
    }
    return removed;
  }

  clearEntries() {
    const removed = this.#readEntries().length;
    if (removed) {
      this.store.set('entries', []);
    }
    return removed;
  }
}

// Create singleton instance
const historyStore = new HistoryStore();

module.exports = {
  historyStore,
  HistoryStore,
  HISTORY_MAX_ENTRIES
};
