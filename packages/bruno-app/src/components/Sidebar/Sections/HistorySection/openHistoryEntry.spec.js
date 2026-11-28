import toast from 'react-hot-toast';

import { openHistoryEntry } from './openHistoryEntry';
import { openMultipleCollections, mountCollection, newHttpRequest } from 'providers/ReduxStore/slices/collections/actions';

jest.mock('react-hot-toast', () => ({ error: jest.fn() }));
jest.mock('providers/ReduxStore/slices/collections/actions', () => ({
  openMultipleCollections: jest.fn(),
  mountCollection: jest.fn(),
  newHttpRequest: jest.fn()
}));

const COLLECTION_UID = 'collection-1';
const COLLECTION_PATHNAME = '/workspace/acme-api';

const makeCollection = (overrides = {}) => ({
  uid: COLLECTION_UID,
  pathname: COLLECTION_PATHNAME,
  brunoConfig: { name: 'acme-api' },
  mountStatus: 'mounted',
  items: [],
  ...overrides
});

const makeEntry = (overrides = {}) => ({
  id: 'entry-1',
  timestamp: 1715774400000,
  collectionUid: COLLECTION_UID,
  collectionPathname: COLLECTION_PATHNAME,
  method: 'POST',
  url: 'http://localhost:3000/users/7',
  status: 201,
  duration: 132,
  headers: [{ name: 'content-type', value: 'application/json', enabled: true }],
  ...overrides
});

// A tiny fake store: getState reads the array the test owns, so a mocked mount can land in it.
const makeStore = (collections) => {
  const state = { collections: { collections } };
  const dispatch = jest.fn((action) => (typeof action === 'function' ? action(dispatch, () => state) : action));
  return { state, dispatch, getState: () => state };
};

