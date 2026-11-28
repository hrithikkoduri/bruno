import { useState } from 'react';
import { IconHistory } from '@tabler/icons';

import SidebarSection from 'components/Sidebar/SidebarSection';
import HistoryList from './HistoryList';
import ClearHistoryModal from './ClearHistoryModal';
import StyledWrapper, { ClearActionButton } from './StyledWrapper';

const HistorySection = () => {
  const [clearHistoryModalOpen, setClearHistoryModalOpen] = useState(false);

  const sectionActions = (
    <ClearActionButton
      type="button"
      data-testid="history-clear-action"
      onClick={() => setClearHistoryModalOpen(true)}
    >
      Clear history
    </ClearActionButton>
  );

  return (
    <>
      {clearHistoryModalOpen && <ClearHistoryModal onClose={() => setClearHistoryModalOpen(false)} />}
      <SidebarSection
        id="history"
        title="History"
        icon={IconHistory}
        actions={sectionActions}
        className="history-section"
      >
        <StyledWrapper>
          <HistoryList />
        </StyledWrapper>
      </SidebarSection>
    </>
  );
};

export default HistorySection;
