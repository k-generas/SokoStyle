import type { BusinessRecord, PlanId } from '../types/sokostyle';

export interface PlanLimitDefinition {
  id: PlanId;
  name: string;
  maxBranches: number;
  maxStaff: number;
  priceRwf: number;
}

export const PLAN_LIMITS: Record<PlanId, PlanLimitDefinition> = {
  free: {
    id: 'free',
    name: 'Free',
    maxBranches: 1,
    maxStaff: 1,
    priceRwf: 0,
  },
  starter: {
    id: 'starter',
    name: 'Starter',
    maxBranches: 1,
    maxStaff: 3,
    priceRwf: 5000,
  },
  growth: {
    id: 'growth',
    name: 'Growth',
    maxBranches: 1,
    maxStaff: 10,
    priceRwf: 15000,
  },
  multi_branch: {
    id: 'multi_branch',
    name: 'Multi-Branch',
    maxBranches: 25,
    maxStaff: 100,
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
