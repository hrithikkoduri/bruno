import { useDispatch } from 'react-redux';
import { IconTrash } from '@tabler/icons';

import MethodBadge from 'ui/MethodBadge';
import ActionIcon from 'ui/ActionIcon';
import { deleteHistoryEntry } from 'providers/ReduxStore/slices/history';

// A recorded send that never got a response has no status: show it as a failure, not a blank cell.
const statusClass = (status) => {
  if (status === null || status === undefined) {
    return 'status-failed';
  }
  if (status >= 500) {
    return 'status-error';
  }
  if (status >= 400) {
    return 'status-warning';
  }
  return 'status-success';
};

const statusText = (status) => (status === null || status === undefined ? 'Failed' : String(status));

const durationText = (duration) => {
  if (duration === null || duration === undefined || Number.isNaN(Number(duration))) {
    return null;
  }
  return `${Math.round(Number(duration))} ms`;
};

const HistoryEntryRow = ({ entry, onOpen }) => {
  const dispatch = useDispatch();
  const duration = durationText(entry?.duration);

  const handleOpen = () => {
    onOpen?.(entry);
  };

  const handleKeyDown = (e) => {
    if (e.target !== e.currentTarget) return;
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    handleOpen();
  };

  const handleDelete = (e) => {
    e.preventDefault();
    e.stopPropagation();
    dispatch(deleteHistoryEntry(entry.id));
  };

  return (
    // The delete button is a sibling of the row, not a child: a button inside a
    // role="button" is invalid nesting and confuses what Enter activates.
    <div className="history-row-container">
      <div
        className="history-row"
        role="button"
        tabIndex={0}
        title={entry?.url}
        aria-label={`${entry?.method} ${entry?.url}`}
        data-testid="history-entry-row"
        onClick={handleOpen}
        onKeyDown={handleKeyDown}
      >
        <MethodBadge method={entry?.method} size="md" />
        <div className="history-row-main">
          <div className="history-url" title={entry?.url}>
            {entry?.url}
          </div>
          <div className="history-meta">
            <span className={`history-status ${statusClass(entry?.status)}`}>{statusText(entry?.status)}</span>
            {duration && (
              <>
                <span className="history-meta-sep">&middot;</span>
                <span className="history-duration">{duration}</span>
              </>
            )}
          </div>
        </div>
      </div>
      <ActionIcon
        label="Delete"
        size="sm"
        colorOnHover="red"
        className="history-row-delete"
        data-testid="history-entry-delete"
        onClick={handleDelete}
      >
        <IconTrash size={13} stroke={1.5} aria-hidden="true" />
      </ActionIcon>
    </div>
  );
};

export default HistoryEntryRow;
