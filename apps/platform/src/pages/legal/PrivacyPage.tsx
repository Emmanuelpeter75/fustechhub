import LegalDocument, { type LegalSection } from './LegalDocument';

const sections: LegalSection[] = [
  {
    title: 'Who we are',
    paragraphs: [
      'FUSTECHHub is an independent student platform for students of the Federal University of Science and Technology, Epe (FUSTECH) and the nearby LASU Epe community. It is not owned, managed or endorsed by FUSTECH or LASU.',
    ],
  },
  {
    title: 'Information we collect',
    items: [
      'Account details: your email address and sign-in (authentication) data.',
      'Profile details: your full name, username, faculty, department and level, campus, gender (where you provide it), bio, hobbies and profile photo.',
      'Your WhatsApp number, which you provide when setting up your profile.',
      'Accommodation listings and Updates that you or your agent or class representative submit, including any photos you upload.',
      'Your settings, such as theme, WhatsApp visibility, Anonymous Mode and the students you block.',
      'Technical information needed to run the service, such as basic request and error information handled by our hosting and database providers.',
    ],
  },
  {
    title: 'How we use it',
    items: [
      'To create and run your account and keep it secure.',
      'To show your profile to other students according to your privacy settings.',
      'To publish approved accommodation listings and updates.',
      'To power Campusly AI, answer your questions and apply daily usage limits.',
      'To moderate content, prevent abuse and support users who contact us.',
    ],
  },
  {
    title: 'What other students can see',
    paragraphs: [
      'Your WhatsApp number is required when you set up your profile. It is never displayed publicly. A WhatsApp visibility setting controls whether other students can use it to contact you through WhatsApp.',
      'Anonymous Mode hides your identity from other students: your name, username, photo and personal details are hidden, and only your faculty and academic level stay visible. Students using Anonymous Mode cannot open other students\' full profiles or see their WhatsApp details.',
      'You can block students. Blocked students are managed from your account settings.',
    ],
  },
  {
    title: 'Accommodation',
    paragraphs: [
      'Accommodation providers (agents) use separate provider accounts. We check provider contact details and review listings before they go live, and only approved listings are shown publicly.',
      'This verification is not a physical inspection and does not guarantee ownership of a property or the accuracy of a listing. Please inspect any property and verify the details yourself before paying anyone.',
    ],
  },
  {
    title: 'Campusly AI',
    items: [
      'Campusly AI does not save your chat history. Your conversation lives only on your screen while you use it.',
      'Images or files you attach are sent to answer your question and are not intended to be kept as a permanent archive in our database or file storage.',
      'To produce answers, your messages and attachments are processed by external AI providers. Those providers may apply their own retention and privacy practices, which we do not control. Do not share passwords or sensitive documents with Campusly AI.',
      'We record only usage counts (for example, how many answers each AI provider gave per day) and your daily question count to apply limits.',
    ],
  },
  {
    title: 'Where data is stored and how it is protected',
    paragraphs: [
      'We use Supabase for the database and authentication, Backblaze B2 for stored media such as listing photos and profile pictures, Cloudflare for hosting, and external AI providers for Campusly AI.',
      'We use access controls and keep secret keys on the server side. No online service can be guaranteed completely secure, so we cannot promise absolute security.',
    ],
  },
  {
    title: 'Sharing',
    paragraphs: [
      'We share information only to operate the platform (including with the service providers above), when the law requires it, and to protect users and the platform. We do not sell your personal information to advertisers.',
    ],
  },
  {
    title: 'Keeping your data and your rights',
    paragraphs: [
      'We keep your information while your account is active and as needed to run and protect the platform. You may ask to access, correct or delete your personal information by contacting us through the Contact page. We will review requests and respond as reasonably as we can. Deletion is handled on request and is not automatic.',
      'We aim to handle personal data with the Nigeria Data Protection Act 2023 in mind. We do not claim any certification.',
    ],
  },
  {
    title: 'Changes and contact',
    paragraphs: [
      'We may update this policy and will change the "Last updated" date when we do. For questions or requests, please use the Contact page.',
    ],
  },
];

export default function PrivacyPage() {
  return (
    <LegalDocument
      title="Privacy Policy"
      intro="This policy explains in plain language what FUSTECHHub collects, why, and the choices you have."
      sections={sections}
    />
  );
}
