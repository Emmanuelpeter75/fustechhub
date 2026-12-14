import LegalDocument, { type LegalSection } from './LegalDocument';

const sections: LegalSection[] = [
  {
    title: 'Independent platform',
    paragraphs: [
      'FUSTECHHub is an independent student platform. It is not owned, managed, endorsed or officially affiliated with the Federal University of Science and Technology, Epe (FUSTECH) or Lagos State University (LASU).',
    ],
  },
  {
    title: 'Accounts',
    items: [
      'Give accurate information and keep your sign-in details private.',
      'You are responsible for activity on your account.',
      'Agents use separate provider accounts and must give genuine contact details.',
    ],
  },
  {
    title: 'Profiles and interactions',
    paragraphs: [
      'You control whether others can reach you on WhatsApp, and you can use Anonymous Mode and block other students. Please respect other people\'s choices.',
      'Do not harass, threaten, impersonate or deceive others, send spam, share illegal or abusive content, or try to access accounts or data that are not yours.',
    ],
  },
  {
    title: 'Accommodation',
    paragraphs: [
      'FUSTECHHub is not an estate agent, landlord, property inspector or payment intermediary. We do not collect rent or other payments for properties.',
      'Contact verification and listing approval do not prove ownership of a property or guarantee a listing is accurate. Always inspect a property and verify the person and details yourself before you pay.',
    ],
  },
  {
    title: 'Campusly AI',
    items: [
      'Answers may be inaccurate or out of date. Verify important information through official channels.',
      'Campusly AI is not an official communication of FUSTECH or LASU.',
      'Do not submit passwords or sensitive documents.',
      'Daily usage limits apply, and the service may be paused for maintenance.',
    ],
  },
  {
    title: 'Content and updates',
    paragraphs: [
      'Content on the platform may be reviewed, edited or removed. Updates posted by student representatives or HODs through FUSTECHHub are not automatically official university announcements.',
    ],
  },
  {
    title: 'Availability and changes',
    paragraphs: [
      'We try to keep the platform running but do not promise it will always be available or error-free. Features may change, pause or end, and we may update these Terms.',
    ],
  },
  {
    title: 'Suspension',
    paragraphs: [
      'We may suspend or remove accounts or content that break these Terms or put others at risk.',
    ],
  },
  {
    title: 'Limitation of responsibility',
    paragraphs: [
      'To the extent the law allows, FUSTECHHub is not responsible for losses arising from dealings between users, from accommodation arrangements, from reliance on user-submitted content or AI answers, or from service interruptions. Nothing here removes any legal rights you have that cannot be excluded.',
    ],
  },
  {
    title: 'Contact and governing law',
    paragraphs: [
      'These Terms are governed by the laws of the Federal Republic of Nigeria. For questions, please use the Contact page.',
    ],
  },
];

export default function TermsPage() {
  return (
    <LegalDocument
      title="Terms and Conditions"
      intro="By using FUSTECHHub you agree to these terms. Please read them."
      sections={sections}
    />
  );
}
