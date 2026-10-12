import {
  formatIndianPhone,
  maskIndianPhone,
  normalizeIndianPhone,
  validateLeadEmail,
  validateLeadFields,
  validateLeadName,
  validateLeadPhone,
} from '../lead-validation';

describe('phone (website validateLeadPhone)', () => {
  it.each([
    ['9811022233', ''],
    ['+91 98110 22233', ''],
    ['+91-98110-22233', ''],
    ['098110 22233', ''],
    ['', 'Phone number is required'],
    ['98110', 'Phone number must be exactly 10 digits (after country code)'],
    ['5811022233', 'Phone number must start with 6, 7, 8, or 9'],
    ['9999999999', 'Please enter a valid phone number'],
    ['9876543210', 'Please enter a valid phone number'], // blocked fake
    ['6789012345', 'Please enter a valid phone number'], // sequential
  ])('%s → %s', (phone, message) => {
    expect(validateLeadPhone(phone)).toBe(message);
  });

  it('normalises, formats and masks', () => {
    expect(normalizeIndianPhone('+91 98110-22233')).toBe('9811022233');
    expect(formatIndianPhone('9811022233')).toBe('+91 98110 22233');
    expect(maskIndianPhone('9811022233')).toBe('+91 ••••• •2233');
  });
});

describe('name (website validateLeadName)', () => {
  it.each([
    ['Ravi Kumar', ''],
    ["D'Souza-Mehta", ''],
    ['', 'Name is required'],
    ['R', 'Name must be at least 2 characters'],
    ['Ravi2', 'Name can only contain letters, spaces, hyphens, and apostrophes'],
    ['Test User', 'Please enter a valid name'],
    ['ravi test', 'Please enter a valid name'],
    ['aaaa', 'Please enter a valid name'],
  ])('%s → %s', (name, message) => {
    expect(validateLeadName(name)).toBe(message);
  });
});

describe('email (website validateLeadEmail)', () => {
  it.each([
    ['ravi.kumar@gmail.com', ''],
    ['', 'Email is required'],
    ['ravi@', 'Please enter a valid email address'],
    ['test@gmail.com', 'Please enter a valid email address'],
    ['test12@gmail.com', 'Please enter a valid email address'],
    ['ravi@mailinator.com', 'Please enter a valid email address'],
    ['ravi+dummy@gmail.com', ''],
  ])('%s → %s', (email, message) => {
    expect(validateLeadEmail(email)).toBe(message);
  });

  it('optional email (setting) accepts empty but still checks a typed one', () => {
    expect(validateLeadEmail('', { required: false })).toBe('');
    expect(validateLeadEmail('nope', { required: false })).toBe(
      'Please enter a valid email address',
    );
  });

  it('validates all fields together', () => {
    expect(
      validateLeadFields({ name: 'Ravi', email: 'ravi@gmail.com', phone: '9811022233' }).isValid,
    ).toBe(true);
    expect(
      validateLeadFields({ name: 'Ravi', email: '', phone: '9811022233' }, { emailRequired: false })
        .isValid,
    ).toBe(true);
  });
});
