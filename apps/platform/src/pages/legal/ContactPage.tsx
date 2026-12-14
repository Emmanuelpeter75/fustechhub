import { cardClass } from '../../lib/ui';

const SUPPORT_EMAIL = (import.meta.env.VITE_SUPPORT_EMAIL as string | undefined)?.trim();
const SUPPORT_WHATSAPP = import.meta.env.VITE_SUPPORT_WHATSAPP as string | undefined;

export default function ContactPage() {
  const digits = SUPPORT_WHATSAPP?.replace(/\D/g, '') ?? '';
  const linkClass = 'mt-4 inline-flex rounded-full bg-electric-blue px-5 py-2.5 font-label text-label-lg text-light-on-primary hover:bg-electric-blue-hover';

  return (
    <section className="mx-auto w-full max-w-3xl">
      <h1 className="font-headline text-headline-lg-mobile text-light-primary">Get in Touch</h1>
      <p className="mt-2 font-body text-body-md text-light-on-surface text-pretty">
        Have a question, a correction or a request about your data? Reach the FUSTECHHub team using either option below.
      </p>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div className={`${cardClass} p-5`}>
          <h2 className="font-title text-title-md text-light-primary">WhatsApp</h2>
          {digits ? (
            <>
              <p className="mt-1 font-body text-body-sm text-light-on-surface-variant">Chat with us directly.</p>
              <a href={`https://wa.me/${digits}`} target="_blank" rel="noopener noreferrer" className={linkClass}>Message us on WhatsApp</a>
            </>
          ) : (
            <p className="mt-2 font-body text-body-sm text-light-on-surface-variant">WhatsApp contact is not available right now.</p>
          )}
        </div>

        <div className={`${cardClass} p-5`}>
          <h2 className="font-title text-title-md text-light-primary">Email</h2>
          {SUPPORT_EMAIL ? (
            <>
              <p className="mt-1 break-all font-body text-body-sm text-light-on-surface-variant">{SUPPORT_EMAIL}</p>
              <a href={`mailto:${SUPPORT_EMAIL}`} className={linkClass}>Send an email</a>
            </>
          ) : (
            <p className="mt-2 font-body text-body-sm text-light-on-surface-variant">Email contact is not available right now.</p>
          )}
        </div>
      </div>
    </section>
  );
}
