// apps/platform/src/pages/faq/FaqPage.tsx
// Frequently Asked Questions. Questions and answers are the supplied content, used exactly as written.
import { Link } from 'react-router-dom';
import { cardClass } from '../../lib/ui';

interface FaqItem {
  q: string;
  a: string;
}

interface FaqCategory {
  title: string;
  items: FaqItem[];
}

const CATEGORIES: FaqCategory[] = [
  {
    title: 'General',
    items: [
      {
        q: '1. What is FUSTECHHub?',
        a: 'FUSTECHHub is a student-built platform designed to help FUSTECH students connect with coursemates, make friends, access useful campus information, explore accommodation, and stay updated with campus activities.',
      },
      {
        q: '2. Who can use FUSTECHHub?',
        a: 'FUSTECHHub is primarily designed for students of the Federal University of Science and Technology, Epe. Admitted students and those already studying at the university can join and connect with others.',
      },
      {
        q: '3. Is FUSTECHHub an official FUSTECH website?',
        a: 'No. FUSTECHHub is an independent platform built by a FUSTECH student. It is not an official university website, application, or service, and is not affiliated with or endorsed by FUSTECH.',
      },
    ],
  },
  {
    title: 'Account & Student Profiles',
    items: [
      {
        q: '4. How do I create an account?',
        a: 'Visit FUSTECHHub and click Sign Up. Register using your email and password, then complete your student profile with the required information to get started.',
      },
      {
        q: '5. How do I find my coursemates?',
        a: 'Log in to FUSTECHHub and navigate to Find Coursemates & Friends. You can explore student profiles and use the available filters to find people in your faculty, course, level, or with similar interests.',
      },
    ],
  },
  {
    title: 'Features',
    items: [
      {
        q: '6. What is Anonymous Mode?',
        a: 'Anonymous Mode allows you to explore and connect with other students while keeping your name, username, profile picture, WhatsApp number, and other personal details hidden. Only your faculty and level remain visible when anonymous mode is enabled.',
      },
      {
        q: '7. What is Campusly AI?',
        a: "Campusly AI is FUSTECHHub's AI-powered assistant designed to help students get answers to questions about FUSTECH and access useful university information.",
      },
      {
        q: '8. How do I get important campus updates?',
        a: 'Visit the Updates section on FUSTECHHub to read important announcements, campus information, and other updates shared on the platform.',
      },
      {
        q: '9. Is the Campus Map available yet?',
        a: 'The Campus Map is currently under development and will become available in a future update. Stay connected to FUSTECHHub for announcements about its release.',
      },
      {
        q: '10. What features are coming soon?',
        a: 'FUSTECHHub is continuously evolving. Planned improvements include campus navigation, expanded student communities, more academic collaboration tools, and other features designed to make university life easier. Features will be introduced as they become ready.',
      },
    ],
  },
  {
    title: 'Safety & Support',
    items: [
      {
        q: '11. Is my information safe on FUSTECHHub?',
        a: "FUSTECHHub is designed with student privacy in mind. You can control aspects of your profile visibility, use Anonymous Mode, and block accounts you don't want to interact with. Avoid sharing sensitive personal information publicly and review the platform's Privacy Policy for more details.",
      },
      {
        q: '12. How do I report a problem?',
        a: 'If you experience a technical issue, encounter inappropriate behaviour, or notice something that needs attention, please reach out to the FUSTECHHub team through our support contact.',
      },
      {
        q: '13. What should I do if someone is harassing me?',
        a: 'You can block the account to prevent further unwanted interaction. If the harassment continues or involves inappropriate behaviour, contact the FUSTECHHub team and provide details so the issue can be reviewed.',
      },
      {
        q: '14. How can I suggest a new feature?',
        a: 'We welcome ideas from students! Reach out to the FUSTECHHub team with your suggestion. Your feedback can help us build features that genuinely improve student life.',
      },
      {
        q: '15. How do I contact the FUSTECHHub team?',
        a: 'You can reach out to the FUSTECHHub team through our support contact for assistance, feedback, feature suggestions, or any other enquiries.',
      },
    ],
  },
];

export default function FaqPage() {
  return (
    <article className="mx-auto w-full max-w-3xl">
      <h1 className="font-headline text-headline-lg-mobile text-light-primary">Frequently Asked Questions</h1>
      <p className="mt-4 font-body text-body-md text-light-on-surface text-pretty">
        Welcome to the FUSTECHHub FAQ. Find answers to common questions about the platform, your account, and the features available to students.
      </p>

      {CATEGORIES.map((category) => (
        <section key={category.title} className="mt-6">
          <h2 className="font-title text-title-md text-light-primary">{category.title}</h2>
          <div className="mt-3 flex flex-col gap-2">
            {category.items.map((item) => (
              <details key={item.q} className={`${cardClass} group p-0`}>
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-2xl p-4 font-title text-title-sm text-light-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-electric-blue [&::-webkit-details-marker]:hidden">
                  <span>{item.q}</span>
                  <span aria-hidden="true" className="material-symbols-outlined shrink-0 text-light-secondary transition-transform group-open:rotate-180">
                    expand_more
                  </span>
                </summary>
                <p className="px-4 pb-4 font-body text-body-sm text-light-on-surface text-pretty">{item.a}</p>
              </details>
            ))}
          </div>
        </section>
      ))}

      <section className={`${cardClass} mt-8 p-5`}>
        <h2 className="font-title text-title-md text-light-primary">Still Need Help?</h2>
        <p className="mt-2 font-body text-body-md text-light-on-surface text-pretty">Can&apos;t find the answer you&apos;re looking for?</p>
        <p className="mt-1 font-body text-body-md text-light-on-surface text-pretty">
          <Link to="/contact" className="text-electric-blue hover:underline">Reach out to the FUSTECHHub team</Link>. We&apos;re happy to help.
        </p>
      </section>
    </article>
  );
}