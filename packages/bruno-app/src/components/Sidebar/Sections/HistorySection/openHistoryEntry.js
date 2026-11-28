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

/**
 * Opens one history entry as a new unsaved (transient) request tab in the collection it was
 * sent from, opening or mounting that collection first when it is closed. It is a copy: the
 * user's collection files are never modified, and the entry stays in history.
 */
export const openHistoryEntry = (entry) => async (dispatch, getState) => {
  if (!entry?.collectionUid || !entry?.url) {
    return;
  }

  const collectionUid = entry.collectionUid;
  let collection = findCollection(getState(), collectionUid);

  if (!collection) {
    if (!entry.collectionPathname) {
      toast.error('This request cannot be opened: the collection is not available');
      return;
    }

    try {
      const result = await dispatch(openMultipleCollections([entry.collectionPathname], { silent: true }));
      const failed = result?.failed?.length || result?.invalid?.length;
      if (failed && !result?.opened?.length) {
        toast.error('This request cannot be opened: the collection is not available');
        return;
      }
    } catch (error) {
      console.error('[history] failed to open the collection', error);
      toast.error('This request cannot be opened: the collection is not available');
      return;
    }

    collection = await waitForMountedCollection(getState, collectionUid);
    if (!collection) {
      toast.error('This request cannot be opened: the collection is not available');
      return;
    }
  } else if (collection.mountStatus !== 'mounted') {
    if (collection.mountStatus !== 'mounting') {
      try {
        await dispatch(
          mountCollection({
            collectionUid: collection.uid,
            collectionPathname: collection.pathname,
            brunoConfig: collection.brunoConfig
          })
        );
      } catch (error) {
        console.error('[history] failed to mount the collection', error);
      }
    }

    collection = await waitForMountedCollection(getState, collectionUid);
    if (!collection) {
      toast.error('This request cannot be opened: the collection is not available');
      return;
    }
  }

  // Read the collection fresh: opening it above replaced the object from the first lookup.
  const mountedCollection = findCollection(getState(), collectionUid);
  if (!mountedCollection || mountedCollection.mountStatus !== 'mounted') {
    toast.error('This request cannot be opened: the collection is not available');
    return;
  }

  const requestName = generateTransientRequestName(mountedCollection);
  const filename = sanitizeName(requestName);

  return dispatch(
    newHttpRequest({
      requestName,
      filename,
      requestType: 'http-request',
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
