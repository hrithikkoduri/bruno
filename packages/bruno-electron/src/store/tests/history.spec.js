const mockHistoryFile = {};

jest.mock('electron', () => ({
  app: { getPath: () => '/tmp/bruno-history-test-userdata' }
}));

jest.mock('electron-store', () => {
  const { get, has, set } = jest.requireActual('lodash');
  const clone = (value) => JSON.parse(JSON.stringify(value));
  return jest.fn().mockImplementation(() => ({
    get: (key, defaultValue) => (has(mockHistoryFile, key) ? clone(get(mockHistoryFile, key)) : defaultValue),
    set: (key, value) => set(mockHistoryFile, key, clone(value))
  }));
});

const { historyStore, HISTORY_MAX_ENTRIES } = require('../history');

const entry = (n) => ({
  id: `entry-${n}`,
  timestamp: 1753771200000 + n,
  collectionUid: '3173951063000000000',
  collectionPathname: '/Users/me/code/acme-api',
  method: 'POST',
  url: `http://localhost:3000/users/${n}`,
  status: 201,
  statusText: 'Created',
  duration: 132,
  headers: [],
  body: { mode: 'json', json: '{}' }
});

describe('history store', () => {
  beforeEach(() => {
    Object.keys(mockHistoryFile).forEach((key) => delete mockHistoryFile[key]);
  });

  it('lists entries newest first', () => {
    historyStore.addEntry(entry(0));
    historyStore.addEntry(entry(1));
    historyStore.addEntry(entry(2));

    expect(historyStore.listEntries().map((item) => item.id)).toEqual(['entry-2', 'entry-1', 'entry-0']);
  });

  it('generates an id when the caller does not pass one', () => {
    const stored = historyStore.addEntry({ ...entry(0), id: undefined });

    expect(typeof stored.id).toBe('string');
    expect(stored.id.length).toBeGreaterThan(0);
    expect(historyStore.listEntries()[0].id).toBe(stored.id);
  });

  it('trims to the newest 200 entries', () => {
    for (let n = 0; n < 205; n++) {
      historyStore.addEntry(entry(n));
    }

    const entries = historyStore.listEntries();
    expect(HISTORY_MAX_ENTRIES).toBe(200);
    expect(entries).toHaveLength(200);
    expect(entries[0].id).toBe('entry-204');
    expect(entries[199].id).toBe('entry-5');
  });

  it('deletes one entry by id and reports whether anything was removed', () => {
    historyStore.addEntry(entry(0));
    historyStore.addEntry(entry(1));

    expect(historyStore.deleteEntry('entry-0')).toBe(true);
    expect(historyStore.listEntries().map((item) => item.id)).toEqual(['entry-1']);
    expect(historyStore.deleteEntry('entry-0')).toBe(false);
    expect(historyStore.listEntries()).toHaveLength(1);
  });

  it('clears all entries and returns the count removed', () => {
    historyStore.addEntry(entry(0));
    historyStore.addEntry(entry(1));
    historyStore.addEntry(entry(2));

    expect(historyStore.clearEntries()).toBe(3);
    expect(historyStore.listEntries()).toEqual([]);
    expect(historyStore.clearEntries()).toBe(0);
  });

  it('reads a corrupt stored value as an empty list and recovers on write', () => {
    mockHistoryFile.entries = 'not-an-array';

    expect(historyStore.listEntries()).toEqual([]);
    expect(historyStore.deleteEntry('entry-0')).toBe(false);
    expect(historyStore.clearEntries()).toBe(0);

    historyStore.addEntry(entry(0));
    expect(historyStore.listEntries().map((item) => item.id)).toEqual(['entry-0']);
  });
});
