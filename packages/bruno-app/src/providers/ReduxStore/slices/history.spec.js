import reducer, {
  historyLoaded,
  historyCleared,
  historyEntryDeleted,
  groupByDay,
  filterEntries,
  loadHistory,
  deleteHistoryEntry,
  clearHistory
} from 'providers/ReduxStore/slices/history';
import { callIpc } from 'utils/common/ipc';

jest.mock('utils/common/ipc', () => ({ callIpc: jest.fn() }));

const TODAY = new Date(2024, 4, 15, 12, 0, 0).getTime(); // 15 May 2024, local noon
const dayAt = (month, day, hour = 12) => new Date(2024, month - 1, day, hour, 0, 0).getTime();

const makeEntry = (overrides = {}) => ({
  id: 'entry-1',
  timestamp: TODAY,
  method: 'GET',
  url: 'http://localhost:3000/users',
  status: 200,
  duration: 42,
  ...overrides
});

describe('history slice reducers', () => {
  it('starts empty and unloaded', () => {
    const state = reducer(undefined, { type: '@@INIT' });
    expect(state).toEqual({ entries: [], loaded: false });
  });

  it('historyLoaded stores the entries and marks the list loaded', () => {
    const entries = [makeEntry()];
    const state = reducer(undefined, historyLoaded(entries));
    expect(state.entries).toEqual(entries);
    expect(state.loaded).toBe(true);
  });

  it('historyLoaded falls back to an empty list for a non-array payload', () => {
    const state = reducer(undefined, historyLoaded(undefined));
    expect(state.entries).toEqual([]);
    expect(state.loaded).toBe(true);
  });

  it('historyCleared empties the list', () => {
    let state = reducer(undefined, historyLoaded([makeEntry(), makeEntry({ id: 'entry-2' })]));
    state = reducer(state, historyCleared());
    expect(state.entries).toEqual([]);
    expect(state.loaded).toBe(true);
  });

  it('historyEntryDeleted removes only the matching entry', () => {
    const first = makeEntry({ id: 'entry-1' });
    const second = makeEntry({ id: 'entry-2' });
    let state = reducer(undefined, historyLoaded([first, second]));
    state = reducer(state, historyEntryDeleted('entry-1'));
    expect(state.entries).toEqual([second]);
  });
});

describe('groupByDay', () => {
  it('returns an empty list for no entries', () => {
    expect(groupByDay([], TODAY)).toEqual([]);
    expect(groupByDay(undefined, TODAY)).toEqual([]);
  });

  it('groups by day, newest day first, and labels today, yesterday and older days', () => {
    const todayA = makeEntry({ id: 'a', timestamp: dayAt(5, 15, 9) });
    const todayB = makeEntry({ id: 'b', timestamp: dayAt(5, 15, 10) });
    const yesterday = makeEntry({ id: 'c', timestamp: dayAt(5, 14, 18) });
    const older = makeEntry({ id: 'd', timestamp: dayAt(5, 10, 8) });

    const groups = groupByDay([todayA, todayB, yesterday, older], TODAY);

    expect(groups.map((group) => group.label)).toEqual([
      'Today',
      'Yesterday',
      new Date(dayAt(5, 10, 0)).toLocaleDateString()
    ]);
    expect(groups[0].entries).toEqual([todayA, todayB]);
    expect(groups[1].entries).toEqual([yesterday]);
    expect(groups[2].entries).toEqual([older]);
    expect(groups[0].key).toBe('2024-05-15');
    expect(groups[1].key).toBe('2024-05-14');
    expect(groups[2].key).toBe('2024-05-10');
  });

  it('orders groups by day even when the input is not sorted', () => {
    const older = makeEntry({ id: 'old', timestamp: dayAt(5, 10, 8) });
    const today = makeEntry({ id: 'new', timestamp: dayAt(5, 15, 8) });

    const groups = groupByDay([older, today], TODAY);

    expect(groups.map((group) => group.key)).toEqual(['2024-05-15', '2024-05-10']);
  });

  it('does not mutate its input', () => {
    const today = makeEntry({ id: 'a', timestamp: dayAt(5, 15, 9) });
    const older = makeEntry({ id: 'b', timestamp: dayAt(5, 10, 9) });
    const entries = [older, today];
    const snapshot = [...entries];

    groupByDay(entries, TODAY);

    expect(entries).toEqual(snapshot);
    expect(entries[0]).toBe(older);
    expect(entries[1]).toBe(today);
  });
});

describe('filterEntries', () => {
  const get = makeEntry({ id: 'g', method: 'GET', url: 'http://localhost:3000/users' });
  const post = makeEntry({ id: 'p', method: 'POST', url: 'http://localhost:3000/Orders' });
  const entries = [get, post];

  it('matches a url substring', () => {
    expect(filterEntries(entries, 'orders')).toEqual([post]);
  });

  it('matches the method', () => {
    expect(filterEntries(entries, 'GET')).toEqual([get]);
  });

  it('is case-insensitive on both url and method', () => {
    expect(filterEntries(entries, 'USERS')).toEqual([get]);
    expect(filterEntries(entries, 'post')).toEqual([post]);
  });

  it('returns everything for a blank query', () => {
    expect(filterEntries(entries, '')).toEqual(entries);
    expect(filterEntries(entries, '   ')).toEqual(entries);
    expect(filterEntries(entries, undefined)).toEqual(entries);
  });

  it('returns nothing when no entry matches', () => {
    expect(filterEntries(entries, 'graphql')).toEqual([]);
  });
});

describe('history thunks', () => {
  const dispatch = jest.fn();

  beforeEach(() => {
    dispatch.mockClear();
    callIpc.mockReset();
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    console.error.mockRestore();
  });

  it('loadHistory dispatches historyLoaded with the listed entries', async () => {
    const entries = [makeEntry()];
    callIpc.mockResolvedValue(entries);

    await loadHistory()(dispatch);

    expect(callIpc).toHaveBeenCalledWith('history:list');
    expect(dispatch).toHaveBeenCalledWith(historyLoaded(entries));
  });

  it('loadHistory logs a failure instead of throwing', async () => {
    const error = new Error('boom');
    callIpc.mockRejectedValue(error);

    await expect(loadHistory()(dispatch)).resolves.toBeUndefined();

    expect(dispatch).not.toHaveBeenCalled();
    expect(console.error).toHaveBeenCalled();
  });

  it('deleteHistoryEntry removes the entry when the main process deleted it', async () => {
    callIpc.mockResolvedValue({ deleted: true });

    await deleteHistoryEntry('entry-1')(dispatch);

    expect(callIpc).toHaveBeenCalledWith('history:delete', { id: 'entry-1' });
    expect(dispatch).toHaveBeenCalledWith(historyEntryDeleted('entry-1'));
  });

  it('deleteHistoryEntry leaves the list alone when nothing was deleted', async () => {
    callIpc.mockResolvedValue({ deleted: false });

    await deleteHistoryEntry('missing')(dispatch);

    expect(dispatch).not.toHaveBeenCalled();
  });

  it('clearHistory empties the slice after the main process clears', async () => {
    callIpc.mockResolvedValue({ cleared: 3 });

    await clearHistory()(dispatch);

    expect(callIpc).toHaveBeenCalledWith('history:clear');
    expect(dispatch).toHaveBeenCalledWith(historyCleared());
  });

  it('clearHistory logs a failure instead of throwing', async () => {
    callIpc.mockRejectedValue(new Error('boom'));

    await expect(clearHistory()(dispatch)).resolves.toBeUndefined();

    expect(dispatch).not.toHaveBeenCalled();
    expect(console.error).toHaveBeenCalled();
  });
});
