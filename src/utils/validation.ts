export type PublicUserRole = 'student' | 'faculty' | 'visitor';

export interface PasswordStrengthResult {
  valid: boolean;
  score: number; // 0..4
  errors: string[];
}

export interface RegistrationValidationInput {
  role: PublicUserRole;
  fullName: string;
  email: string;
  password: string;
  confirmPassword: string;
  phone: string;
  usn?: string;
  department?: string;
  semester?: string;
  facultyId?: string;
  designation?: string;
  purpose?: string;
  departmentOrPerson?: string;
  consentAccepted?: boolean;
}

const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
const USN_REGEX = /^[1-4][A-Za-z]{2}[0-9]{2}[A-Za-z]{2,3}[0-9]{2,3}$/;

export function isValidEmail(email: string): boolean {
  const clean = email.trim();
  return clean.length >= 3 && clean.length <= 180 && EMAIL_REGEX.test(clean);
}

export function validatePasswordStrength(password: string): PasswordStrengthResult {
  const errors: string[] = [];
  if (password.length < 8) {
    errors.push('Password must be at least 8 characters long.');
  }
  if (!/[A-Z]/.test(password)) {
    errors.push('Include at least one uppercase letter.');
  }
  if (!/[a-z]/.test(password)) {
    errors.push('Include at least one lowercase letter.');
  }
  if (!/[0-9]/.test(password)) {
    errors.push('Include at least one number.');
  }

  let score = 0;
  if (password.length >= 8) score++;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score++;
  if (/[0-9]/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password) || password.length >= 12) score++;

  return {
    valid: errors.length === 0,
    score,
    errors,
  };
}

export function normalizePhone(phone: string): string {
  return phone.replace(/\s+/g, '').trim();
}

export function isValidPhone(phone: string): boolean {
  const digits = phone.replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 15;
}

export function validateRegistrationInput(input: RegistrationValidationInput): {
  valid: boolean;
  errors: Record<string, string>;
} {
  const errors: Record<string, string> = {};

  if (!['student', 'faculty', 'visitor'].includes(input.role)) {
    errors.role = 'Invalid account category. Administrator self-registration is disabled.';
  }

  const cleanName = input.fullName.trim();
  if (cleanName.length < 2 || cleanName.length > 120) {
    errors.fullName = 'Full name must be between 2 and 120 characters.';
  }

  if (!isValidEmail(input.email)) {
    errors.email = 'Enter a valid email address (e.g. name@domain.com).';
  }

  const pw = validatePasswordStrength(input.password);
  if (!pw.valid) {
    errors.password = pw.errors[0];
  }

  if (input.password !== input.confirmPassword) {
    errors.confirmPassword = 'Passwords do not match.';
  }

  if (!isValidPhone(input.phone)) {
    errors.phone = 'Enter a valid 10-to-15 digit mobile number.';
  }

  if (input.role === 'student') {
    const usnClean = (input.usn || '').trim();
    if (!USN_REGEX.test(usnClean)) {
      errors.usn = 'Enter a valid VTU USN (for example: 1AM22CS045).';
    }
    if (!(input.department || '').trim()) {
      errors.department = 'Please select your department.';
    }
    if (!(input.semester || '').trim()) {
      errors.semester = 'Please select your current semester.';
    }
  }

  if (input.role === 'faculty') {
    const facId = (input.facultyId || '').trim();
    if (facId.length < 2 || facId.length > 40) {
      errors.facultyId = 'Faculty ID is required (2–40 characters).';
    }
    if (!(input.department || '').trim()) {
      errors.department = 'Please select your department.';
    }
    if (!(input.designation || '').trim()) {
      errors.designation = 'Please enter your faculty designation.';
    }
  }

  if (input.role === 'visitor') {
    if (!(input.purpose || '').trim() || (input.purpose || '').trim().length < 3) {
      errors.purpose = 'Purpose of visit is required.';
    }
    if (!(input.departmentOrPerson || '').trim()) {
      errors.departmentOrPerson = 'Specify the department or person you are visiting.';
    }
  }

  if (input.consentAccepted === false) {
    errors.consent = 'Please accept the campus navigation & audit privacy notice.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}
