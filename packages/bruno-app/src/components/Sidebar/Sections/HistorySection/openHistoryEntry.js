import toast from 'react-hot-toast';

import { findCollectionByUid, generateTransientRequestName } from 'utils/collections';
import { sanitizeName } from 'utils/common/regex';
import { formatIpcError } from 'utils/common/error';
import { openMultipleCollections, mountCollection, newHttpRequest } from 'providers/ReduxStore/slices/collections/actions';

// Opening a collection mounts it in the main process and lands it in state a moment later,
// so the wait is a bounded poll: 15s at 100ms, then give up rather than spin forever.
const WAIT_TIMEOUT_MS = 15000;
const WAIT_INTERVAL_MS = 100;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const findCollection = (state, collectionUid) =>
  findCollectionByUid(state.collections.collections, collectionUid);

const waitForMountedCollection = async (getState, collectionUid) => {
  const deadline = Date.now() + WAIT_TIMEOUT_MS;

  while (Date.now() < deadline) {
    const collection = findCollection(getState(), collectionUid);
    if (collection && collection.mountStatus === 'mounted') {
      return collection;
    }
    await sleep(WAIT_INTERVAL_MS);
  }

  return null;
};

// Opening a collection only lands it in the store, with mountStatus 'unmounted' (see
// collections/index.js createCollection); nothing mounts a freshly opened collection except
// boot hydration and a sidebar click. So wait for it to exist, then mount it explicitly the
// way migrateCollectionToYml's remountReopenedCollection does.
const waitForCollectionInStore = async (getState, collectionUid) => {
  const deadline = Date.now() + WAIT_TIMEOUT_MS;

  while (Date.now() < deadline) {
    const collection = findCollection(getState(), collectionUid);
    if (collection) {
      return collection;
    }
    await sleep(WAIT_INTERVAL_MS);
  }

  return null;
};

const COLLECTION_UNAVAILABLE = 'This request cannot be opened: the collection is not available';

const mountAndWait = async (dispatch, getState, collectionUid) => {
  const collection = await waitForCollectionInStore(getState, collectionUid);
  if (!collection) {
    toast.error(COLLECTION_UNAVAILABLE);
    return null;
  }

  if (collection.mountStatus !== 'mounted') {
    if (collection.mountStatus !== 'mounting') {
      try {
        await dispatch(
          mountCollection({
            collectionUid,
            collectionPathname: collection.pathname,
            brunoConfig: collection.brunoConfig
          })
        );
      } catch (error) {
        console.error('[history] failed to mount the collection', error);
      }
    }

    const mounted = await waitForMountedCollection(getState, collectionUid);
    if (!mounted) {
      toast.error(COLLECTION_UNAVAILABLE);
      return null;
    }
    return mounted;
  }

  return collection;
};

/**
 * Opens one history entry as a new unsaved (transient) request tab in the collection it was
 * sent from, opening or mounting that collection first when it is closed. It is a copy: the
 * user's collection files are never modified, and the entry stays in history.
 */
export const openHistoryEntry = (entry) => async (dispatch, getState) => {
  if (!entry?.collectionUid || !entry?.url) {
    toast.error(COLLECTION_UNAVAILABLE);
    return;
  }

  const collectionUid = entry.collectionUid;
  const collection = findCollection(getState(), collectionUid);

  if (!collection) {
    if (!entry.collectionPathname) {
      toast.error(COLLECTION_UNAVAILABLE);
      return;
    }

    try {
      const result = await dispatch(openMultipleCollections([entry.collectionPathname], { silent: true }));
      const failed = result?.failed?.length || result?.invalid?.length;
      if (failed && !result?.opened?.length) {
        toast.error(COLLECTION_UNAVAILABLE);
        return;
      }
    } catch (error) {
      console.error('[history] failed to open the collection', error);
      toast.error(COLLECTION_UNAVAILABLE);
      return;
    }
  }

  // Lands the collection in state if it was just opened, mounts it if it is not mounted, and
  // reads it fresh: opening it above replaced the object from the first lookup.
  const mountedCollection = await mountAndWait(dispatch, getState, collectionUid);
  if (!mountedCollection) {
    return;
  }

  const requestName = generateTransientRequestName(mountedCollection);
  const filename = sanitizeName(requestName);

  return dispatch(
    newHttpRequest({
      requestName,
      filename,
      // A GraphQL entry stores body.mode 'graphql'; opening it as an HTTP request would
      // show an empty body pane, since that pane has no graphql mode.
      requestType: entry.body?.mode === 'graphql' ? 'graphql-request' : 'http-request',
      requestUrl: entry.url,
      requestMethod: entry.method,
      collectionUid,
      itemUid: null,
      isTransient: true,
      headers: entry.headers || [],
      ...(entry.body ? { body: entry.body } : {})
    })
  ).catch((error) => {
    console.error('[history] failed to open the history entry', error);
    toast.error(formatIpcError(error) || 'An error occurred while opening the request');
  });
};

export default openHistoryEntry;
