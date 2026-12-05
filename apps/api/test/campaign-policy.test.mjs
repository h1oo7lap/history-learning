import assert from 'node:assert/strict';
import test from 'node:test';
import {
  canEnrollCampaign,
  canContinueEnrollment,
  canReuseLessonCompletion,
  canReuseQuizAttempt,
  areRequiredActivitiesComplete,
  rewardIdentity,
} from '../src/campaign/campaign-policy.ts';

test('archived campaigns block new enrollment, but existing students can continue', () => {
  assert.equal(canEnrollCampaign('ACTIVE', 'PUBLISHED'), true);
  assert.equal(canEnrollCampaign('ARCHIVED', 'PUBLISHED'), false);
  assert.equal(canEnrollCampaign('ACTIVE', 'DRAFT'), false);
  assert.equal(canContinueEnrollment('IN_PROGRESS', 'RETIRED'), true);
  assert.equal(canContinueEnrollment('IN_PROGRESS', 'PUBLISHED'), true);
  assert.equal(canContinueEnrollment('ABANDONED', 'PUBLISHED'), false);
});

test('lesson completion only applies to identical revision', () => {
  assert.equal(canReuseLessonCompletion('v1', 'v1'), true);
  assert.equal(canReuseLessonCompletion('v1', 'v2'), false);
});

test('quiz attempt must be passing, submitted and exact revision', () => {
  const valid = { attemptedRevisionId: 'q1', requiredRevisionId: 'q1', submitted: true, passed: true, score: 80, requiredPassScore: 60 };
  assert.equal(canReuseQuizAttempt(valid), true);
  assert.equal(canReuseQuizAttempt({ ...valid, requiredRevisionId: 'q2' }), false);
  assert.equal(canReuseQuizAttempt({ ...valid, submitted: false }), false);
  assert.equal(canReuseQuizAttempt({ ...valid, passed: false }), false);
  assert.equal(canReuseQuizAttempt({ ...valid, score: 50 }), false);
});

test('all required activities must be complete', () => {
  assert.equal(areRequiredActivitiesComplete([{ required: true, completed: true }, { required: false, completed: false }]), true);
  assert.equal(areRequiredActivitiesComplete([{ required: true, completed: false }]), false);
  assert.equal(areRequiredActivitiesComplete([]), false);
});

test('reward key remains stable across releases', () => {
  assert.equal(rewardIdentity({ campaignId: 'c1', scope: 'NODE', nodeIdentityId: 'n1' }), 'campaign:c1:node:n1');
  assert.equal(rewardIdentity({ campaignId: 'c1', scope: 'CAMPAIGN' }), 'campaign:c1:complete');
  assert.notEqual(rewardIdentity({ campaignId: 'c1', scope: 'NODE', nodeIdentityId: 'n1' }), rewardIdentity({ campaignId: 'c2', scope: 'NODE', nodeIdentityId: 'n1' }));
  assert.throws(() => rewardIdentity({ campaignId: 'c1', scope: 'NODE' }));
});
