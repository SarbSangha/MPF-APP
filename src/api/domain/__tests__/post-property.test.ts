import {
  acceptPhotos,
  EMPTY_LISTING,
  fieldVisibility,
  firstInvalidStep,
  listingPayload,
  listingTitle,
  makeCover,
  MAX_PHOTO_BYTES,
  MAX_PHOTOS,
  movePhoto,
  PHOTO_MAX_SIDE,
  photoRatioError,
  photoTargetSize,
  stepErrors,
  withTypeChange,
  type ListingForm,
  type ListingPhoto,
} from '../post-property';

const photo = (uri: string, width = 1600, height = 1200, size: number | null = null) => ({
  uri,
  width,
  height,
  size,
});

const DESCRIPTION =
  'Bright corner apartment with a park view, modular kitchen and two covered parking slots.';

const valid: ListingForm = {
  ...EMPTY_LISTING,
  listingType: 'Residential',
  subType: 'Apartment',
  status: 'Ready to Move',
  description: DESCRIPTION,
  projectName: 'ACE Golfshire',
  address: 'Tower B, Flat 1204',
  locality: 'Sector 150',
  city: 'Noida',
  pincode: '201310',
  carpetArea: '1250',
  bedrooms: '3',
  bathrooms: '2',
  totalPrice: '12500000',
  photos: [photo('file:///a.jpg')],
  contactName: 'Asha Rao',
  contactPhone: '9811022233',
  contactEmail: 'asha.rao@gmail.com',
  truthfulDeclaration: true,
  dpdpConsent: true,
};

describe('step 1: basic details', () => {
  it('needs type, sub-type, status and a 50–1200 character description', () => {
    expect(stepErrors(1, EMPTY_LISTING)).toEqual({
      listingType: 'Please select listing type',
      subType: 'Please select property sub-type',
      status: 'Please select property status',
      description: 'Description must be between 50 and 1200 characters',
    });
    expect(stepErrors(1, valid)).toEqual({});
    expect(stepErrors(1, { ...valid, description: 'x'.repeat(1201) }).description).toBeDefined();
    expect(stepErrors(1, { ...valid, description: 'x'.repeat(50) })).toEqual({});
  });

  it('a sub-type must belong to the listing type', () => {
    expect(stepErrors(1, { ...valid, subType: 'Office' }).subType).toBeDefined();
    expect(stepErrors(1, { ...valid, listingType: 'Commercial', subType: 'Office' })).toEqual({});
  });

  it('possession is required for residential under construction, except studios', () => {
    const building = { ...valid, status: 'Under-Construction' };
    expect(stepErrors(1, building)).toEqual({ possession: 'Possession date is required' });
    expect(stepErrors(1, { ...building, possession: 'Dec 2027' })).toEqual({});
    expect(stepErrors(1, { ...building, subType: 'Studio' })).toEqual({});
    expect(stepErrors(1, { ...building, listingType: 'Commercial', subType: 'Office' })).toEqual(
      {},
    );
  });
});

describe('step 2: location', () => {
  it('needs project, address, locality, city and a 6-digit PIN code', () => {
    expect(stepErrors(2, EMPTY_LISTING)).toEqual({
      projectName: 'Project/Building name is required',
      address: 'Address is required',
      locality: 'Locality is required',
      city: 'City is required',
      pincode: 'PIN code must be 6 digits',
    });
    expect(stepErrors(2, { ...valid, pincode: '20131' }).pincode).toBeDefined();
    expect(stepErrors(2, { ...valid, pincode: '20131a' }).pincode).toBeDefined();
    expect(stepErrors(2, valid)).toEqual({});
  });

  it('areas are optional but must be numbers when given', () => {
    expect(stepErrors(2, { ...valid, carpetArea: '' })).toEqual({});
    expect(stepErrors(2, { ...valid, carpetArea: '12 sq' }).carpetArea).toBeDefined();
    expect(stepErrors(2, { ...valid, carpetArea: '1250.5' })).toEqual({});
    // A hidden field is never validated
    expect(stepErrors(2, { ...valid, plotArea: 'abc' })).toEqual({});
  });
});

