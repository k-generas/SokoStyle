import type {
  BranchRecord,
  BusinessRecord,
  ConfigOrigin,
  MemberRecord,
  OperationalConfig,
  ResourceRecord,
  ServiceRecord,
  ValidationIssue,
} from '../types/sokostyle';
import { getTemplateById, PLATFORM_DEFAULTS } from '../data/templates';

export interface EffectiveConfigResult {
  effective: OperationalConfig;
  origins: Record<string, ConfigOrigin>;
}

function deepEqual(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/**
 * Resolves effective configuration across all four precedence levels:
 * Platform defaults -> Template defaults -> Business config -> Branch overrides (unless locked by business).
 */
export function resolveEffectiveConfig(
  business: BusinessRecord,
  branch?: BranchRecord | null,
): EffectiveConfigResult {
  const tpl = getTemplateById(business.templateId);
  const locked = new Set(business.config.lockedKeys ?? []);
  const origins: Record<string, ConfigOrigin> = {};

  const pickOrigin = (path: string, bizVal: unknown, tplVal: unknown, platVal: unknown): ConfigOrigin => {
    if (!deepEqual(bizVal, tplVal)) return 'business';
    if (!deepEqual(tplVal, platVal)) return 'template';
    return 'platform';
  };

  let entryMethods = [...business.config.entryMethods];
  origins['entryMethods'] = pickOrigin(
    'entryMethods',
    business.config.entryMethods,
    tpl.defaults.entryMethods,
    PLATFORM_DEFAULTS.entryMethods,
  );
  if (branch?.configOverrides.entryMethods && !locked.has('entryMethods')) {
    entryMethods = [...branch.configOverrides.entryMethods];
    origins['entryMethods'] = 'branch';
  }

  const queue = { ...business.config.queue };
  (Object.keys(queue) as Array<keyof typeof queue>).forEach((k) => {
    const key = `queue.${k}`;
    origins[key] = pickOrigin(
      key,
      business.config.queue[k],
      tpl.defaults.queue[k],
      PLATFORM_DEFAULTS.queue[k],
    );
    if (
      branch?.configOverrides.queue &&
      k in branch.configOverrides.queue &&
      branch.configOverrides.queue[k] !== undefined &&
      !locked.has(key as never)
    ) {
      (queue as Record<string, unknown>)[k] = branch.configOverrides.queue[k];
      origins[key] = 'branch';
    }
  });

  const appointments = { ...business.config.appointments };
  (Object.keys(appointments) as Array<keyof typeof appointments>).forEach((k) => {
    const key = `appointments.${k}`;
    origins[key] = pickOrigin(
      key,
      business.config.appointments[k],
      tpl.defaults.appointments[k],
      PLATFORM_DEFAULTS.appointments[k],
    );
    if (
      branch?.configOverrides.appointments &&
      k in branch.configOverrides.appointments &&
      branch.configOverrides.appointments[k] !== undefined &&
      !locked.has(key as never)
    ) {
      (appointments as Record<string, unknown>)[k] = branch.configOverrides.appointments[k];
      origins[key] = 'branch';
    }
  });

  const operations = { ...business.config.operations };
  (Object.keys(operations) as Array<keyof typeof operations>).forEach((k) => {
    const key = `operations.${k}`;
    origins[key] = pickOrigin(
      key,
      business.config.operations[k],
      tpl.defaults.operations[k],
      PLATFORM_DEFAULTS.operations[k],
    );
    if (
      branch?.configOverrides.operations &&
      k in branch.configOverrides.operations &&
      branch.configOverrides.operations[k] !== undefined &&
      !locked.has(key as never)
    ) {
      (operations as Record<string, unknown>)[k] = branch.configOverrides.operations[k];
      origins[key] = 'branch';
    }
  });

  return {
    effective: {
      entryMethods,
      queue,
      appointments,
      operations,
      lockedKeys: [...(business.config.lockedKeys ?? [])],
    },
    origins,
  };
}

/**
 * Computes diff between current business configuration and a candidate template.
 * Lets owners preview what differs before switching templates.
 */
export function computeTemplateDiff(
  current: OperationalConfig,
  nextTemplateDefaults: OperationalConfig,
): Array<{ field: string; currentValue: string; templateValue: string }> {
  const diffs: Array<{ field: string; currentValue: string; templateValue: string }> = [];
  if (!deepEqual(current.entryMethods, nextTemplateDefaults.entryMethods)) {
    diffs.push({
      field: 'Customer entry methods',
      currentValue: current.entryMethods.join(', '),
      templateValue: nextTemplateDefaults.entryMethods.join(', '),
    });
  }
  if (current.queue.enabled !== nextTemplateDefaults.queue.enabled) {
    diffs.push({
      field: 'Walk-in queue',
      currentValue: current.queue.enabled ? 'Enabled' : 'Disabled',
      templateValue: nextTemplateDefaults.queue.enabled ? 'Enabled' : 'Disabled',
    });
  }
  if (current.queue.organization !== nextTemplateDefaults.queue.organization) {
    diffs.push({
      field: 'Queue organization',
      currentValue: current.queue.organization,
      templateValue: nextTemplateDefaults.queue.organization,
    });
  }
  if (current.queue.allocation !== nextTemplateDefaults.queue.allocation) {
    diffs.push({
      field: 'Allocation method',
      currentValue: current.queue.allocation,
      templateValue: nextTemplateDefaults.queue.allocation,
    });
  }
  if (current.appointments.mode !== nextTemplateDefaults.appointments.mode) {
    diffs.push({
      field: 'Appointment mode',
      currentValue: current.appointments.mode,
      templateValue: nextTemplateDefaults.appointments.mode,
    });
  }
  if (current.appointments.slotIntervalMinutes !== nextTemplateDefaults.appointments.slotIntervalMinutes) {
    diffs.push({
      field: 'Booking interval',
      currentValue: `${current.appointments.slotIntervalMinutes} min`,
      templateValue: `${nextTemplateDefaults.appointments.slotIntervalMinutes} min`,
    });
  }
  if (!deepEqual(current.operations.paymentMethods, nextTemplateDefaults.operations.paymentMethods)) {
    diffs.push({
      field: 'Accepted payment methods',
      currentValue: current.operations.paymentMethods.join(', '),
      templateValue: nextTemplateDefaults.operations.paymentMethods.join(', '),
    });
  }
  return diffs;
}

/**
 * Validates that a business and its branches cannot be activated with impossible configurations.
 */
export function validateConfiguration(
  business: BusinessRecord,
  branches: BranchRecord[],
  services: ServiceRecord[],
  members: MemberRecord[],
  resourcesByBranch: Record<string, ResourceRecord[]>,
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const activeServices = services.filter((s) => s.status === 'active');
  const activeMembers = members.filter((m) => m.status === 'active');
  const activeBranches = branches.filter((b) => b.status === 'active');

  if (!business.phone.trim()) {
    issues.push({
      id: 'biz-phone',
      severity: 'error',
      scope: 'business',
      scopeName: business.name,
      message: 'Business contact phone number is required before activation.',
      actionHint: 'Add a phone number in Business Identity.',
    });
  }

  const offersServices = business.offeringsMode !== 'products';
  const isIndependent = business.businessStructure === 'independent';

  if (offersServices && business.config.queue.enabled && business.config.entryMethods.length === 0) {
    issues.push({
      id: 'biz-queue-entry',
      severity: 'error',
      scope: 'business',
      scopeName: business.name,
      message: 'Walk-in queue is enabled with no valid customer entry method.',
      actionHint: 'Enable at least one entry method (e.g. Walk-in or Staff registration).',
    });
  }

  if (offersServices && business.config.appointments.mode !== 'disabled' && activeServices.length === 0) {
    issues.push({
      id: 'biz-appt-services',
      severity: 'error',
      scope: 'business',
      scopeName: business.name,
      message: 'Appointments are enabled, but no active bookable services exist.',
      actionHint: 'Add at least one active service in the Service Catalogue.',
    });
  }

  if (!isIndependent && offersServices && business.config.queue.enabled && business.config.queue.assignmentControl === 'automatic' && activeMembers.length === 0) {
    issues.push({
      id: 'biz-staff-alloc',
      severity: 'warning',
      scope: 'staff',
      scopeName: business.name,
      message: 'Automatic staff allocation is active, but no active staff members are assigned yet.',
      actionHint: 'Add barbers or stylists in Team & Roles.',
    });
  }

  if (branches.length === 0) {
    issues.push({
      id: 'biz-no-branch',
      severity: 'error',
      scope: 'branch',
      scopeName: business.name,
      message: 'At least one branch is required before activating the business.',
      actionHint: 'Create your first branch in Branches.',
    });
  }

  branches.forEach((branch) => {
    if (branch.status === 'archived') return;

    const eff = resolveEffectiveConfig(business, branch).effective;
    const hasOpenDay = Object.values(branch.hours).some((h) => !h.closed);
    if (branch.status === 'active' && (!branch.phone.trim() || !hasOpenDay)) {
      issues.push({
        id: `br-info-${branch.id}`,
        severity: 'error',
        scope: 'branch',
        scopeName: branch.name,
        message: 'Active branch is missing a contact phone or has no open operating days.',
        actionHint: 'Update phone and weekly hours in Branches.',
      });
    }

    if (offersServices && eff.queue.enabled && eff.entryMethods.length === 0) {
      issues.push({
        id: `br-entry-${branch.id}`,
        severity: 'error',
        scope: 'branch',
        scopeName: branch.name,
        message: 'Branch queue is enabled without any customer entry method.',
        actionHint: 'Enable at least one entry method in branch overrides.',
      });
    }

    const branchStaff = activeMembers.filter((m) => m.branchIds.includes(branch.id));
    if (!isIndependent && branch.status === 'active' && branchStaff.length === 0) {
      issues.push({
        id: `br-staff-${branch.id}`,
        severity: 'warning',
        scope: 'staff',
        scopeName: branch.name,
        message: 'No active staff members are currently assigned to this branch.',
        actionHint: 'Assign team members in Team & Roles.',
      });
    }

    const branchResources = (resourcesByBranch[branch.id] ?? []).filter((r) => r.status === 'active');
    const requiringServices = activeServices.filter((s) => {
      const ov = branch.serviceOverrides[s.id];
      const enabledHere = ov ? ov.enabled : true;
      return enabledHere && s.requiresResource;
    });

    requiringServices.forEach((svc) => {
      const hasCompatible = branchResources.some(
        (res) =>
          res.resourceType === svc.resourceType &&
          (res.compatibleServiceIds.length === 0 || res.compatibleServiceIds.includes(svc.id)),
      );
      if (!hasCompatible) {
        issues.push({
          id: `br-res-${branch.id}-${svc.id}`,
          severity: 'warning',
          scope: 'resource',
          scopeName: `${branch.name} · ${svc.name}`,
          message: `Requires a ${svc.resourceType}, but no compatible active resource is configured at this branch.`,
          actionHint: `Add a ${svc.resourceType} under Services & Resources.`,
        });
      }
    });
  });

  if (business.status === 'active' && activeBranches.length === 0 && branches.length > 0) {
    issues.push({
      id: 'biz-no-active-branch',
      severity: 'warning',
      scope: 'branch',
      scopeName: business.name,
      message: 'Business is active, though all branches are currently draft, closed, or suspended.',
      actionHint: 'Activate at least one branch to accept customers.',
    });
  }

  return issues;
}
