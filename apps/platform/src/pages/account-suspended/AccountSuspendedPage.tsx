import { Link } from 'react-router-dom';
import AuthShell, { AuthNotice } from '../../components/auth/AuthShell';

const SUPPORT_EMAIL = import.meta.env.VITE_SUPPORT_EMAIL as string | undefined;
const SUPPORT_WHATSAPP = import.meta.env.VITE_SUPPORT_WHATSAPP as string | undefined;

export default function AccountSuspendedPage() {
  const whatsappDigits = SUPPORT_WHATSAPP?.replace(/\D/g, '');
  const linkClass = 'font-label text-label-lg text-electric-blue hover:underline';

  return (
    <AuthShell>
      <AuthNotice
        icon="block"
        title="Account Suspended"
        description="Your FUSTECHHub account has been suspended. If you think this is a mistake, contact support."
      >
        <div className="flex flex-col items-center gap-2">
          {SUPPORT_EMAIL ? <a href={`mailto:${SUPPORT_EMAIL}`} className={linkClass}>Email support</a> : null}
          {whatsappDigits ? <a href={`https://wa.me/${whatsappDigits}`} target="_blank" rel="noopener noreferrer" className={linkClass}>Message support on WhatsApp</a> : null}
          <Link to="/" className="font-body text-body-sm text-light-on-surface-variant hover:underline">Back to Home</Link>
        </div>
      </AuthNotice>
    </AuthShell>
  );
}
