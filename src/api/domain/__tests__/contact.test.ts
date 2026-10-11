import {
  projectCallNumber,
  projectWebUrl,
  projectWhatsAppMessage,
  toIndianE164,
  whatsAppUrl,
} from '../contact';

const SALES = '+918920024793';

describe('call number', () => {
  it.each([
    ['8920024793', '+918920024793'],
    ['+91 89200-24793', '+918920024793'],
    ['918920024793', '+918920024793'],
    ['08920024793', '+918920024793'],
    ['1234567890', null], // not an Indian mobile/IVR pattern
    ['12345', null],
    ['call us', null],
    ['', null],
    [null, null],
  ])('%s → %s', (raw, e164) => {
    expect(toIndianE164(raw)).toBe(e164);
  });

  it('uses ivrNo, else the sales line', () => {
    expect(projectCallNumber('9811122233', SALES)).toBe('+919811122233');
    expect(projectCallNumber(null, SALES)).toBe(SALES);
    expect(projectCallNumber('N/A', SALES)).toBe(SALES);
  });
});

describe('WhatsApp (website message, word for word)', () => {
  it('builds the project link and message', () => {
    const url = projectWebUrl('https://www.mypropertyfact.in/', '/ace-hanei');
    expect(url).toBe('https://www.mypropertyfact.in/ace-hanei');
    expect(projectWhatsAppMessage('ACE Hanei', url)).toBe(
      "Hi, I'm interested in ACE Hanei and would like expert property advice. Project link: https://www.mypropertyfact.in/ace-hanei",
    );
    expect(projectWhatsAppMessage('  ', url)).toMatch(/^Hi, I'm interested in a project and/);
  });

  it('encodes the message for wa.me', () => {
    expect(whatsAppUrl('+918920024793', "Hi & bye's")).toBe(
      "https://wa.me/918920024793?text=Hi%20%26%20bye's",
    );
  });
});
