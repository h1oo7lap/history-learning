
import { describe, it, expect } from 'vitest';
import {
  activityHref,
  isInteractiveActivity,
} from './navigation';

describe('interactive navigation', () => {
  it('supports current interactive types', () => {
    for (const type of [
      'MINIGAME',
      'REFLECTION',
      'SIMULATION',
      'MATCHING',
      'TIMELINE',
      'IDENTIFICATION',
      'EXPLORATION',
    ]) {
      expect(isInteractiveActivity(type)).toBe(true);
    }
  });

  it('does not replace core or unsupported activities', () => {
    for (const type of [
      'LESSON',
      'QUIZ',
      'UNKNOWN',
    ]) {
      expect(isInteractiveActivity(type)).toBe(false);
    }
  });

  it('encodes each route segment', () => {
    expect(activityHref('c/1', 'n?2', 'a#3')).toBe(
      '/campaigns/c%2F1/nodes/n%3F2/activities/a%233',
    );
  });

  it('builds the Identification activity route', () => {
    expect(isInteractiveActivity('IDENTIFICATION')).toBe(true);
    expect(activityHref('c', 'n', 'identification')).toBe('/campaigns/c/nodes/n/activities/identification');
  });

  it('builds the Timeline activity route', () => {
    expect(isInteractiveActivity('TIMELINE')).toBe(true);
    expect(activityHref('c', 'n', 'timeline')).toBe('/campaigns/c/nodes/n/activities/timeline');
  });

  it('builds the Matching activity route', () => {
    expect(isInteractiveActivity('MATCHING')).toBe(true);

    expect(
      activityHref('campaign-1', 'node-1', 'matching-1'),
    ).toBe(
      '/campaigns/campaign-1/nodes/node-1/activities/matching-1',
    );
  });
});
