import { useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { IconSearch, IconX } from '@tabler/icons';

import useDebounce from 'hooks/useDebounce';
import { groupByDay, filterEntries } from 'providers/ReduxStore/slices/history';
import HistoryEntryRow from './HistoryEntryRow';
import { openHistoryEntry } from './openHistoryEntry';

const HistoryList = () => {
  const dispatch = useDispatch();
  const entries = useSelector((state) => state.history.entries);
  const loaded = useSelector((state) => state.history.loaded);

  const [searchText, setSearchText] = useState('');
  const debouncedSearchText = useDebounce(searchText, 300, {
    shouldSkipDebounce: (value) => !String(value ?? '').trim()
  });

  const groups = useMemo(
    () => groupByDay(filterEntries(entries, debouncedSearchText), Date.now()),
    [entries, debouncedSearchText]
  );

  const hasEntries = Boolean(entries && entries.length);
  // Only before the first list has arrived, so a refresh of a filled list never flashes.
  const isLoading = !loaded && !hasEntries;

  const handleOpen = (entry) => {
    dispatch(openHistoryEntry(entry));
  };

  return (
    <div className="history-section-content">
      <div className="history-toolbar">
        <div className="history-search">
          <IconSearch size={14} strokeWidth={1.5} className="history-search-icon" aria-hidden="true" />
          <input
            type="text"
            name="history-search"
            data-testid="history-search-input"
            placeholder="Search history"
            aria-label="Search history"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck="false"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
          />
          {searchText !== '' && (
            <button
              type="button"
              className="history-search-clear"
              aria-label="Clear search"
              data-testid="history-search-clear"
              onClick={() => setSearchText('')}
            >
              <IconX size={14} strokeWidth={1.5} />
            </button>
          )}
        </div>
      </div>

      {isLoading && (
        <div className="history-empty" data-testid="history-loading">
          <div className="history-empty-title">Loading history...</div>
        </div>
      )}

      {!isLoading && !hasEntries && (
        <div className="history-empty" data-testid="history-empty">
          <div className="history-empty-title">No history yet</div>
          <div className="history-empty-hint">Requests you send will show up here.</div>
        </div>
      )}

      {!isLoading && hasEntries && groups.length === 0 && (
        <div className="history-empty" data-testid="history-empty-results">
          <div className="history-empty-title">No matching entries</div>
          <div className="history-empty-hint">Try a different method or URL.</div>
        </div>
      )}

      {!isLoading && groups.length > 0 && (
        <div className="history-list">
          {groups.map((group) => (
            <div className="history-day-group" key={group.key}>
              <div className="history-day">{group.label}</div>
              {group.entries.map((entry) => (
                <HistoryEntryRow key={entry.id} entry={entry} onOpen={handleOpen} />
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default HistoryList;
