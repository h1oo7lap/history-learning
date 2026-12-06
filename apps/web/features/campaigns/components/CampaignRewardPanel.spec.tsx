import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { CampaignRewardPanel, rewardMessage } from './CampaignRewardPanel';
import type { CampaignRewardPreview, CampaignRewardResult } from '../types';
const reward: CampaignRewardPreview = { expAmount: 20, card: { id: 'c', name: 'Ngô Quyền', type: 'CHARACTER', rarity: 'LEGENDARY', image: null, status: 'ACTIVE' } };
const props = { reward, claimed: false, completed: true, busy: false, onClaim: () => {} };
const render = (overrides: Partial<Parameters<typeof CampaignRewardPanel>[0]> = {}) => renderToStaticMarkup(<CampaignRewardPanel {...props} {...overrides} />);
describe('Campaign reward panel', () => {
  it('shows preview before completion', () => { const html = render({ completed: false }); expect(html).toContain('+20 EXP'); expect(html).toContain('Ngô Quyền'); expect(html).not.toContain('<button'); });
  it('allows completed active reward', () => { expect(render()).toContain('<button'); });
  it('hides claim without policy', () => { expect(render({ reward: null })).toBe(''); });
  it('prioritizes claimed even without policy', () => { expect(render({ claimed: true, reward: null })).toContain('Đã nhận thưởng'); expect(render({ claimed: true })).not.toContain('<button'); });
  it('blocks inactive card', () => { const html = render({ reward: { ...reward, card: { ...reward.card!, status: 'INACTIVE' } } }); expect(html).toContain('không khả dụng'); expect(html).not.toContain('<button'); });
  it('allows EXP-only reward', () => { const html = render({ reward: { expAmount: 20, card: null } }); expect(html).toContain('<button'); expect(html).not.toContain('Ngô Quyền'); });
  it('disables pending claim', () => { expect(render({ busy: true })).toContain('disabled'); });
  it('reports actual grant only', () => { const result: CampaignRewardResult = { alreadyClaimed: false, expGained: 20, cardGranted: false, grant: { id: 'g', scope: 'NODE', grantedExp: 20, cardId: 'c', cardGranted: false } }; expect(rewardMessage(result)).not.toContain('thẻ'); expect(rewardMessage({ ...result, cardGranted: true })).toContain('1 thẻ'); expect(rewardMessage({ ...result, alreadyClaimed: true })).not.toContain('EXP'); });
  it('blocks claim when enrollment does not allow rewards', () => {
      const html = render({
          completed: true,
          claimAllowed: false,
      });

      expect(html).not.toContain('<button');
  });

  it('preserves reward preview when claim is forbidden', () => {
      const html = render({
          claimAllowed: false,
      });

      expect(html).toContain('+20 EXP');
      expect(html).toContain('Ngô Quyền');
      expect(html).not.toContain('<button');
  });

  it('preserves claimed state when claim is forbidden', () => {
      const html = render({
          claimed: true,
          claimAllowed: false,
      });

      expect(html).toContain('Đã nhận thưởng');
      expect(html).not.toContain('<button');
  });
});
