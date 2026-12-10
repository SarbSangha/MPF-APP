import { AccessibilityInfo, ScrollView } from 'react-native';

import projectListingPage from '@/api/__fixtures__/project-listing-page.json';
import { ApiError } from '@/api/errors';
import { projectSummarySchema } from '@/api/schemas/project';
import { fireEvent, renderWithProviders, screen, waitFor } from '@/test-utils/render';

import { Badge, ReraBadge } from '../Badge';
import { Button } from '../Button';
import { Chip } from '../Chip';
import { EmptyState } from '../EmptyState';
import { ErrorState } from '../ErrorState';
import { Input } from '../Input';
import { PriceTag } from '../PriceTag';
import { ProjectCard } from '../ProjectCard';
import { LoopCarousel } from '../LoopCarousel';
import { Marquee } from '../Marquee';
import { OwnerListingCard } from '../OwnerListingCard';
import { QuoteMark } from '../QuoteMark';
import { SearchHeader } from '../SearchHeader';
import { TopPickCard } from '../TopPickCard';

const project = projectSummarySchema.parse(projectListingPage.projects[0]);

describe('Button', () => {
  it('is an accessible button that fires onPress', () => {
    const onPress = jest.fn();
    renderWithProviders(<Button label="Enquire" variant="accent" onPress={onPress} />);
    fireEvent.press(screen.getByRole('button', { name: 'Enquire' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('does not fire when disabled or loading, and reports its state', () => {
    const onPress = jest.fn();
    const { rerender } = renderWithProviders(<Button label="Send" disabled onPress={onPress} />);
    fireEvent.press(screen.getByRole('button', { name: 'Send' }));
    expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled();

    rerender(<Button label="Send" loading onPress={onPress} />);
    expect(screen.getByRole('button', { name: 'Send' })).toBeBusy();
    expect(onPress).not.toHaveBeenCalled();
  });
});

describe('Badge', () => {
  it('shows status as text, not colour alone', () => {
    renderWithProviders(<Badge label="New Launch" kind="newLaunch" />);
    expect(screen.getByLabelText('New Launch')).toBeOnTheScreen();
  });

  it('RERA badge reads the number and admits when it is missing', () => {
    const { rerender } = renderWithProviders(<ReraBadge reraNo="UPRERAPRJ677887/10/2024" />);
    expect(
      screen.getByLabelText('RERA registered, number UPRERAPRJ677887/10/2024'),
    ).toBeOnTheScreen();
    rerender(<ReraBadge reraNo={null} />);
    expect(screen.getByText('RERA: not available')).toBeOnTheScreen();
  });

  it('the RERA number on project detail wraps instead of being cut; other badges stay one line', () => {
    const { rerender } = renderWithProviders(
      <ReraBadge reraNo="UPRERAPRJ677887/10/2024" showNumber />,
    );
    expect(screen.getByText('RERA: UPRERAPRJ677887/10/2024').props.numberOfLines).toBeUndefined();
    rerender(<Badge label="Under Construction" kind="underConstruction" />);
    expect(screen.getByText('Under Construction').props.numberOfLines).toBe(1);
  });
});

describe('PriceTag', () => {
  it('shows ₹ L* / ₹ Cr* and reads the price in words', () => {
    renderWithProviders(<PriceTag price="1.88" label="Starting price" />);
    expect(screen.getByText('₹ 1.88 Cr*')).toBeOnTheScreen();
    expect(screen.getByLabelText('Starting price, 1.88 crore rupees')).toBeOnTheScreen();
  });

  it('never leaves the price blank', () => {
    renderWithProviders(<PriceTag price="Price on request" />);
    expect(screen.getByText('Price on Request')).toBeOnTheScreen();
  });

  it('sets "Price on Request" as text that may wrap, so narrow cards don’t cut it off', () => {
    const { rerender } = renderWithProviders(<PriceTag price="Price on request" />);
    expect(screen.getByText('Price on Request').props.numberOfLines).toBe(2);
    rerender(<PriceTag price="1.88" />);
    expect(screen.getByText('₹ 1.88 Cr*').props.numberOfLines).toBe(1);
    // The project hero's large price keeps its own font and one line
    rerender(<PriceTag price="Price on request" size="lg" />);
    expect(screen.getByText('Price on Request').props.numberOfLines).toBe(1);
  });
});

describe('Chip', () => {
  it('filter chips toggle and announce their state', () => {
    const onPress = jest.fn();
    renderWithProviders(<Chip label="3 BHK" selected onPress={onPress} />);
    const chip = screen.getByRole('togglebutton', { name: '3 BHK' });
    // RNTL's toBeChecked() rejects toggle buttons; read the state the screen reader gets
    expect(chip.props.accessibilityState).toEqual({ checked: true });
    fireEvent.press(chip);
    expect(onPress).toHaveBeenCalled();
  });

  it('dropdown chips are buttons, not toggles', () => {
    const onPress = jest.fn();
    renderWithProviders(
      <Chip
        dropdown
        label="1 – 3 Cr"
        selected
        accessibilityLabel="Budget: 1 – 3 Cr"
        onPress={onPress}
      />,
    );
    fireEvent.press(screen.getByRole('button', { name: 'Budget: 1 – 3 Cr' }));
    expect(onPress).toHaveBeenCalled();
    expect(screen.queryByRole('togglebutton')).toBeNull();
  });

  it('removable chips say what they remove', () => {
    const onRemove = jest.fn();
    renderWithProviders(<Chip label="Noida" onRemove={onRemove} />);
    fireEvent.press(screen.getByRole('button', { name: 'Remove filter Noida' }));
    expect(onRemove).toHaveBeenCalled();
  });
});

describe('Marquee', () => {
  function renderMarquee() {
    const onPress = jest.fn();
    renderWithProviders(
      <Marquee
        data={['ACE', 'M3M']}
        keyExtractor={(name) => name}
        accessibilityLabel="Developers"
        renderItem={(name) => <Chip label={name} onPress={() => onPress(name)} />}
        testID="m"
      />,
    );
    return { onPress };
  }

  it('moving: items twice for the loop, read once; a pause button; items stay tappable', () => {
    const { onPress } = renderMarquee();
    // The second copy is hidden from screen readers
    expect(screen.getAllByRole('button', { name: 'ACE' })).toHaveLength(1);
    expect(screen.getAllByText('ACE', { includeHiddenElements: true })).toHaveLength(2);
    fireEvent.press(screen.getByRole('button', { name: 'Pause scrolling' }));
    expect(screen.getByRole('button', { name: 'Resume scrolling' })).toBeOnTheScreen();
    fireEvent.press(screen.getByRole('button', { name: 'M3M' }));
    expect(onPress).toHaveBeenCalledWith('M3M');
  });

  it('with a screen reader on (or Reduce motion): a plain row, once, no pause button', async () => {
    const reader = jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValue(true);
    renderMarquee();
    await waitFor(() =>
      expect(screen.getAllByText('ACE', { includeHiddenElements: true })).toHaveLength(1),
    );
    expect(screen.queryByRole('button', { name: /scrolling/ })).toBeNull();
    reader.mockRestore();
  });

  it('wave: items still render twice and stay tappable; still mode has no wave', async () => {
    const onPress = jest.fn();
    const ui = (
      <Marquee
        data={['Goa', 'Pune']}
        keyExtractor={(name) => name}
        accessibilityLabel="Cities"
        wave={10}
        renderItem={(name) => <Chip label={name} onPress={() => onPress(name)} />}
      />
    );
    const reader = jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValue(false);
    const view = renderWithProviders(ui);
    expect(screen.getAllByText('Goa', { includeHiddenElements: true })).toHaveLength(2);
    fireEvent.press(screen.getByRole('button', { name: 'Pune' }));
    expect(onPress).toHaveBeenCalledWith('Pune');
    view.unmount();
    reader.mockResolvedValue(true);
    renderWithProviders(ui);
    await waitFor(() =>
      expect(screen.getAllByText('Goa', { includeHiddenElements: true })).toHaveLength(1),
    );
    reader.mockRestore();
  });
});

describe('SearchHeader', () => {
  it('the box opens search and shows the query; actions and back are labelled', () => {
    const onSearchPress = jest.fn();
    const onBack = jest.fn();
    const onSaved = jest.fn();
    renderWithProviders(
      <SearchHeader
        placeholder="Search projects"
        query="godrej"
        onSearchPress={onSearchPress}
        onBack={onBack}
        actions={[{ icon: 'heart-outline', accessibilityLabel: 'Saved', onPress: onSaved }]}
      />,
    );
    expect(screen.getByText('godrej')).toBeOnTheScreen();
    fireEvent.press(screen.getByRole('search', { name: 'Search projects: godrej' }));
    fireEvent.press(screen.getByRole('button', { name: 'Back' }));
    fireEvent.press(screen.getByRole('button', { name: 'Saved' }));
    expect(onSearchPress).toHaveBeenCalled();
    expect(onBack).toHaveBeenCalled();
    expect(onSaved).toHaveBeenCalled();
  });
});

describe('Input', () => {
  it('has a visible label and announces errors', () => {
    renderWithProviders(
      <Input
        label="Phone number"
        prefix="+91"
        error="Enter a 10-digit number"
        keyboardType="phone-pad"
      />,
    );
    expect(screen.getByText('Phone number')).toBeOnTheScreen();
    expect(screen.getByLabelText('Phone number, +91')).toBeOnTheScreen();
    expect(screen.getByText('Enter a 10-digit number')).toBeOnTheScreen();
  });
});

describe('ErrorState', () => {
  it('explains a network error and retries', () => {
    const onRetry = jest.fn();
    renderWithProviders(
      <ErrorState
        error={new ApiError({ kind: 'network', path: 'p', message: 'x' })}
        onRetry={onRetry}
      />,
    );
    expect(screen.getByText(/No internet connection/)).toBeOnTheScreen();
    fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalled();
  });

  it('does not offer a retry for something that does not exist', () => {
    renderWithProviders(
      <ErrorState
        error={new ApiError({ kind: 'not-found', path: 'p', message: 'x' })}
        onRetry={jest.fn()}
      />,
    );
    expect(screen.getByText(/couldn’t find/)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
  });
});

describe('EmptyState', () => {
  it('offers the next step', () => {
    const onAction = jest.fn();
    renderWithProviders(
      <EmptyState title="No projects match" actionLabel="Clear filters" onAction={onAction} />,
    );
    fireEvent.press(screen.getByRole('button', { name: 'Clear filters' }));
    expect(onAction).toHaveBeenCalled();
  });
});

describe('ProjectCard', () => {
  it('is one touch target with a full spoken summary', () => {
    const onPress = jest.fn();
    renderWithProviders(<ProjectCard project={project} onPress={onPress} />);
    const card = screen.getByRole('button', { name: new RegExp(`^${project.projectName}\\.`) });
    expect(card.props.accessibilityLabel).toContain('crore rupees');
    fireEvent.press(card);
    expect(onPress).toHaveBeenCalled();
  });

  it('has a separate save button only when saving is available', () => {
    const onToggleSave = jest.fn();
    const { rerender } = renderWithProviders(<ProjectCard project={project} onPress={jest.fn()} />);
    expect(screen.queryByRole('button', { name: 'Save project' })).toBeNull();

    rerender(<ProjectCard project={project} onPress={jest.fn()} onToggleSave={onToggleSave} />);
    fireEvent.press(screen.getByRole('button', { name: 'Save project' }));
    expect(onToggleSave).toHaveBeenCalled();
  });

  it('fills its row’s height in carousels, so cards line up', () => {
    const { rerender } = renderWithProviders(
      <ProjectCard project={project} onPress={jest.fn()} testID="card" />,
    );
    expect(screen.getByTestId('card')).not.toHaveStyle({ flex: 1 });
    rerender(<ProjectCard project={project} onPress={jest.fn()} testID="card" fill />);
    expect(screen.getByTestId('card')).toHaveStyle({ flex: 1 });
  });

  it('shows the website card’s facts: place, price onwards, builder, configuration, type', () => {
    // Fixture: 24 Wall Street, Pimpri Chinchwad, Pune · ₹ 1.31 Cr · Geeta Builders · Offices, Shops
    renderWithProviders(<ProjectCard project={project} onPress={jest.fn()} />);
    expect(screen.getByText('Pimpri Chinchwad, Pune')).toBeOnTheScreen();
    expect(screen.getByText('Onwards')).toBeOnTheScreen();
    expect(screen.getByText('By Geeta Builders')).toBeOnTheScreen();
    expect(screen.getByText('Offices, Shops')).toBeOnTheScreen();
    expect(screen.getByText('Commercial')).toBeOnTheScreen();
    expect(screen.getByText('View details')).toBeOnTheScreen();
    expect(screen.getByRole('button').props.accessibilityLabel).toContain('onwards');
  });

  it('no "Onwards" when the price is on request', () => {
    renderWithProviders(
      <ProjectCard
        project={{ ...project, projectPrice: 'Price on Request' }}
        onPress={jest.fn()}
      />,
    );
    expect(screen.getByText('Price on Request')).toBeOnTheScreen();
    expect(screen.queryByText('Onwards')).toBeNull();
  });

  it('renders in dark mode', () => {
    renderWithProviders(<ProjectCard project={project} onPress={jest.fn()} />, { scheme: 'dark' });
    expect(screen.getByText(project.projectName)).toBeOnTheScreen();
  });
});

describe('Checkbox', () => {
  it('toggles, announces its state and shows an error', () => {
    const { Checkbox } = jest.requireActual<typeof import('../Checkbox')>('../Checkbox');
    const onChange = jest.fn();
    const { rerender } = renderWithProviders(
      <Checkbox
        checked={false}
        onChange={onChange}
        label="I agree"
        accessibilityLabel="I agree"
        error="Required"
      />,
    );
    const box = screen.getByRole('checkbox', { name: 'I agree' });
    expect(box).not.toBeChecked();
    expect(screen.getByText('Required')).toBeOnTheScreen();
    fireEvent.press(box);
    expect(onChange).toHaveBeenCalledWith(true);
    rerender(<Checkbox checked onChange={onChange} label="I agree" accessibilityLabel="I agree" />);
    expect(screen.getByRole('checkbox', { name: 'I agree' })).toBeChecked();
  });
});

describe('OtpInput', () => {
  it('one accessible field; keeps digits only, up to the length; boxes show the code', () => {
    const { OtpInput } = jest.requireActual<typeof import('../OtpInput')>('../OtpInput');
    const onChange = jest.fn();
    const { rerender } = renderWithProviders(
      <OtpInput
        value=""
        onChange={onChange}
        length={4}
        accessibilityLabel="Verification code, 4 digits"
        testID="otp"
      />,
    );
    const field = screen.getByLabelText('Verification code, 4 digits');
    expect(field.props.autoComplete).toBe('sms-otp');
    expect(field.props.textContentType).toBe('oneTimeCode');
    fireEvent.changeText(field, '24-6 89');
    expect(onChange).toHaveBeenCalledWith('2468');
    rerender(
      <OtpInput
        value="24"
        onChange={onChange}
        length={4}
        accessibilityLabel="Verification code, 4 digits"
      />,
    );
    // Boxes are hidden from screen readers; the field above speaks for them
    expect(screen.getByText('2', { includeHiddenElements: true })).toBeOnTheScreen();
    expect(screen.getByText('4', { includeHiddenElements: true })).toBeOnTheScreen();
  });
});

describe('ProjectMiniCard', () => {
  it('tile: the website card in small — status, locality, builder, price onwards', () => {
    const { ProjectMiniCard } =
      jest.requireActual<typeof import('../ProjectMiniCard')>('../ProjectMiniCard');
    renderWithProviders(
      <ProjectMiniCard
        layout="tile"
        name="4S The Aurrum"
        image={null}
        locality="Sector 59, Gurugram"
        price="5.11"
        builder="4S Developers"
        status="under-construction"
        onPress={jest.fn()}
      />,
    );
    expect(screen.getByText('Under Construction')).toBeOnTheScreen();
    expect(screen.getByText('Sector 59, Gurugram')).toBeOnTheScreen();
    expect(screen.getByText('By 4S Developers')).toBeOnTheScreen();
    expect(screen.getByText('Onwards')).toBeOnTheScreen();
    expect(screen.getByText('View details')).toBeOnTheScreen();
  });

  it('tile: projects stored before builder and status existed still render', () => {
    const { ProjectMiniCard } =
      jest.requireActual<typeof import('../ProjectMiniCard')>('../ProjectMiniCard');
    renderWithProviders(
      <ProjectMiniCard layout="tile" name="Old" image={null} price={null} onPress={jest.fn()} />,
    );
    expect(screen.getByText('Price on Request')).toBeOnTheScreen();
    expect(screen.queryByText(/^By /)).toBeNull();
    expect(screen.queryByText('Onwards')).toBeNull();
  });

  it('opens the project, reads name and locality, and has a separate action button', () => {
    const { ProjectMiniCard } =
      jest.requireActual<typeof import('../ProjectMiniCard')>('../ProjectMiniCard');
    const onPress = jest.fn();
    const onRemove = jest.fn();
    renderWithProviders(
      <ProjectMiniCard
        name="ACE Hanei"
        image={null}
        locality="Sector 12"
        price={null}
        onPress={onPress}
        action={{
          icon: 'heart',
          accessibilityLabel: 'Remove ACE Hanei from saved',
          onPress: onRemove,
        }}
      />,
    );
    fireEvent.press(screen.getByRole('link', { name: /^ACE Hanei\. Sector 12\./ }));
    fireEvent.press(screen.getByRole('button', { name: 'Remove ACE Hanei from saved' }));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(onRemove).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Price on Request')).toBeOnTheScreen();
  });
});

describe('LoopCarousel', () => {
  const ui = (data: string[]) => (
    <LoopCarousel
      data={data}
      keyExtractor={(name) => name}
      itemWidth={100}
      accessibilityLabel="Stories"
      renderItem={(name) => <Chip label={name} />}
      testID="loop"
    />
  );

  it('swiped by hand with no end: three copies to loop through, read once, no auto-scroll', () => {
    renderWithProviders(ui(['A', 'B']));
    expect(screen.getAllByText('A', { includeHiddenElements: true })).toHaveLength(3);
    expect(screen.getAllByText('A')).toHaveLength(1);
    expect(screen.queryByRole('button', { name: /scrolling/ })).toBeNull();
    // Starts on the middle copy, so the reader can swipe back from the first item too
    expect(screen.getByTestId('loop').props.contentOffset).toEqual({ x: 2 * (100 + 12), y: 0 });
  });

  it('a swipe that settles on an outer copy jumps to the same item in the middle copy', () => {
    const scrollTo = jest.spyOn(ScrollView.prototype, 'scrollTo').mockImplementation(() => {});
    renderWithProviders(ui(['A', 'B']));
    const row = screen.getByTestId('loop');
    fireEvent(row, 'momentumScrollEnd', { nativeEvent: { contentOffset: { x: 0, y: 0 } } });
    expect(scrollTo).toHaveBeenLastCalledWith({ x: 224, animated: false });
    fireEvent(row, 'momentumScrollEnd', { nativeEvent: { contentOffset: { x: 448, y: 0 } } });
    expect(scrollTo).toHaveBeenLastCalledWith({ x: 224, animated: false });
    scrollTo.mockRestore();
  });

  it('one item: no copies, nothing to loop', () => {
    renderWithProviders(ui(['A']));
    expect(screen.getAllByText('A', { includeHiddenElements: true })).toHaveLength(1);
  });
});

describe('TopPickCard', () => {
  const editorial = {
    tagline: 'Grade-A workspaces on the Noida Expressway',
    possession: 'Dec 2027*',
    usps: [{ icon: 'leaf-outline' as const, title: 'Landscaped', note: 'Open Decks' }],
  };

  it('the website spotlight: developer, name, facts, location, tagline, highlights; one target', () => {
    const onPress = jest.fn();
    renderWithProviders(
      <TopPickCard project={project} editorial={editorial} onPress={onPress} testID="pick" />,
    );
    expect(screen.getByText(project.projectName)).toBeOnTheScreen();
    expect(screen.getByText('Grade-A workspaces on the Noida Expressway')).toBeOnTheScreen();
    expect(screen.getByText('Landscaped Open Decks')).toBeOnTheScreen();
    expect(screen.getByText('Dec 2027*')).toBeOnTheScreen();
    const card = screen.getByTestId('pick');
    expect(card.props.accessibilityLabel).toMatch(/^Top pick: /);
    expect(card.props.accessibilityLabel).toContain('Grade-A workspaces');
    fireEvent.press(card);
    expect(onPress).toHaveBeenCalled();
  });

  it('a pick with no hand-written copy still shows, without those parts', () => {
    renderWithProviders(<TopPickCard project={project} onPress={jest.fn()} />);
    expect(screen.getByText(project.projectName)).toBeOnTheScreen();
    expect(screen.queryByText('Possession')).toBeNull();
  });
});

describe('QuoteMark', () => {
  it('is decorative: hidden from screen readers, in the theme colour', () => {
    renderWithProviders(<QuoteMark />, { scheme: 'dark' });
    expect(screen.queryByRole('image')).toBeNull();
  });
});

describe('OwnerListingCard', () => {
  it('one target with the whole card read out; "Price on Request" when there is no price', () => {
    const onPress = jest.fn();
    renderWithProviders(
      <OwnerListingCard
        title="2 BHK Apartment"
        image={null}
        price={null}
        priceOnRequest="Price on Request"
        place="Sector 16, Noida"
        facts={['2 BHK', '2 baths', '1,035 sq ft']}
        tag="By owner"
        onPress={onPress}
        testID="owner"
      />,
    );
    expect(screen.getByText('Price on Request')).toBeOnTheScreen();
    expect(screen.getByText('2 BHK · 2 baths · 1,035 sq ft')).toBeOnTheScreen();
    expect(screen.getByTestId('owner').props.accessibilityLabel).toBe(
      '2 BHK Apartment. Price on Request. Sector 16, Noida. 2 BHK. 2 baths. 1,035 sq ft. By owner',
    );
    fireEvent.press(screen.getByTestId('owner'));
    expect(onPress).toHaveBeenCalled();
  });
});
