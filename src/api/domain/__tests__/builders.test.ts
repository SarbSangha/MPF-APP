import { builderDirectory, builderInitials } from '../builders';

const list = [
  { id: 1, builderName: ' Aigin Group', slugUrl: '-aigin-group' },
  { id: 2, builderName: 'ACE', slugUrl: 'ace' },
  { id: 3, builderName: '3C Developer', slugUrl: '3c-developer' },
  { id: 4, builderName: 'm3m', slugUrl: 'm3m' },
  { id: 5, builderName: 'Eldeco', slugUrl: 'eldeco' },
  { id: 6, builderName: '  ', slugUrl: 'blank' },
];

describe('builderDirectory', () => {
  it('groups A–Z (# last), trims names, keeps slugs as given, drops blanks', () => {
    expect(builderDirectory(list)).toEqual([
      {
        title: 'A',
        data: [
          { id: 2, name: 'ACE', slug: 'ace' },
          { id: 1, name: 'Aigin Group', slug: '-aigin-group' },
        ],
      },
      { title: 'E', data: [{ id: 5, name: 'Eldeco', slug: 'eldeco' }] },
      { title: 'M', data: [{ id: 4, name: 'm3m', slug: 'm3m' }] },
      { title: '#', data: [{ id: 3, name: '3C Developer', slug: '3c-developer' }] },
    ]);
  });

  it('searches names case-insensitively', () => {
    expect(builderDirectory(list, 'GROUP').flatMap((s) => s.data.map((b) => b.slug))).toEqual([
      '-aigin-group',
    ]);
    expect(builderDirectory(list, 'zzz')).toEqual([]);
  });

  it('initials for builders without a logo', () => {
    expect(builderInitials('Aigin Group')).toBe('AG');
    expect(builderInitials('Eldeco')).toBe('EL');
    expect(builderInitials('')).toBe('?');
  });
});