describe('openHistoryEntry', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    openMultipleCollections.mockImplementation(() => () => Promise.resolve({ opened: [COLLECTION_PATHNAME], failed: [], invalid: [] }));
    mountCollection.mockResolvedValue(undefined);
    newHttpRequest.mockReturnValue(Promise.resolve());
  });

  it('opens a transient request in an already mounted collection', async () => {
    const { dispatch, getState, state } = makeStore([makeCollection()]);

    await openHistoryEntry(makeEntry())(dispatch, getState);

    expect(openMultipleCollections).not.toHaveBeenCalled();
    expect(mountCollection).not.toHaveBeenCalled();
    expect(newHttpRequest).toHaveBeenCalledWith({
      requestName: expect.any(String),
      filename: expect.any(String),
      requestType: 'http-request',
      requestUrl: 'http://localhost:3000/users/7',
      requestMethod: 'POST',
      collectionUid: COLLECTION_UID,
      itemUid: null,
      isTransient: true,
      headers: [{ name: 'content-type', value: 'application/json', enabled: true }]
    });
    // No autoSend, and no body key for an entry without one.
    expect(newHttpRequest.mock.calls[0][0]).not.toHaveProperty('autoSend');
    expect(newHttpRequest.mock.calls[0][0]).not.toHaveProperty('body');
    expect(state.collections.collections).toHaveLength(1);
  });

  it('passes the stored body through when the entry has one', async () => {
    const { dispatch, getState } = makeStore([makeCollection()]);
    const body = { mode: 'json', json: '{"ok":true}' };

    await openHistoryEntry(makeEntry({ body }))(dispatch, getState);

    expect(newHttpRequest.mock.calls[0][0].body).toEqual(body);
    expect(newHttpRequest.mock.calls[0][0].requestType).toBe('http-request');
  });

  it('opens a GraphQL entry as a graphql-request so its body pane renders', async () => {
    const { dispatch, getState } = makeStore([makeCollection()]);
    const body = { mode: 'graphql', query: '{ users { id } }', variables: '' };

    await openHistoryEntry(makeEntry({ body }))(dispatch, getState);

    expect(newHttpRequest.mock.calls[0][0].requestType).toBe('graphql-request');
    expect(newHttpRequest.mock.calls[0][0].body).toEqual(body);
  });

  it('toasts and opens nothing for an entry with no collection or url', async () => {
    const { dispatch, getState } = makeStore([makeCollection()]);

    await openHistoryEntry({ id: 'broken' })(dispatch, getState);

    expect(newHttpRequest).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalled();
  });

  it('mounts a collection that is present but not mounted, then opens the request', async () => {
    const { dispatch, getState, state } = makeStore([makeCollection({ mountStatus: 'unmounted' })]);
    mountCollection.mockImplementation(() => async () => {
      state.collections.collections[0] = makeCollection({ mountStatus: 'mounted' });
    });

    await openHistoryEntry(makeEntry())(dispatch, getState);

    expect(mountCollection).toHaveBeenCalledWith({
      collectionUid: COLLECTION_UID,
      collectionPathname: COLLECTION_PATHNAME,
      brunoConfig: { name: 'acme-api' }
    });
    expect(newHttpRequest).toHaveBeenCalledTimes(1);
  });

  it('opens a collection that is not in state yet, mounts it, then opens the request', async () => {
    const { dispatch, getState, state } = makeStore([]);
    // Opening lands the collection in the store unmounted, exactly as createCollection does.
    openMultipleCollections.mockImplementation(() => async () => {
      state.collections.collections = [makeCollection({ mountStatus: 'unmounted' })];
      return { opened: [COLLECTION_PATHNAME], failed: [], invalid: [] };
    });
    mountCollection.mockImplementation(() => async () => {
      state.collections.collections[0] = makeCollection({ mountStatus: 'mounted' });
    });

    await openHistoryEntry(makeEntry())(dispatch, getState);

    expect(openMultipleCollections).toHaveBeenCalledWith([COLLECTION_PATHNAME], { silent: true });
    expect(mountCollection).toHaveBeenCalledWith({
      collectionUid: COLLECTION_UID,
      collectionPathname: COLLECTION_PATHNAME,
      brunoConfig: { name: 'acme-api' }
    });
    // The tab is created only after the mount lands, and it uses the reopened collection.
    expect(newHttpRequest).toHaveBeenCalledTimes(1);
    expect(mountCollection.mock.invocationCallOrder[0]).toBeLessThan(newHttpRequest.mock.invocationCallOrder[0]);
    expect(toast.error).not.toHaveBeenCalled();
  });

  it('does not open a tab when the reopened collection never mounts', async () => {
    jest.useFakeTimers();
    try {
      const { dispatch, getState, state } = makeStore([]);
      openMultipleCollections.mockImplementation(() => async () => {
        state.collections.collections = [makeCollection({ mountStatus: 'unmounted' })];
        return { opened: [COLLECTION_PATHNAME], failed: [], invalid: [] };
      });
      mountCollection.mockImplementation(() => async () => {
        // Mount reports success but the collection never reports mounted.
      });

      const pending = openHistoryEntry(makeEntry())(dispatch, getState);
      // Run the bounded wait past its 15s deadline without waiting 15 real seconds.
      await jest.advanceTimersByTimeAsync(16000);
      await pending;

      expect(newHttpRequest).not.toHaveBeenCalled();
      expect(toast.error).toHaveBeenCalled();
    } finally {
      jest.useRealTimers();
    }
  });

  it('reports the collection as unavailable and opens no tab when the folder is gone', async () => {
    const { dispatch, getState } = makeStore([]);
    openMultipleCollections.mockImplementation(() => () =>
      Promise.resolve({ opened: [], failed: [COLLECTION_PATHNAME], invalid: [] })
    );

    await openHistoryEntry(makeEntry())(dispatch, getState);

    expect(newHttpRequest).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalled();
  });

  it('reports the collection as unavailable when the open rejects', async () => {
    const { dispatch, getState } = makeStore([]);
    openMultipleCollections.mockImplementation(() => () => Promise.reject(new Error('boom')));
    jest.spyOn(console, 'error').mockImplementation(() => {});

    await openHistoryEntry(makeEntry())(dispatch, getState);

    expect(newHttpRequest).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalled();
    console.error.mockRestore();
  });

  it('toasts the rejection from newHttpRequest instead of throwing', async () => {
    const { dispatch, getState } = makeStore([makeCollection()]);
    newHttpRequest.mockReturnValue(Promise.reject(new Error('Collection not found')));
    jest.spyOn(console, 'error').mockImplementation(() => {});

    await expect(openHistoryEntry(makeEntry())(dispatch, getState)).resolves.toBeUndefined();

    expect(toast.error).toHaveBeenCalled();
    console.error.mockRestore();
  });
});
