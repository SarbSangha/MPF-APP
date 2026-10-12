/**
 * Lead field rules, ported word for word from the website (src/lib/leadValidation.js): the same
 * fake names, emails and phone numbers are rejected, with the same messages, so the CRM gets the
 * same quality of leads from the app as from the website.
 *
 * TODO(backend): validate on the server too; then these stay as instant feedback only.
 */

const NAME_REGEX = /^[a-zA-Z\s'-]+$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const BLOCKED_NAMES = new Set([
  'test',
  'test user',
  'testuser',
  'testing',
  'tester',
  'dummy',
  'dummy user',
  'sample',
  'sample user',
  'demo',
  'demo user',
  'fake',
  'fake user',
  'asdf',
  'asdf asdf',
  'qwerty',
  'abc',
  'abc abc',
  'xxxx',
  'xxxxx',
  'user',
  'user name',
  'your name',
  'full name',
  'name',
  'n a',
  'na',
  'none',
  'null',
  'undefined',
  'john doe',
  'jane doe',
  'john smith',
  'foo bar',
]);

const BLOCKED_EMAIL_LOCALS = new Set([
  'test',
  'testing',
  'tester',
  'testuser',
  'dummy',
  'sample',
  'demo',
  'fake',
  'asdf',
  'qwerty',
  'abc',
  'noreply',
  'no-reply',
  'donotreply',
  'user',
  'username',
  'email',
  'mail',
  'admin',
  'xyz',
  'xxx',
]);

const BLOCKED_EMAIL_DOMAINS = new Set([
  'example.com',
  'example.org',
  'example.net',
  'test.com',
  'test.in',
  'mailinator.com',
  'guerrillamail.com',
  'tempmail.com',
  'temp-mail.org',
  '10minutemail.com',
  'yopmail.com',
  'trashmail.com',
  'sharklasers.com',
]);

const BLOCKED_PHONES = new Set([
  '9876543210',
  '9876543211',
  '9123456789',
  '9988776655',
  '9000000000',
  '9999999999',
  '8888888888',
  '7777777777',
  '6666666666',
  '1234567890',
  '0123456789',
  '1111111111',
  '2222222222',
  '3333333333',
  '4444444444',
  '5555555555',
  '0000000000',
  '9898989898',
  '9090909090',
  '9812345678',
]);

const TEST_TOKENS = new Set([
  'test',
  'testing',
  'tester',
  'dummy',
  'sample',
  'demo',
  'fake',
  'asdf',
  'qwerty',
  'xxx',
  'xxxx',
]);

const normalizeName = (name: string) => name.trim().toLowerCase().replace(/\s+/g, ' ');

/** "+91 98110-22233", "098110 22233" → "9811022233" (website normalizeIndianPhone). */
export function normalizeIndianPhone(phone: string | null | undefined): string {
  let digits = String(phone ?? '').replace(/\D/g, '');
  if (digits.startsWith('91') && digits.length >= 12) digits = digits.slice(-10);
  else if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
  return digits;
}

function isSequentialDigits(digits: string): boolean {
  if (digits.length !== 10) return false;
  let ascending = true;
  let descending = true;
  for (let i = 1; i < digits.length; i += 1) {
    const prev = Number(digits[i - 1]);
    const current = Number(digits[i]);
    if ((prev + 1) % 10 !== current) ascending = false;
    if ((prev + 9) % 10 !== current) descending = false;
  }
  return ascending || descending;
}

/** Error message, or "" when valid. */
export function validateLeadName(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return 'Name is required';
  if (trimmed.length < 2) return 'Name must be at least 2 characters';
  if (!NAME_REGEX.test(trimmed)) {
    return 'Name can only contain letters, spaces, hyphens, and apostrophes';
  }
  const normalized = normalizeName(trimmed);
  if (BLOCKED_NAMES.has(normalized) || normalized.split(' ').some((t) => TEST_TOKENS.has(t))) {
    return 'Please enter a valid name';
  }
  if (/^(.)\1+$/i.test(trimmed.replace(/\s/g, ''))) return 'Please enter a valid name';
  return '';
}

/** Error message, or "" when valid. With `required: false` an empty email is valid. */
export function validateLeadEmail(email: string, { required = true } = {}): string {
  const trimmed = email.trim().toLowerCase();
  if (!trimmed) return required ? 'Email is required' : '';
  if (!EMAIL_REGEX.test(trimmed)) return 'Please enter a valid email address';
  const [localRaw = '', domain = ''] = trimmed.split('@');
  const local = localRaw.split('+')[0] ?? '';
  const localBase = local.replace(/[._-]/g, '');
  if (
    BLOCKED_EMAIL_LOCALS.has(local) ||
    BLOCKED_EMAIL_LOCALS.has(localBase) ||
    /^test(\d+)?$/.test(local) ||
    /^test(\d+)?$/.test(localBase) ||
    local.includes('dummy') ||
    local.includes('sample') ||
    local.includes('fakeuser') ||
    local === 'fake'
  ) {
    return 'Please enter a valid email address';
  }
  if (BLOCKED_EMAIL_DOMAINS.has(domain)) return 'Please enter a valid email address';
  return '';
}

/** Error message, or "" when valid. */
export function validateLeadPhone(phone: string): string {
  if (!phone.trim()) return 'Phone number is required';
  const cleaned = normalizeIndianPhone(phone);
  if (!/^\d+$/.test(cleaned)) {
    return 'Phone number can only contain digits, spaces, dashes, parentheses, or +91';
  }
  if (cleaned.length !== 10) return 'Phone number must be exactly 10 digits (after country code)';
  if (!/^[6-9]/.test(cleaned)) return 'Phone number must start with 6, 7, 8, or 9';
  if (/^(\d)\1{9}$/.test(cleaned)) return 'Please enter a valid phone number';
  if (isSequentialDigits(cleaned) || BLOCKED_PHONES.has(cleaned)) {
    return 'Please enter a valid phone number';
  }
  return '';
}

export interface LeadFieldErrors {
  name: string;
  email: string;
  phone: string;
}

export function validateLeadFields(
  fields: { name: string; email: string; phone: string },
  { emailRequired = true } = {},
): LeadFieldErrors & { isValid: boolean } {
  const errors = {
    name: validateLeadName(fields.name),
    email: validateLeadEmail(fields.email, { required: emailRequired }),
    phone: validateLeadPhone(fields.phone),
  };
  return { ...errors, isValid: !errors.name && !errors.email && !errors.phone };
}

/** "9811022233" → "+91 98110 22233" for display. */
export function formatIndianPhone(phone: string): string {
  const digits = normalizeIndianPhone(phone);
  return digits.length === 10 ? `+91 ${digits.slice(0, 5)} ${digits.slice(5)}` : phone;
}

/** "9811022233" → "+91 ••••• •2233" (website maskPhone, shown on the OTP step). */
export function maskIndianPhone(phone: string): string {
  const digits = normalizeIndianPhone(phone);
  return digits.length === 10 ? `+91 ••••• •${digits.slice(6)}` : phone;
}
