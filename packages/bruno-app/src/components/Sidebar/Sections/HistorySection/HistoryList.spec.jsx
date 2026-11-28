import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { ThemeProvider } from 'styled-components';
import themes from 'themes';

import historyReducer, { historyLoaded } from 'providers/ReduxStore/slices/history';
import HistoryList from './HistoryList';
import { callIpc } from 'utils/common/ipc';

jest.mock('utils/common/ipc', () => ({ callIpc: jest.fn() }));

// The row and its badge read the store and the theme; both are real here so the
// search, the day grouping and the delete wiring are exercised end to end.
const renderWithStore = (entries, loaded = true) => {
  const store = configureStore({
    reducer: { history: historyReducer },
    preloadedState: { history: { entries, loaded } }
  });

  return render(
    <Provider store={store}>
      <ThemeProvider theme={themes.light}>
        <HistoryList />
      </ThemeProvider>
    </Provider>
  );
};

const NOW = Date.now();

const makeEntry = (overrides = {}) => ({
  id: 'entry-1',
  timestamp: NOW,
  method: 'GET',
  url: 'http://localhost:3000/users',
  status: 200,
  duration: 42,
  ...overrides
});

describe('HistoryList', () => {
  beforeEach(() => {
    callIpc.mockReset();
    // The delete thunk resolves against the main process; nothing else in these tests calls IPC.
    callIpc.mockResolvedValue({ deleted: true });
  });

  it('shows the empty state when there is no history', () => {
    renderWithStore([]);
    expect(screen.getByTestId('history-empty')).toBeInTheDocument();
    expect(screen.queryByTestId('history-entry-row')).not.toBeInTheDocument();
  });

  it('renders a day heading and a row with status and duration', () => {
    renderWithStore([makeEntry()]);

    expect(screen.getByText('Today')).toBeInTheDocument();
    expect(screen.getByTestId('history-entry-row')).toBeInTheDocument();
    expect(screen.getByText('http://localhost:3000/users')).toBeInTheDocument();
    expect(screen.getByText('200')).toBeInTheDocument();
    expect(screen.getByText('42 ms')).toBeInTheDocument();
  });

  it('shows a recorded failure as Failed rather than a blank status', () => {
    renderWithStore([makeEntry({ status: null })]);
    expect(screen.getByText('Failed')).toBeInTheDocument();
  });

  it('filters the list by the search query after the debounce', async () => {
    renderWithStore([
      makeEntry({ id: 'a', method: 'GET', url: 'http://localhost:3000/users' }),
      makeEntry({ id: 'b', method: 'POST', url: 'http://localhost:3000/orders' })
    ]);

    expect(screen.getAllByTestId('history-entry-row')).toHaveLength(2);

    fireEvent.change(screen.getByTestId('history-search-input'), { target: { value: 'orders' } });

    await waitFor(() => expect(screen.getAllByTestId('history-entry-row')).toHaveLength(1));
    expect(screen.queryByText('http://localhost:3000/users')).not.toBeInTheDocument();
  });

  it('shows the no-matches state, distinct from the empty state, when a query matches nothing', async () => {
    renderWithStore([makeEntry()]);

    fireEvent.change(screen.getByTestId('history-search-input'), { target: { value: 'graphql' } });

    expect(await screen.findByTestId('history-empty-results')).toBeInTheDocument();
    expect(screen.queryByTestId('history-empty')).not.toBeInTheDocument();
  });

  it('removes a row after its delete action', async () => {
    renderWithStore([makeEntry()]);

    expect(screen.getByTestId('history-entry-row')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('history-entry-delete'));

    expect(callIpc).toHaveBeenCalledWith('history:delete', { id: 'entry-1' });
    await screen.findByTestId('history-empty');
    expect(screen.queryByTestId('history-entry-row')).not.toBeInTheDocument();
  });
});
