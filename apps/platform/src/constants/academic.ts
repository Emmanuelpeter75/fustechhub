// Faculties and programmes from FUSTECH's NUC-approved list (34 programmes, 2026/2027),
// as reported by legit.ng. Confirm against the official FUSTECH site before launch.
export const FACULTY_DEPARTMENTS: Record<string, readonly string[]> = {
  'Faculty of Computing and Informatics': [
    'Computer Science',
    'Cyber Security',
    'Artificial Intelligence',
    'Data Science',
    'Information Communication Technology',
    'Software Engineering',
  ],
  'Faculty of Engineering': [
    'Geomatics Engineering',
    'Biomedical Engineering',
    'Systems Engineering',
    'Environmental Engineering',
    'Chemical Engineering',
    'Petroleum Engineering',
    'Civil Engineering',
    'Metallurgical Engineering',
    'Electrical and Electronics Engineering',
    'Mechanical Engineering',
  ],
  'Faculty of Allied Health Sciences': [
    'Prosthetics and Orthotics',
    'Physiotherapy',
    'Occupational Therapy',
    'Complementary and Alternative Medicines',
    'Health Information Management',
    'Nursing Science',
    'Public Health',
  ],
  'Faculty of Management Sciences and Technology': [
    'Business Information Technology',
    'Entrepreneurship',
    'Logistics and Supply Chain Management',
    'Transportation Management',
  ],
  'Faculty of Science': [
    'Biotechnology',
    'Forensic Science',
    'Environmental Management and Toxicology',
    'Marine Science',
    'Medicinal Chemistry',
    'Medical Physics',
    'Nuclear Science',
  ],
};

export const FACULTIES = Object.keys(FACULTY_DEPARTMENTS);

export const LEVELS = ['100 Level', '200 Level', '300 Level', '400 Level', '500 Level'] as const;

export const GENDER_OPTIONS = ['Male', 'Female'] as const;

// FUSTECH Epe has no campus of its own yet, so students are hosted at one of these three campuses.
// The same three values are enforced in the database (profiles_campus_values).
export const CAMPUSES = ['YABATECH', 'LASUED', 'LASU EPE'] as const;
export type Campus = (typeof CAMPUSES)[number];

export const COUNTRY_CODES = ['+234'] as const;

export const USERNAME_PATTERN = /^[a-z0-9_]{3,20}$/;

export const MAX_BIO_LENGTH = 200;
export const MAX_HOBBIES = 5;
export const MAX_HOBBY_LENGTH = 30;

export const AVATAR_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const MAX_AVATAR_BYTES = 5 * 1024 * 1024;