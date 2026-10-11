import { configurationChips } from '../configurations';

describe('configurationChips', () => {
  it.each([
    ['2 BHK , 3 BHK , 4 BHK ', ['2 BHK', '3 BHK', '4 BHK']],
    ['3 BHK-3650 sq.ft, 4 BHK-4300 sq.ft', ['3 BHK', '4 BHK']],
    ['2 BHK-930 sq.ft, 3 BHK-1266 sq.ft, 3 BHK-1400 sq.ft', ['2 BHK', '3 BHK']],
    ['Shop, Office, Food Court', ['Shop', 'Office', 'Food Court']],
    ['5.5 BHK-7300 sq.ft', ['5.5 BHK']],
    ['', []],
    [null, []],
  ])('%p → %p', (raw, expected) => {
    expect(configurationChips(raw)).toEqual(expected);
  });

  it('limits the number of chips', () => {
    expect(configurationChips('1 BHK, 2 BHK, 3 BHK, 4 BHK, 5 BHK', 3)).toEqual([
      '1 BHK',
      '2 BHK',
      '3 BHK',
    ]);
  });
});
