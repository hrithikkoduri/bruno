const { buildHistoryEntry } = require('./history-entry');

const item = (request = {}) => ({
  uid: 'item-1',
  request: {
    url: '{{baseUrl}}/users/{{id}}',
    method: 'POST',
    headers: [{ name: 'Content-Type', value: 'application/json', enabled: true }],
    body: { mode: 'json', json: '{"a":1}' },
    ...request
  }
});

const collection = { uid: '3173951063000000000', pathname: '/Users/me/code/acme-api' };

describe('buildHistoryEntry', () => {
  it('records the resolved url and method with status, statusText and duration', () => {
    const entry = buildHistoryEntry(item(), collection, {
      status: 201,
      statusText: 'Created',
      duration: 132,
      requestSent: { url: 'http://localhost:3000/users/7', method: 'POST' }
    });

    expect(entry).toEqual({
      timestamp: expect.any(Number),
      collectionUid: '3173951063000000000',
      collectionPathname: '/Users/me/code/acme-api',
      method: 'POST',
      url: 'http://localhost:3000/users/7',
      status: 201,
      statusText: 'Created',
      duration: 132,
      headers: [{ name: 'Content-Type', value: 'application/json', enabled: true }],
      body: { mode: 'json', json: '{"a":1}' }
    });
  });

  it('records an HTTP error response that has a status but no duration', () => {
    const entry = buildHistoryEntry(item(), collection, {
      status: 404,
      statusText: 'Not Found',
      requestSent: { url: 'http://localhost:3000/users/7', method: 'GET' }
    });

    expect(entry.status).toBe(404);
    expect(entry.statusText).toBe('Not Found');
    expect(entry.duration).toBeNull();
    expect(entry.url).toBe('http://localhost:3000/users/7');
  });

  it('records a network error with no status as a null status', () => {
    const entry = buildHistoryEntry(item(), collection, {
      statusText: 'ERR_CONNECTION_REFUSED',
      error: 'connect ECONNREFUSED',
      requestSent: { url: 'http://localhost:3000/users/7', method: 'POST' }
    });

    expect(entry).not.toBeNull();
    expect(entry.status).toBeNull();
    expect(entry.url).toBe('http://localhost:3000/users/7');
  });

  it('records the resolved url for a no-response failure that carries requestSent', () => {
    // The shape ipc/network/index.js returns when there is no response at all: no status,
    // no duration, but requestSent is what actually went over the wire.
    const entry = buildHistoryEntry(item(), collection, {
      statusText: 'ERR_CONNECTION_REFUSED',
      error: 'connect ECONNREFUSED',
      timeline: [{ type: 'request', timestamp: 1 }],
      requestSent: { url: 'http://localhost:3000/users/7?page=2', method: 'POST' }
    });

    expect(entry.status).toBeNull();
    expect(entry.duration).toBeNull();
    expect(entry.url).toBe('http://localhost:3000/users/7?page=2');
    expect(entry.url).not.toBe('{{baseUrl}}/users/{{id}}');
    expect(entry.method).toBe('POST');
  });

  it('falls back to the request template only when requestSent is missing', () => {
    const entry = buildHistoryEntry(item(), collection, {
      statusText: 'ERR_CONNECTION_REFUSED',
      error: 'connect ECONNREFUSED'
    });

    expect(entry.url).toBe('{{baseUrl}}/users/{{id}}');
  });

  it('does not record a cancelled request', () => {
    expect(buildHistoryEntry(item(), collection, { statusText: 'REQUEST_CANCELLED', isCancel: true, error: 'REQUEST_CANCELLED' })).toBeNull();
    expect(buildHistoryEntry(item(), collection, { statusText: 'REQUEST_CANCELLED' })).toBeNull();
  });

  it('records the draft\'s url, headers and body when a draft exists', () => {
    const withDraft = item();
    withDraft.draft = {
      request: {
        url: 'http://draft.local/edited',
        method: 'PUT',
        headers: [{ name: 'X-Draft', value: 'yes', enabled: true }],
        body: { mode: 'text', text: 'draft body' }
      }
    };

    const entry = buildHistoryEntry(withDraft, collection, { status: 200, statusText: 'OK', duration: 5 });

    expect(entry.url).toBe('http://draft.local/edited');
    expect(entry.method).toBe('PUT');
    expect(entry.headers).toEqual([{ name: 'X-Draft', value: 'yes', enabled: true }]);
    expect(entry.body).toEqual({ mode: 'text', text: 'draft body' });
  });

  it('returns null instead of throwing on malformed input', () => {
    expect(buildHistoryEntry(undefined, collection, { status: 200 })).toBeNull();
    expect(buildHistoryEntry('curl https://example.com', collection, { status: 200 })).toBeNull();
    expect(buildHistoryEntry(item(), collection, undefined)).toBeNull();
    expect(buildHistoryEntry({ request: null }, collection, { status: 200 })).toBeNull();
  });
});
