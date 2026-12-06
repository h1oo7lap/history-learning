import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { CampaignRewardService } from './campaign-reward.service';
import type { PrismaService } from '../common/prisma/prisma.service';

/** Stage29A: supplementary service contract tests. No DB access. */
describe('Stage 29A reward ledger edge cases (Prisma mock)', () => {
  let tx: any;
  let service: CampaignRewardService;
  const claim = { userId: 'u1', scope: 'NODE' as const, nodeId: 'n1' };
  beforeEach(() => {
    tx = {
      nodeProgress: { findFirst: vi.fn().mockResolvedValue({
        releaseId: 'r1', nodeId: 'n1', node: { identityId: 'identity1' },
        enrollment: { campaignId: 'c1', status: 'COMPLETED' },
      }) },
      campaignEnrollment: { findFirst: vi.fn().mockResolvedValue({ releaseId: 'r1', campaignId: 'c1' }) },
      $queryRaw: vi.fn().mockResolvedValue([{ id: 'u1' }]),
      rewardGrant: {
        findFirst: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockResolvedValue({ id: 'g1' }),
        update: vi.fn().mockImplementation(async ({ data }: any) => ({ id: 'g1', ...data })),
      },
      rewardPolicy: { findFirst: vi.fn().mockResolvedValue({ id: 'p1', expAmount: 15, cardId: null }) },
      expTransaction: { create: vi.fn().mockResolvedValue({ id: 'e1' }) },
      user: { update: vi.fn().mockResolvedValue({}) },
      userCard: { createMany: vi.fn().mockResolvedValue({ count: 1 }) },
    };
    service = new CampaignRewardService({ $transaction: async (fn: any) => fn(tx) } as PrismaService);
  });

  it('rejects an abandoned enrollment before creating ledger rows', async () => {
    tx.nodeProgress.findFirst.mockResolvedValue({
      releaseId: 'r1', nodeId: 'n1', node: { identityId: 'identity1' },
      enrollment: { campaignId: 'c1', status: 'ABANDONED' },
    });
    await expect(service.claim(claim)).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.rewardGrant.create).not.toHaveBeenCalled();
    expect(tx.expTransaction.create).not.toHaveBeenCalled();
  });

  it('rejects negative reward EXP before writing a grant', async () => {
    tx.rewardPolicy.findFirst.mockResolvedValue({ id: 'p1', expAmount: -1, cardId: null });
    await expect(service.claim(claim)).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.rewardGrant.create).not.toHaveBeenCalled();
    expect(tx.user.update).not.toHaveBeenCalled();
  });

  it('does not write a second ledger row when grant already exists', async () => {
    tx.rewardGrant.findFirst.mockResolvedValue({ id: 'g-old' });
    const result = await service.claim(claim);
    expect(result).toMatchObject({ alreadyClaimed: true, expGained: 0, cardGranted: false });
    expect(tx.rewardGrant.create).not.toHaveBeenCalled();
    expect(tx.expTransaction.create).not.toHaveBeenCalled();
    expect(tx.user.update).not.toHaveBeenCalled();
  });

  it('does not create a grant when policy is missing', async () => {
    tx.rewardPolicy.findFirst.mockResolvedValue(null);
    await expect(service.claim(claim)).rejects.toBeInstanceOf(NotFoundException);
    expect(tx.rewardGrant.create).not.toHaveBeenCalled();
  });

  it('propagates EXP ledger failure without continuing to user balance or card', async () => {
    const failure = new Error('EXP insert failed');
    tx.expTransaction.create.mockRejectedValue(failure);
    await expect(service.claim(claim)).rejects.toBe(failure);
    expect(tx.user.update).not.toHaveBeenCalled();
    expect(tx.userCard.createMany).not.toHaveBeenCalled();
    expect(tx.rewardGrant.update).not.toHaveBeenCalled();
  });

  it('does not mark the grant complete if user balance update fails', async () => {
    const failure = new Error('balance update failed');
    tx.user.update.mockRejectedValue(failure);
    await expect(service.claim(claim)).rejects.toBe(failure);
    expect(tx.rewardGrant.update).not.toHaveBeenCalled();
  });
});