describe('step 3: property profile', () => {
  it('residential needs bedrooms and bathrooms; commercial only bathrooms', () => {
    expect(stepErrors(3, { ...valid, bedrooms: '', bathrooms: '' })).toEqual({
      bedrooms: 'Number of bedrooms is required',
      bathrooms: 'Number of bathrooms is required',
    });
    const office = { ...valid, listingType: 'Commercial', subType: 'Office', bedrooms: '' };
    expect(stepErrors(3, office)).toEqual({});
    expect(stepErrors(3, { ...office, bathrooms: '' })).toEqual({
      bathrooms: 'Number of bathrooms is required',
    });
  });

  it('a plot needs neither (the fields are hidden)', () => {
    expect(stepErrors(3, { ...valid, subType: 'Plot', bedrooms: '', bathrooms: '' })).toEqual({});
  });

  it('price and floors are optional but must be sensible', () => {
    expect(stepErrors(3, { ...valid, totalPrice: '' })).toEqual({});
    expect(stepErrors(3, { ...valid, totalPrice: '1.25 Cr' }).totalPrice).toBeDefined();
    expect(stepErrors(3, { ...valid, floor: '2.5' }).floor).toBeDefined();
    expect(stepErrors(3, { ...valid, floor: '14', totalFloors: '12' }).floor).toBe(
      'Floor can’t be higher than the total floors',
    );
    expect(stepErrors(3, { ...valid, floor: '12', totalFloors: '14' })).toEqual({});
  });
});

describe('step 4: photos', () => {
  it('needs at least one and at most 15', () => {
    expect(stepErrors(4, { ...valid, photos: [] })).toEqual({
      photos: 'At least one property image is required',
    });
    const many = Array.from({ length: MAX_PHOTOS + 1 }, (_, i) => photo(`file:///${i}.jpg`));
    expect(stepErrors(4, { ...valid, photos: many }).photos).toBe('You can add up to 15 photos');
    expect(stepErrors(4, { ...valid, photos: many.slice(0, MAX_PHOTOS) })).toEqual({});
  });

  it('applies the website’s aspect-ratio rule', () => {
    expect(photoRatioError(1600, 1200)).toBe('');
    expect(photoRatioError(1200, 1600)).toBe('');
    expect(photoRatioError(1000, 1000)).toBe('Image must be rectangular, not square');
    expect(photoRatioError(1000, 950)).toBe('Image must be rectangular, not square');
    expect(photoRatioError(1000, 900)).toBe('');
    expect(photoRatioError(3100, 1000)).toMatch(/too extreme/);
    expect(photoRatioError(1000, 3100)).toMatch(/too extreme/);
    expect(photoRatioError(3000, 1000)).toBe('');
    expect(photoRatioError(0, 0)).toMatch(/valid image/);
  });

  it('resizes to at most 1920 px on the longest side and never enlarges', () => {
    expect(photoTargetSize(4000, 3000)).toEqual({ width: PHOTO_MAX_SIDE, height: 1440 });
    expect(photoTargetSize(3000, 4000)).toEqual({ width: 1440, height: PHOTO_MAX_SIDE });
    expect(photoTargetSize(1600, 1200)).toEqual({ width: 1600, height: 1200 });
  });

  it('accepts picked photos up to the limit and says why others were left out', () => {
    const current = Array.from({ length: MAX_PHOTOS - 1 }, (_, i) => photo(`file:///c${i}.jpg`));
    const picked: ListingPhoto[] = [
      photo('file:///square.jpg', 1000, 1000),
      photo('file:///big.jpg', 1600, 1200, MAX_PHOTO_BYTES + 1),
      photo('file:///c0.jpg'),
      photo('file:///ok.jpg', 1600, 1200, MAX_PHOTO_BYTES),
      photo('file:///extra.jpg'),
    ];
    const { accepted, rejected } = acceptPhotos(current, picked);
    expect(accepted.map((item) => item.uri)).toEqual(['file:///ok.jpg']);
    expect(rejected.map((item) => item.reason)).toEqual([
      'Image must be rectangular, not square',
      'Image is larger than 5 MB',
      'This photo is already added',
      'You can add up to 15 photos',
    ]);
  });

  it('reorders: move earlier/later and set as cover', () => {
    expect(movePhoto(['a', 'b', 'c'], 1, -1)).toEqual(['b', 'a', 'c']);
    expect(movePhoto(['a', 'b', 'c'], 1, 1)).toEqual(['a', 'c', 'b']);
    expect(movePhoto(['a', 'b', 'c'], 0, -1)).toEqual(['a', 'b', 'c']);
    expect(movePhoto(['a', 'b', 'c'], 2, 1)).toEqual(['a', 'b', 'c']);
    expect(makeCover(['a', 'b', 'c'], 2)).toEqual(['c', 'a', 'b']);
    expect(makeCover(['a', 'b', 'c'], 0)).toEqual(['a', 'b', 'c']);
  });
});

