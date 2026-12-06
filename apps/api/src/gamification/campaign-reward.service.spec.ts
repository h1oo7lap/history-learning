import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { CampaignRewardService } from './campaign-reward.service';
import type { PrismaService } from '../common/prisma/prisma.service';

/** Mock-based service tests. No database, migrations, or network calls. */
describe('CampaignRewardService (transaction contract)', () => {
  const userId = 'user-1';
  const nodeId = 'node-1';
  const releaseId = 'release-1';
  const campaignId = 'campaign-1';
  const identityId = 'identity-1';
  const policy = { id: 'policy-1', expAmount: 40, cardId: 'card-1' };
  const grant = { id: 'grant-1', userId, campaignId, releaseId, nodeIdentityId: identityId };
  let tx: any;
  let prisma: any;
  let service: CampaignRewardService;

  beforeEach(() => {
    tx = {
      nodeProgress: { findFirst: vi.fn().mockResolvedValue({
        releaseId, nodeId,
        node: { identityId },
        enrollment: { campaignId, status: 'COMPLETED' },
      }) },
      campaignEnrollment: { findFirst: vi.fn().mockResolvedValue({
        releaseId, campaignId, status: 'COMPLETED',
      }) },
      $queryRaw: vi.fn().mockResolvedValue([{ id: userId }]),
      rewardGrant: {
        findFirst: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockResolvedValue(grant),
        update: vi.fn().mockImplementation(async ({ data }: any) => ({ ...grant, ...data })),
      },
      historyCard: { findUnique: vi.fn().mockResolvedValue({ status: 'ACTIVE' }) },
      rewardPolicy: { findFirst: vi.fn().mockResolvedValue(policy) },
      expTransaction: { create: vi.fn().mockResolvedValue({ id: 'exp-1' }) },
      user: { update: vi.fn().mockResolvedValue({}) },
      userCard: { createMany: vi.fn().mockResolvedValue({ count: 1 }) },
    };
    prisma = { $transaction: vi.fn(async (callback: (tx: any) => Promise<unknown>) => callback(tx)) };
    service = new CampaignRewardService(prisma as PrismaService);
  });

  it.each(['INACTIVE', null])('rejects unavailable reward card (%s) before writes', async (status) => {
    tx.historyCard.findUnique.mockResolvedValue(status === null ? null : { status });
    await expect(service.claim({ userId, scope: 'NODE', nodeId })).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.rewardGrant.create).not.toHaveBeenCalled();
    expect(tx.expTransaction.create).not.toHaveBeenCalled();
    expect(tx.user.update).not.toHaveBeenCalled();
    expect(tx.userCard.createMany).not.toHaveBeenCalled();
  });

  it('claims a completed NODE and records grant, EXP and card in one callback', async () => {
    const result = await service.claim({ userId, scope: 'NODE', nodeId });
    expect(result).toMatchObject({ alreadyClaimed: false, expGained: 40, cardGranted: true });
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(tx.rewardGrant.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ scope: 'NODE', nodeIdentityId: identityId, policyId: policy.id }),
    }));
    expect(tx.expTransaction.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ type: 'NODE_COMPLETION', referenceId: identityId, amount: 40 }),
    }));
    expect(tx.user.update).toHaveBeenCalledWith(expect.objectContaining({
      data: { totalExp: { increment: 40 } },
    }));
    expect(tx.userCard.createMany).toHaveBeenCalledWith({
      data: [{ userId, cardId: 'card-1' }], skipDuplicates: true,
    });
    expect(tx.rewardGrant.update).toHaveBeenCalledWith(expect.objectContaining({
      data: { expTransactionId: 'exp-1', cardGranted: true },
    }));
  });

  it('returns alreadyClaimed without EXP/card side effects for an existing grant', async () => {
    tx.rewardGrant.findFirst.mockResolvedValue(grant);
    const result = await service.claim({ userId, scope: 'NODE', nodeId });
    expect(result).toMatchObject({ alreadyClaimed: true, expGained: 0, cardGranted: false });
    expect(tx.rewardPolicy.findFirst).not.toHaveBeenCalled();
    expect(tx.rewardGrant.create).not.toHaveBeenCalled();
    expect(tx.expTransaction.create).not.toHaveBeenCalled();
    expect(tx.user.update).not.toHaveBeenCalled();
    expect(tx.userCard.createMany).not.toHaveBeenCalled();
  });

  it('claims a completed CAMPAIGN using campaign-wide EXP reference', async () => {
    const result = await service.claim({ userId, scope: 'CAMPAIGN', releaseId });
    expect(result.alreadyClaimed).toBe(false);
    expect(tx.rewardPolicy.findFirst).toHaveBeenCalledWith({
      where: { releaseId, scope: 'CAMPAIGN', nodeId: null },
    });
    expect(tx.expTransaction.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ type: 'CAMPAIGN_COMPLETION', referenceId: campaignId }),
    }));
  });

  it('rejects an incomplete node without creating a grant', async () => {
    tx.nodeProgress.findFirst.mockResolvedValue(null);
    await expect(service.claim({ userId, scope: 'NODE', nodeId })).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.rewardGrant.create).not.toHaveBeenCalled();
  });

  it('rejects an incomplete campaign without creating a grant', async () => {
    tx.campaignEnrollment.findFirst.mockResolvedValue(null);
    await expect(service.claim({ userId, scope: 'CAMPAIGN', releaseId })).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.rewardGrant.create).not.toHaveBeenCalled();
  });

  it('rejects a missing reward policy', async () => {
    tx.rewardPolicy.findFirst.mockResolvedValue(null);
    await expect(service.claim({ userId, scope: 'NODE', nodeId })).rejects.toBeInstanceOf(NotFoundException);
    expect(tx.rewardGrant.create).not.toHaveBeenCalled();
  });

  it('skips EXP and Card operations for a zero-EXP, no-card policy', async () => {
    tx.rewardPolicy.findFirst.mockResolvedValue({ id: 'policy-zero', expAmount: 0, cardId: null });
    const result = await service.claim({ userId, scope: 'NODE', nodeId });
    expect(result).toMatchObject({ expGained: 0, cardGranted: false });
    expect(tx.expTransaction.create).not.toHaveBeenCalled();
    expect(tx.user.update).not.toHaveBeenCalled();
    expect(tx.userCard.createMany).not.toHaveBeenCalled();
  });

  it('does not claim a new Card when user already owns it', async () => {
    tx.userCard.createMany.mockResolvedValue({ count: 0 });
    const result = await service.claim({ userId, scope: 'NODE', nodeId });
    expect(result).toMatchObject({ expGained: 40, cardGranted: false });
    expect(tx.rewardGrant.update).toHaveBeenCalledWith(expect.objectContaining({
      data: { expTransactionId: 'exp-1', cardGranted: false },
    }));
  });

  it('propagates a Card insert failure out of the transaction callback', async () => {
    const failure = new Error('card insert failed');
    tx.userCard.createMany.mockRejectedValue(failure);
    await expect(service.claim({ userId, scope: 'NODE', nodeId })).rejects.toBe(failure);
    expect(tx.rewardGrant.update).not.toHaveBeenCalled();
    // Real rollback is PostgreSQL/Prisma behavior, not proven by a mock.
  });
});
