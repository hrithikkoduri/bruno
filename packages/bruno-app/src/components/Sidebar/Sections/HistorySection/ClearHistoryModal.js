import Modal from 'components/Modal';
import Portal from 'components/Portal';
import { useDispatch } from 'react-redux';
import { clearHistory } from 'providers/ReduxStore/slices/history';

const ClearHistoryModal = ({ onClose }) => {
  const dispatch = useDispatch();

  const onConfirm = (e) => {
    e?.stopPropagation();
    dispatch(clearHistory());
    onClose();
  };

  return (
    <Portal>
      <Modal
        size="sm"
        title="Clear History"
        confirmText="Clear History"
        handleConfirm={onConfirm}
        handleCancel={onClose}
        confirmButtonColor="danger"
        dataTestId="clear-history-modal"
      >
        Are you sure you want to clear your entire request history? This cannot be undone.
      </Modal>
    </Portal>
  );
};

export default ClearHistoryModal;
