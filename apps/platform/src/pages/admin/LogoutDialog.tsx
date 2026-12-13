import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ConfirmDialog } from '../../components/Modal';
import { adminSignOut } from '../../services/adminAuth';

export function LogoutDialog({ onCancel }: { onCancel: () => void }) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);

  async function confirm() {
    setBusy(true);
    try {
      await adminSignOut();
    } finally {
      navigate('/admin/login', { replace: true });
    }
  }

  return (
    <ConfirmDialog
      title="Log out of Admin Console?"
      message="You will need your Admin Key to sign back in."
      confirmLabel="Log out"
      danger
      busy={busy}
      onConfirm={confirm}
      onCancel={onCancel}
    />
  );
}
