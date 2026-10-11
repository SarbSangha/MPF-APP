import projectListingPage from '@/api/__fixtures__/project-listing-page.json';
import { ApiError } from '@/api/errors';
import { projectSummarySchema } from '@/api/schemas/project';
import { fireEvent, renderWithProviders, screen } from '@/test-utils/render';

import { Badge, ReraBadge } from '../Badge';
import { Button } from '../Button';
import { Chip } from '../Chip';
import { EmptyState } from '../EmptyState';
import { ErrorState } from '../ErrorState';
import { Input } from '../Input';
import { PriceTag } from '../PriceTag';
import { ProjectCard } from '../ProjectCard';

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
});

describe('PriceTag', () => {
  it('shows ₹ L / ₹ Cr and reads the price in words', () => {
    renderWithProviders(<PriceTag price="1.88" label="Starting price" />);
    expect(screen.getByText('₹ 1.88 Cr')).toBeOnTheScreen();
    expect(screen.getByLabelText('Starting price, 1.88 crore rupees')).toBeOnTheScreen();
  });

  it('never leaves the price blank', () => {
    renderWithProviders(<PriceTag price="Price on request" />);
    expect(screen.getByText('Price on Request')).toBeOnTheScreen();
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

  it('removable chips say what they remove', () => {
    const onRemove = jest.fn();
    renderWithProviders(<Chip label="Noida" onRemove={onRemove} />);
    fireEvent.press(screen.getByRole('button', { name: 'Remove filter Noida' }));
    expect(onRemove).toHaveBeenCalled();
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

  it('renders in dark mode', () => {
    renderWithProviders(<ProjectCard project={project} onPress={jest.fn()} />, { scheme: 'dark' });
    expect(screen.getByText(project.projectName)).toBeOnTheScreen();
  });
});
