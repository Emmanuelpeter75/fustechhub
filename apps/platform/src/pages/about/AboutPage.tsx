// apps/platform/src/pages/about/AboutPage.tsx (NEW)
// Full About page. The wording is the supplied content and is used exactly as written.
import { cardClass } from '../../lib/ui';

const TAGLINE = 'Your Campus. Your People. Your Community.';

const INTRO = [
  'FUSTECHHub is a student-built platform created to bring students of the Federal University of Science and Technology, Epe, closer together.',
  "Starting university comes with new experiences, questions, and the need to connect with people who share the same journey. That's why we built FUSTECHHub: to make it easier for students to find coursemates, make friends, access useful campus information, explore accommodation, and stay connected with what's happening around them.",
];

const WHY = [
  "Getting admitted into university is just the beginning. There's a whole new environment to explore, people to meet, information to find, and experiences to share.",
  'We believe students should have an easier way to connect and access useful resources beyond the classroom.',
  'FUSTECHHub brings these possibilities together in one place, helping students build connections and make the most of their university experience.',
];

const FEATURES = [
  {
    title: 'Find Coursemates & Friends',
    text: 'Meet other students, connect with people in your faculty, discover coursemates, and make new friends before and during your university journey.',
  },
  {
    title: 'Campusly AI',
    text: 'Get assistance with questions about FUSTECH and access useful university information through our AI-powered student assistant.',
  },
  {
    title: 'Accommodation',
    text: 'Explore available accommodation listings and find a place that suits your needs.',
  },
  {
    title: 'Campus Updates',
    text: 'Stay informed about announcements, events, and other important information shared on the platform.',
  },
  {
    title: 'Student Communities',
    text: 'Connect with fellow students through departmental and academic communities as these features become available.',
  },
  {
    title: 'Campus Map',
    text: 'Campus navigation is part of our planned improvements to help students find their way around the university environment.',
  },
];

const BUILT = [
  'FUSTECHHub is an independent student initiative built by Emmanuel Peter, a FUSTECH student, tech entrepreneur and student innovator passionate about using technology to improve student life.',
  'He understands the importance of connection, information, and community, and created FUSTECHHub to help students connect, access useful information, discover opportunities, and build a stronger campus community.',
  "It's not just about creating another website. It's about building something useful for the people sharing the same university journey.",
  'We want FUSTECHHub to grow with its students, improve through their feedback, and become a platform that genuinely makes student life easier.',
];

const VISION =
  'To build a connected, informed, and supportive student community where students can find their people, access useful resources, share experiences, and make the most of university life.';

const NOTICE =
  'FUSTECHHub is an independent student-built platform. It is not an official website, application, or service of the Federal University of Science and Technology, Epe. It is not affiliated with or endorsed by the university.';

const COMMUNITY = [
  'FUSTECHHub is growing, and every student who joins helps make the community more useful for everyone.',
  'Connect with your coursemates, explore the platform, and invite other FUSTECH students to join.',
];

const sectionClass = `${cardClass} p-5`;
const headingClass = 'font-title text-title-md text-light-primary';
const bodyClass = 'mt-2 font-body text-body-md text-light-on-surface text-pretty';

export default function AboutPage() {
  return (
    <article className="mx-auto w-full max-w-3xl">
      <h1 className="font-headline text-headline-lg-mobile text-light-primary">About FUSTECHHub</h1>
      <p className="mt-2 font-label text-label-lg text-electric-blue">{TAGLINE}</p>

      <div className="mt-5 flex flex-col gap-4">
        <section className={sectionClass}>
          {INTRO.map((p) => (
            <p key={p} className={bodyClass}>{p}</p>
          ))}
        </section>

        <section className={sectionClass}>
          <h2 className={headingClass}>Why FUSTECHHub?</h2>
          {WHY.map((p) => (
            <p key={p} className={bodyClass}>{p}</p>
          ))}
        </section>

        <section className={sectionClass}>
          <h2 className={headingClass}>What You Can Do on FUSTECHHub</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {FEATURES.map((f) => (
              <div key={f.title} className="rounded-xl border border-light-outline-variant/60 bg-light-surface-container-low p-4">
                <h3 className="font-title text-title-sm text-light-primary">{f.title}</h3>
                <p className="mt-1 font-body text-body-sm text-light-on-surface text-pretty">{f.text}</p>
              </div>
            ))}
          </div>
        </section>

        <section className={sectionClass}>
          <h2 className={headingClass}>Built by a Student, for Students</h2>
          {BUILT.map((p) => (
            <p key={p} className={bodyClass}>{p}</p>
          ))}
        </section>

        <section className={sectionClass}>
          <h2 className={headingClass}>Our Vision</h2>
          <p className={bodyClass}>{VISION}</p>
        </section>

        <section className={sectionClass}>
          <h2 className={headingClass}>Important Notice</h2>
          <p className={bodyClass}>{NOTICE}</p>
        </section>

        <section className={sectionClass}>
          <h2 className={headingClass}>Be Part of the Community</h2>
          {COMMUNITY.map((p) => (
            <p key={p} className={bodyClass}>{p}</p>
          ))}
          <p className="mt-4 font-label text-label-lg text-electric-blue">{TAGLINE}</p>
        </section>
      </div>
    </article>
  );
}
