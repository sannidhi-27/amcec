export interface ExportableUserRecord {
  uid: string;
  fullName: string;
  email: string;
  phone?: string;
  role: 'student' | 'faculty' | 'visitor';
  usn?: string;
  facultyId?: string;
  designation?: string;
  department?: string;
  semester?: string;
  purpose?: string;
  departmentOrPerson?: string;
  status: 'active' | 'suspended';
  emailVerified?: boolean;
  createdAtMs: number;
  lastLoginAtMs?: number;
  [extraKey: string]: unknown;
}

const FORMULA_PREFIX = /^[=+\-@\t\r]/;

export function escapeCsvCell(raw: unknown): string {
  if (raw === null || raw === undefined) return '""';
  let str = String(raw);
  if (FORMULA_PREFIX.test(str)) {
    str = `'${str}`;
  }
  const escaped = str.replace(/"/g, '""');
  return `"${escaped}"`;
}

/**
 * Generates an RFC-4180 sanitized CSV strictly from an explicit non-sensitive column whitelist.
 * Passwords, password hashes, tokens, or secrets are NEVER included even if present on objects.
 */
export function buildUsersCsv(users: ExportableUserRecord[]): string {
  const headers = [
    'UID',
    'Full Name',
    'Email',
    'Phone',
    'Role',
    'USN',
    'Faculty ID',
    'Designation',
    'Department',
    'Semester',
    'Visit Purpose',
    'Person or Dept Visited',
    'Account Status',
    'Email Verified',
    'Registered At',
    'Last Login',
  ];

  const rows = users.map((u) => [
    escapeCsvCell(u.uid),
    escapeCsvCell(u.fullName),
    escapeCsvCell(u.email),
    escapeCsvCell(u.phone || ''),
    escapeCsvCell(u.role),
    escapeCsvCell(u.usn || ''),
    escapeCsvCell(u.facultyId || ''),
    escapeCsvCell(u.designation || ''),
    escapeCsvCell(u.department || ''),
    escapeCsvCell(u.semester || ''),
    escapeCsvCell(u.purpose || ''),
    escapeCsvCell(u.departmentOrPerson || ''),
    escapeCsvCell(u.status),
    escapeCsvCell(u.emailVerified ? 'Yes' : 'No'),
    escapeCsvCell(u.createdAtMs ? new Date(u.createdAtMs).toISOString() : ''),
    escapeCsvCell(u.lastLoginAtMs ? new Date(u.lastLoginAtMs).toISOString() : ''),
  ]);

  return [headers.map(escapeCsvCell).join(','), ...rows.map((r) => r.join(','))].join('\n');
}
