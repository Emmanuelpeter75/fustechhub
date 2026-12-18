// packages/shared/src/types/student.ts
export interface StudentSummary {
  id: string;
  username: string | null;
  fullName: string;
  avatarUrl: string | null;
  faculty: string | null;
  department: string | null;
  level: string | null;
  bio: string | null;
  gender: string | null;
  campus: string | null;
  hobbies: string[];
  isAnonymous: boolean;
  whatsappAvailable: boolean;
}