describe('step 5: amenities and contact', () => {
  it('needs name, phone, email and both consents', () => {
    expect(stepErrors(5, EMPTY_LISTING)).toEqual({
      contactName: 'Contact name is required',
      contactPhone: 'Valid 10-digit phone number required',
      contactEmail: 'Valid email address required',
      truthfulDeclaration: 'You must confirm the information is truthful',
      dpdpConsent: 'You must consent to data processing',
    });
    expect(stepErrors(5, valid)).toEqual({});
    expect(stepErrors(5, { ...valid, contactPhone: '5811022233' }).contactPhone).toBeDefined();
  });
});

describe('the whole form', () => {
  it('finds the first step with a problem', () => {
    expect(firstInvalidStep(valid)).toBeNull();
    expect(firstInvalidStep({ ...valid, pincode: '' })).toBe(2);
    expect(firstInvalidStep({ ...valid, photos: [], dpdpConsent: false })).toBe(4);
    expect(firstInvalidStep(EMPTY_LISTING)).toBe(1);
  });

  it('shows fields by property type, as the website does', () => {
    const shows = (change: Partial<ListingForm>) => fieldVisibility({ ...valid, ...change });
    expect(shows({})).toMatchObject({
      bedrooms: true,
      balconies: true,
      furnished: true,
      superBuiltUpArea: true,
      plotArea: false,
      occupancy: true,
      possession: false,
      bookingAmount: false,
    });
    expect(shows({ subType: 'Plot' })).toMatchObject({
      bedrooms: false,
      bathrooms: false,
      carpetArea: false,
      plotArea: true,
      floor: false,
      pricePerSqFt: false,
    });
    expect(shows({ status: 'Under-Construction' })).toMatchObject({
      possession: true,
      bookingAmount: true,
      furnished: false,
      occupancy: false,
    });
    expect(shows({ listingType: 'Commercial', subType: 'Showroom' })).toMatchObject({
      bedrooms: false,
      bathrooms: true,
      facing: false,
      superBuiltUpArea: false,
    });
  });

  it('changing the type clears fields that no longer apply', () => {
    const filled = { ...valid, balconies: '2', furnished: 'Semi Furnished', facing: 'East' };
    const plot = withTypeChange(filled, { subType: 'Plot' });
    expect(plot).toMatchObject({ bedrooms: '', bathrooms: '', balconies: '', carpetArea: '' });
    const commercial = withTypeChange(filled, { listingType: 'Commercial' });
    expect(commercial).toMatchObject({ subType: '', bedrooms: '', facing: '', furnished: '' });
    const studio = withTypeChange({ ...valid, subType: 'Studio' }, { bedrooms: '1RK' });
    expect(studio.bedrooms).toBe('1RK');
    expect(withTypeChange(studio, { subType: 'Apartment' }).bedrooms).toBe('');
  });
});

describe('request body (website preparePropertyData)', () => {
  it('generates the website’s titles', () => {
    expect(listingTitle(valid)).toBe('3 BHK Apartment in Sector 150 Noida');
    expect(listingTitle({ ...valid, subType: 'Studio', bedrooms: '1RK' })).toBe(
      '1 RK Studio in Sector 150 Noida',
    );
    expect(
      listingTitle({ ...valid, listingType: 'Commercial', subType: 'Office', bedrooms: '' }),
    ).toBe('1250 sq ft Office in Sector 150 Noida');
    expect(listingTitle(EMPTY_LISTING)).toBe('Property Listing');
  });

  it('maps fields, converts numbers and submits for moderation', () => {
    const payload = listingPayload(
      { ...valid, floor: '12', totalFloors: '20', facing: 'East', amenityIds: [3, 7] },
      42,
    );
    expect(payload).toMatchObject({
      listingType: 'Residential',
      transaction: 'Sale',
      subType: 'Apartment',
      title: '3 BHK Apartment in Sector 150 Noida',
      pinCode: '201310',
      carpetArea: 1250,
      builtUpArea: null,
      totalPrice: 12500000,
      floorNo: 12,
      totalFloors: 20,
      facing: 'East',
      unitFacing: 'East',
      bedrooms: 3,
      bathrooms: 2,
      balconies: null,
      amenityIds: [3, 7],
      contactPreference: 'Phone',
      contactPhone: '9811022233',
      cityId: 42,
      approvalStatus: 'PENDING',
      isUserSubmitted: true,
      truthfulDeclaration: true,
      dpdpConsent: true,
    });
  });

  it('commercial listings send no bedrooms, balconies or facing; 1 RK is one bedroom', () => {
    const office = listingPayload(
      { ...valid, listingType: 'Commercial', subType: 'Office', facing: 'East', balconies: '1' },
      null,
    );
    expect(office).toMatchObject({ bedrooms: null, balconies: null, facing: null, cityId: null });
    expect(listingPayload({ ...valid, subType: 'Studio', bedrooms: '1RK' }, null).bedrooms).toBe(1);
  });
});
