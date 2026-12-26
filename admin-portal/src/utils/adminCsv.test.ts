import { describe, it, expect } from 'vitest';
import { buildUsersCsv, escapeCsvCell, ExportableUserRecord } from './adminCsv';

describe('Admin Portal Safe CSV Export', () => {
  it('escapes formula injection prefixes and quotes safely', () => {
    expect(escapeCsvCell('=CMD|"/C calc"!A0')).toBe(`"'=CMD|""/C calc""!A0"`);
    expect(escapeCsvCell('+1-555-1234')).toBe(`"'+1-555-1234"`);
    expect(escapeCsvCell('Normal Name')).toBe(`"Normal Name"`);
  });

  it('strictly omits sensitive credential fields even if injected into row objects', () => {
    const poisonedRow: ExportableUserRecord = {
      uid: 'uid-123',
      fullName: 'Asha Rao',
      email: 'asha@amc.edu',
      phone: '9876543210',
      role: 'student',
      usn: '1AM22CS001',
      department: 'CSE',
      semester: '4th Semester',
      status: 'active',
      emailVerified: true,
      createdAtMs: 1700000000000,
      password: 'SECRET_PASSWORD_SHOULD_NOT_LEAK',
      passwordHash: '$2b$10$hashshouldnotleak',
      token: 'jwt_token_leak',
      secret: 'top_secret_leak',
    };

    const csv = buildUsersCsv([poisonedRow]);
    expect(csv).toContain('uid-123');
    expect(csv).toContain('Asha Rao');
    expect(csv).toContain('1AM22CS001');
    expect(csv).not.toContain('SECRET_PASSWORD_SHOULD_NOT_LEAK');
    expect(csv).not.toContain('$2b$10$hashshouldnotleak');
    expect(csv).not.toContain('jwt_token_leak');
    expect(csv).not.toContain('top_secret_leak');
  });
});
