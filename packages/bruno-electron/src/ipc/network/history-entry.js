// Builds the history entry for one interactive send, or null when there is nothing worth recording.
const buildHistoryEntry = (item, collection, response) => {
  try {
    if (!response || typeof response !== 'object') {
      return null;
    }

    // A cancelled send never produced a result to remember, so it would only add a row with no outcome.
    if (response.isCancel || response.statusText === 'REQUEST_CANCELLED') {
      return null;
    }

    if (!item || typeof item !== 'object') {
      return null;
    }

    // The draft is the unsaved editor state, which is what was actually sent; see prepare-request.js.
    const request = item.draft?.request || item.request;
    if (!request || typeof request !== 'object') {
      return null;
    }

    // requestSent holds the url and method after variable substitution; the request only holds templates.
    const url = response.requestSent?.url || request.url;
    const method = response.requestSent?.method || request.method;
    if (!url && !method) {
      return null;
    }

    return {
      timestamp: Date.now(),
      collectionUid: collection?.uid ?? null,
      collectionPathname: collection?.pathname ?? null,
      method: method ?? null,
      url: url ?? null,
      // A failure with no status still gets an entry, with the status shown left empty.
      status: typeof response.status === 'number' ? response.status : null,
      statusText: response.statusText ?? null,
      duration: typeof response.duration === 'number' ? response.duration : null,
      headers: request.headers ?? [],
      body: request.body ?? null
    };
  } catch (err) {
    return null;
  }
};

module.exports = { buildHistoryEntry };
