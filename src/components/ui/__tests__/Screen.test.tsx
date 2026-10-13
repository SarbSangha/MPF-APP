import { ScrollView, Text, TextInput } from 'react-native';

import { renderWithProviders, screen } from '@/test-utils/render';

import { Screen } from '../Screen';

/** The keyboard library's Jest mock renders plain views, so its props tell the modes apart. */
const scrollProps = () => screen.UNSAFE_getByType(ScrollView).props as Record<string, unknown>;
function stickyOffset(text: string): unknown {
  let node = screen.getByText(text).parent;
  while (node) {
    const offset = (node.props as { offset?: unknown }).offset;
    if (offset) return offset;
    node = node.parent;
  }
  return undefined;
}

describe('Screen', () => {
  it('a plain screen scrolls normally and does not track the keyboard', () => {
    renderWithProviders(
      <Screen footer={<Text>Footer</Text>}>
        <Text>Content</Text>
      </Screen>,
    );
    expect(screen.getByText('Content')).toBeOnTheScreen();
    expect(scrollProps().bottomOffset).toBeUndefined();
    expect(stickyOffset('Footer')).toBeUndefined();
  });

  it('a form screen keeps the focused field and the footer above the keyboard', () => {
    renderWithProviders(
      <Screen keyboard footer={<Text>Save and continue</Text>}>
        <TextInput testID="field" />
      </Screen>,
    );
    // Taps on buttons work while the keyboard is open; the field clears the keyboard
    expect(scrollProps().keyboardShouldPersistTaps).toBe('handled');
    expect(scrollProps().bottomOffset).toBeGreaterThan(0);
    // The footer rides on the keyboard
    expect(stickyOffset('Save and continue')).toEqual({ closed: 0, opened: expect.any(Number) });
    expect(screen.getByTestId('field')).toBeOnTheScreen();
  });

  it('a form screen without a footer still scrolls the field into view', () => {
    renderWithProviders(
      <Screen keyboard>
        <TextInput testID="field" />
      </Screen>,
    );
    expect(scrollProps().bottomOffset).toBeGreaterThan(0);
  });

  it('no screen wraps itself in KeyboardAvoidingView (use <Screen keyboard>)', () => {
    const { readdirSync, readFileSync, statSync } =
      jest.requireActual<typeof import('node:fs')>('node:fs');
    const { join } = jest.requireActual<typeof import('node:path')>('node:path');
    const offenders: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) {
          if (name !== '__tests__') walk(path);
        } else if (
          /\.tsx?$/.test(name) &&
          /KeyboardAvoidingView/.test(readFileSync(path, 'utf8'))
        ) {
          offenders.push(path);
        }
      }
    };
    walk(join(__dirname, '..', '..', '..', 'features'));
    walk(join(__dirname, '..', '..', '..', 'app'));
    expect(offenders).toEqual([]);
  });
});
