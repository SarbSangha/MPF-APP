import cityDetail from '../__fixtures__/city-detail.json';
import projectDetail from '../__fixtures__/project-detail.json';
import projectListingPage from '../__fixtures__/project-listing-page.json';
import { api } from '../client';
import { getCityDetail } from '../endpoints/catalog';
import { getProjectDetail, getProjectListing, toListingQuery } from '../endpoints/projects';
import { ApiError } from '../errors';
import { imageUrl } from '../images';

jest.mock('../client', () => ({ api: { get: jest.fn() } }));
const get = api.get as jest.Mock;

beforeEach(() => get.mockReset());

describe('toListingQuery', () => {
  it('sends the city NAME the API matches on (slugs return 0 for multi-word cities)', () => {
    expect(toListingQuery({ city: 'greater-noida' }).city).toBe('Greater Noida');
    expect(toListingQuery({ city: 'noida-extension' }).city).toBe('Noida extension');
    expect(toListingQuery({ city: 'north-goa' }).city).toBe('North Goa');
    expect(toListingQuery({ city: 'gurgaon' }).city).toBe('Gurugram');
  });

  it('maps app filters to the API parameters', () => {
    expect(
      toListingQuery({
        city: 'gurgaon',
        budget: '1-3cr',
        status: 'new-launch',
        bhkType: '3 BHK',
        tab: 'residential',
        sort: 'price-low',
        q: '  ace ',
      }),
    ).toEqual({
      page: 1,
      limit: 20,
      tab: 'residential',
      city: 'Gurugram',
      budget: '1-3 Cr*',
      bhkType: '3 BHK',
      configType: undefined,
      projectStatus: 'New Launched',
      quick: undefined,
      sort: 'price-low',
      q: 'ace',
      suggest: undefined,
      slug: undefined,
    });
  });

  it('omits defaults the API does not need', () => {
    const query = toListingQuery({ tab: 'all', sort: 'relevance', q: '   ' });
    expect(query.tab).toBeUndefined();
    expect(query.sort).toBeUndefined();
    expect(query.q).toBeUndefined();
  });
});

describe('getProjectListing', () => {
  it('drops hidden projects even if the server returns them', async () => {
    const page = structuredClone(projectListingPage);
    page.projects[0]!.slugURL = 'ashiana-amarah';
    get.mockResolvedValue(page);
    const result = await getProjectListing({ city: 'noida' });
    expect(result.projects.map((p) => p.slugURL)).not.toContain('ashiana-amarah');
  });
});

describe('getProjectDetail', () => {
  it('returns the project', async () => {
    get.mockResolvedValue(projectDetail);
    await expect(getProjectDetail('ace-hanei')).resolves.toMatchObject({
      projectName: 'ACE Hanei',
    });
  });

  it('treats the backend 400 for unknown slugs as not-found', async () => {
    get.mockRejectedValue(
      new ApiError({ kind: 'http', status: 400, path: 'projects/get/x', message: 'bad' }),
    );
    await expect(getProjectDetail('x')).rejects.toMatchObject({ kind: 'not-found' });
  });

  it('never requests a hidden project', async () => {
    await expect(getProjectDetail('ashiana-anmol')).rejects.toMatchObject({ kind: 'not-found' });
    expect(get).not.toHaveBeenCalled();
  });

  it('passes other errors through', async () => {
    get.mockRejectedValue(new ApiError({ kind: 'network', path: 'p', message: 'offline' }));
    await expect(getProjectDetail('ace-hanei')).rejects.toMatchObject({ kind: 'network' });
  });
});

describe('getCityDetail', () => {
  const [first, second] = cityDetail.projectList;
  const cityWith = (projectList: unknown[]) => ({ ...cityDetail, projectList });

  it('fetches the canonical slug only, for cities without legacy aliases', async () => {
    get.mockResolvedValue(cityWith([first]));
    const city = await getCityDetail('noida');
    expect(get.mock.calls.map((call) => call[0])).toEqual(['city/get/noida']);
    expect(city.projectList).toHaveLength(1);
  });

  it('merges legacy alias projects (Delhi + Dwarka), without duplicates', async () => {
    get.mockImplementation(async (path: string) =>
      path === 'city/get/delhi' ? cityWith([first]) : cityWith([first, second]),
    );
    const city = await getCityDetail('dwarka');
    expect(get.mock.calls.map((call) => call[0])).toEqual(['city/get/delhi', 'city/get/dwarka']);
    expect(city.projectList.map((p) => p.id)).toEqual([first!.id, second!.id]);
  });

  it('a failing legacy fetch only loses its extra rows', async () => {
    get.mockImplementation(async (path: string) => {
      if (path === 'city/get/dwarka') throw new Error('down');
      return cityWith([first]);
    });
    expect((await getCityDetail('delhi')).projectList).toHaveLength(1);
  });
});

describe('imageUrl', () => {
  const base = 'https://apis.mypropertyfact.in/api/v1/get/images/';

  it('builds project, builder and blog URLs', () => {
    expect(imageUrl({ type: 'project', projectSlug: 'ace-hanei', file: 'a b.jpg' })).toBe(
      `${base}properties/ace-hanei/a%20b.jpg`,
    );
    expect(imageUrl({ type: 'builder', builderSlug: 'ace', file: 'logo.png' })).toBe(
      `${base}builders/ace/logo.png`,
    );
    expect(imageUrl({ type: 'blog', file: 'post.jpeg' })).toBe(`${base}blog/post.jpeg`);
  });

  it('passes absolute URLs through and resolves website paths', () => {
    expect(imageUrl({ type: 'blog', file: 'https://cdn.x/y.jpg' })).toBe('https://cdn.x/y.jpg');
    expect(imageUrl({ type: 'blog', file: '/static/no_image.png' })).toBe(
      'https://www.mypropertyfact.in/static/no_image.png',
    );
  });

  it('returns null without a filename', () => {
    expect(imageUrl({ type: 'city', file: null })).toBeNull();
    expect(imageUrl({ type: 'city', file: '  ' })).toBeNull();
  });

  it('does not add a width until the API can resize', () => {
    expect(imageUrl({ type: 'blog', file: 'p.jpg' }, { width: 300 })).toBe(`${base}blog/p.jpg`);
  });
});
