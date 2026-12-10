import { CLIENT_STORIES } from '../testimonials';

describe('CLIENT_STORIES (the website Home’s client stories)', () => {
  it('has the website’s nine stories, each complete and with a unique id', () => {
    expect(CLIENT_STORIES).toHaveLength(9);
    expect(new Set(CLIENT_STORIES.map((story) => story.id)).size).toBe(9);
    for (const story of CLIENT_STORIES) {
      for (const value of Object.values(story)) expect(value.trim()).not.toBe('');
    }
    expect(CLIENT_STORIES[6]).toMatchObject({
      clientName: 'Neha Gupta',
      clientLocation: 'Noida',
      projectName: 'Aastha Greens',
      storyHeading: 'Informed, High-Yield Investment Choices',
    });
  });
});
