import { createSlice } from '@reduxjs/toolkit';
import { callIpc } from 'utils/common/ipc';

const initialState = {
  entries: [],
  loaded: false
};

export const historySlice = createSlice({
  name: 'history',
  initialState,
  reducers: {
    historyLoaded: (state, action) => {
      state.entries = Array.isArray(action.payload) ? action.payload : [];
      state.loaded = true;
    },
    historyCleared: (state) => {
      state.entries = [];
      state.loaded = true;
    },
    historyEntryDeleted: (state, action) => {
      const id = action.payload;
      state.entries = state.entries.filter((entry) => entry?.id !== id);
    }
  }
});

export const { historyLoaded, historyCleared, historyEntryDeleted } = historySlice.actions;

// Midnight of the day the value falls on, in the user's own timezone, or null when unparseable.
const startOfDay = (value) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  date.setHours(0, 0, 0, 0);
  return date.getTime();
};

const previousDayStart = (dayStart) => {
  const date = new Date(dayStart);
  date.setDate(date.getDate() - 1);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
};

const dayKey = (dayStart) => {
  const date = new Date(dayStart);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
};

export const groupByDay = (entries, now = Date.now()) => {
  const list = Array.isArray(entries) ? entries : [];
  const todayStart = startOfDay(now);
  const yesterdayStart = previousDayStart(todayStart);

  const rows = new Map();
  list.forEach((entry) => {
    // An entry with no usable timestamp is shown under today rather than dropped.
    const entryStart = startOfDay(entry?.timestamp) ?? todayStart;
    const key = dayKey(entryStart);
    if (!rows.has(key)) {
      rows.set(key, { key, start: entryStart, entries: [] });
    }
    rows.get(key).entries.push(entry);
  });

  return [...rows.values()]
    .sort((a, b) => b.start - a.start)
    .map(({ key, start, entries: groupEntries }) => {
      let label;
      if (start === todayStart) {
        label = 'Today';
      } else if (start === yesterdayStart) {
        label = 'Yesterday';
      } else {
        label = new Date(start).toLocaleDateString();
      }
      return { key, label, entries: groupEntries };
    });
};

// Case-insensitive match on the url or the method; a blank query keeps everything.
export const filterEntries = (entries, query) => {
  const list = Array.isArray(entries) ? entries : [];
  const needle = String(query ?? '')
    .trim()
    .toLowerCase();
  if (!needle) {
    return list;
  }
  return list.filter((entry) => {
    const url = String(entry?.url ?? '').toLowerCase();
    const method = String(entry?.method ?? '').toLowerCase();
    return url.includes(needle) || method.includes(needle);
  });
};

export const loadHistory = () => async (dispatch) => {
  try {
    const entries = await callIpc('history:list');
    dispatch(historyLoaded(entries));
  } catch (error) {
    console.error('[history] failed to load history', error);
  }
};

export const deleteHistoryEntry = (id) => async (dispatch) => {
  try {
    const result = await callIpc('history:delete', { id });
    if (result?.deleted) {
      dispatch(historyEntryDeleted(id));
    }
  } catch (error) {
    console.error('[history] failed to delete history entry', error);
  }
};

export const clearHistory = () => async (dispatch) => {
  try {
    await callIpc('history:clear');
    dispatch(historyCleared());
  } catch (error) {
    console.error('[history] failed to clear history', error);
  }
};

export default historySlice.reducer;
