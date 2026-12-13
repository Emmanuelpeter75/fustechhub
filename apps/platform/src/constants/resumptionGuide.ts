// Steps shown in the Resumption Guide on the Home page. Edit this list to change the guide.
// Official dates, fees and registration steps are not written here: they come from Updates,
// which only the admin and HODs publish.
export interface ResumptionStep {
  id: string;
  title: string;
  body: string;
  action: { label: string; href: string };
}

export const RESUMPTION_STEPS: ResumptionStep[] = [
  {
    id: 'updates',
    title: 'Check the latest updates',
    body: 'Resumption dates, timetables and notices from the admin and your HOD are posted on the Updates page. Check it often.',
    action: { label: 'Open Updates', href: '/updates' },
  },
  {
    id: 'profile',
    title: 'Complete your profile',
    body: 'Add your photo, level and department so coursemates can find you.',
    action: { label: 'Open My Profile', href: '/my-profile' },
  },
  {
    id: 'accommodation',
    title: 'Sort out where you will stay',
    body: 'Browse approved accommodation near campus and compare prices before you move.',
    action: { label: 'Browse accommodation', href: '/accommodation' },
  },
  {
    id: 'coursemates',
    title: 'Meet your coursemates',
    body: 'Find students in your faculty and department before you arrive.',
    action: { label: 'Find students', href: '/students' },
  },
  {
    id: 'map',
    title: 'Learn your way around campus',
    body: 'Use the campus map to find the places you will need.',
    action: { label: 'Open Campus Map', href: '/campus-map' },
  },
];
