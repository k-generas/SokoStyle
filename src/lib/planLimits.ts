import type { BusinessRecord, PlanId } from '../types/sokostyle';

export interface PlanLimitDefinition {
  id: PlanId;
  name: string;
  maxBranches: number;
  maxStaff: number;
  allowShortVideos: boolean;
  maxShortVideos: number;
  allowCustomFavicon: boolean;
  priceRwf: number;
}

export const PLAN_LIMITS: Record<PlanId, PlanLimitDefinition> = {
  free: {
    id: 'free',
    name: 'Free',
    maxBranches: 1,
    maxStaff: 1,
    allowShortVideos: false,
    maxShortVideos: 0,
    allowCustomFavicon: false,
    priceRwf: 0,
  },
  starter: {
    id: 'starter',
    name: 'Starter',
    maxBranches: 1,
    maxStaff: 3,
    allowShortVideos: false,
    maxShortVideos: 0,
    allowCustomFavicon: false,
    priceRwf: 5000,
  },
  growth: {
    id: 'growth',
    name: 'Growth',
    maxBranches: 1,
    maxStaff: 10,
    allowShortVideos: true,
    maxShortVideos: 10,
    allowCustomFavicon: true,
    priceRwf: 15000,
  },
  multi_branch: {
    id: 'multi_branch',
    name: 'Multi-Branch',
    maxBranches: 25,
    maxStaff: 100,
    allowShortVideos: true,
    maxShortVideos: 50,
    allowCustomFavicon: true,
    priceRwf: 35000,
  },
};

export function getPlanLimit(planId?: PlanId | null): PlanLimitDefinition {
  if (planId && planId in PLAN_LIMITS) {
    return PLAN_LIMITS[planId];
  }
  return PLAN_LIMITS.free;
}

export function canAddBranchForPlan(
  business: Pick<BusinessRecord, 'planId'>,
  activeBranchesCount: number,
  isAdminOverride = false,
): { allowed: boolean; limit: number; planName: string; reason?: string } {
  const plan = getPlanLimit(business.planId);
  if (isAdminOverride || activeBranchesCount < plan.maxBranches) {
    return { allowed: true, limit: plan.maxBranches, planName: plan.name };
  }
  return {
    allowed: false,
    limit: plan.maxBranches,
    planName: plan.name,
    reason: `Your ${plan.name} plan allows up to ${plan.maxBranches} active branch${plan.maxBranches === 1 ? '' : 'es'}. Request an upgrade to Multi-Branch in Plan & Billing to add more locations.`,
  };
}

export function canAddStaffForPlan(
  business: Pick<BusinessRecord, 'planId'>,
  activeStaffCount: number,
  isAdminOverride = false,
): { allowed: boolean; limit: number; planName: string; reason?: string } {
  const plan = getPlanLimit(business.planId);
  if (isAdminOverride || activeStaffCount < plan.maxStaff) {
    return { allowed: true, limit: plan.maxStaff, planName: plan.name };
  }
  return {
    allowed: false,
    limit: plan.maxStaff,
    planName: plan.name,
    reason: `Your ${plan.name} plan allows up to ${plan.maxStaff} active team member${plan.maxStaff === 1 ? '' : 's'}. Request a plan upgrade in Plan & Billing to add more staff.`,
  };
}

export function canAddShortVideoForPlan(
  business: Pick<BusinessRecord, 'planId'>,
  activeVideosCount: number,
  isAdminOverride = false,
): { allowed: boolean; limit: number; planName: string; reason?: string } {
  const plan = getPlanLimit(business.planId);
  if (isAdminOverride) {
    return { allowed: true, limit: Math.max(50, plan.maxShortVideos), planName: plan.name };
  }
  if (!plan.allowShortVideos) {
    return {
      allowed: false,
      limit: 0,
      planName: plan.name,
      reason: `Short salon showcase videos are a Premium feature. Upgrade from ${plan.name} to Growth or Multi-Branch in Plan & Billing to showcase short clips.`,
    };
  }
  if (activeVideosCount >= plan.maxShortVideos) {
    return {
      allowed: false,
      limit: plan.maxShortVideos,
      planName: plan.name,
      reason: `Your ${plan.name} plan includes up to ${plan.maxShortVideos} short videos. Remove an older clip or upgrade to Multi-Branch for more.`,
    };
  }
  return { allowed: true, limit: plan.maxShortVideos, planName: plan.name };
}

export function canUseCustomFavicon(planId?: PlanId | null): boolean {
  return getPlanLimit(planId).allowCustomFavicon;
}
