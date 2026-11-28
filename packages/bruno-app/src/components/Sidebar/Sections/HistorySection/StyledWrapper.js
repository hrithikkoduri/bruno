import styled from 'styled-components';

const Wrapper = styled.div`
  display: flex;
  flex-direction: column;
  flex: 1 1 0%;
  min-height: 0;
  padding-bottom: 8px;

  .history-toolbar {
    flex-shrink: 0;
    padding: 6px 8px 4px;
  }

  .history-search {
    position: relative;
    display: flex;
    align-items: center;
  }

  .history-search-icon {
    position: absolute;
    left: 8px;
    color: ${(props) => props.theme.sidebar.muted};
    pointer-events: none;
  }

  .history-search input {
    width: 100%;
    height: 26px;
    padding: 0 26px 0 28px;
    font-size: ${(props) => props.theme.font.size.sm};
    color: ${(props) => props.theme.sidebar.color};
    background: ${(props) => props.theme.sidebar.collection.item.hoverBg};
    border: 1px solid transparent;
    border-radius: 4px;
    outline: none;

    &::placeholder {
      color: ${(props) => props.theme.sidebar.muted};
    }

    &:hover {
      border-color: ${(props) => props.theme.input.border};
    }

    &:focus {
      background: ${(props) => props.theme.input.bg};
      border-color: ${(props) => props.theme.input.border};
    }
  }

  .history-search-clear {
    position: absolute;
    right: 6px;
    display: flex;
    align-items: center;
    padding: 0;
    border: none;
    background: transparent;
    color: ${(props) => props.theme.sidebar.muted};
    cursor: pointer;
  }

  .history-list {
    flex: 1 1 0%;
    min-height: 0;
  }

  .history-day {
    position: sticky;
    top: 0;
    z-index: 1;
    padding: 8px 8px 3px;
    font-size: ${(props) => props.theme.font.size.xs};
    font-weight: 600;
    color: ${(props) => props.theme.sidebar.muted};
    background: ${(props) => props.theme.sidebar.bg};
  }

  .history-row-container {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 22px;
    align-items: center;
    gap: 6px;
    padding: 4px 6px 4px 8px;
    border-left: 4px solid transparent;

    &:hover,
    &:focus-within {
      background: ${(props) => props.theme.sidebar.collection.item.hoverBg};
    }

    &:focus-within {
      border-left-color: ${(props) => props.theme.sidebar.collection.item.focusBorder};
    }
  }

  .history-row {
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
    cursor: pointer;
    user-select: none;
    outline: none;
  }

  .history-row-main {
    min-width: 0;
  }

  .history-url {
    font-size: ${(props) => props.theme.font.size.sm};
    line-height: 16px;
    color: ${(props) => props.theme.sidebar.color};
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .history-meta {
    display: flex;
    align-items: center;
    gap: 5px;
    font-size: ${(props) => props.theme.font.size.xs};
    line-height: 14px;
    color: ${(props) => props.theme.sidebar.muted};
    font-variant-numeric: tabular-nums;
  }

  .history-status {
    font-weight: 600;
  }

  .status-success {
    color: ${(props) => props.theme.status.success.text};
  }

  .status-warning {
    color: ${(props) => props.theme.status.warning.text};
  }

  .status-error {
    color: ${(props) => props.theme.status.danger.text};
  }

  .status-failed {
    color: ${(props) => props.theme.status.danger.text};
    font-style: italic;
  }

  // Hidden by opacity rather than visibility so it stays in the tab order: tabbing onto it
  // puts focus inside the container, which reveals it.
  .history-row-delete {
    opacity: 0;
    transition: opacity 0.1s ease;
  }

  .history-row-container:hover .history-row-delete,
  .history-row-container:focus-within .history-row-delete {
    opacity: 1;
  }

  .history-empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    gap: 3px;
    padding: 18px 16px 22px;
    color: ${(props) => props.theme.sidebar.muted};
  }

  .history-empty-title {
    font-size: ${(props) => props.theme.font.size.sm};
    font-weight: 500;
    color: ${(props) => props.theme.sidebar.color};
  }

  .history-empty-hint {
    font-size: ${(props) => props.theme.font.size.xs};
    line-height: 15px;
    color: ${(props) => props.theme.sidebar.muted};
  }
`;

// Sits in the section header, outside the wrapper above, so it carries its own styling.
export const ClearActionButton = styled.button`
  padding: 2px 5px;
  border: none;
  border-radius: 4px;
  background: transparent;
  font-size: ${(props) => props.theme.font.size.xs};
  color: ${(props) => props.theme.sidebar.muted};
  cursor: pointer;

  &:hover {
    background: ${(props) => props.theme.sidebar.collection.item.hoverBg};
    color: ${(props) => props.theme.colors.text.danger};
  }
`;

export default Wrapper;
