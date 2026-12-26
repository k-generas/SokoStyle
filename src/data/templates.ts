import type {
  BusinessCategory,
  BusinessRole,
  BusinessTemplate,
  EntryMethod,
  LockableConfigKey,
  OperationalConfig,
  PaymentMethod,
  PermissionKey,
  WeeklyHours,
} from '../types/sokostyle';

export const HERO_IMAGE = '/src/assets/images/sokostyle_hero_kigali_1798299494406.jpg';
export const BARBERSHOP_IMAGE = '/src/assets/images/category_barbershop_1798299495190.jpg';
export const HAIR_SALON_IMAGE = '/src/assets/images/category_hair_salon_1798299495001.jpg';
export const SPA_NAILS_IMAGE = '/src/assets/images/category_spa_nails_1798299495686.jpg';

export const RWANDA_DISTRICTS = [
  'Nyarugenge (Kigali)',
  'Gasabo (Kigali)',
  'Kicukiro (Kigali)',
  'Musanze',
  'Rubavu',
  'Huye',
  'Muhanga',
  'Rwamagana',
  'Nyagatare',
  'Rusizi',
];

export const DEFAULT_WEEKLY_HOURS: WeeklyHours = {
  mon: { open: '08:00', close: '20:00', closed: false },
  tue: { open: '08:00', close: '20:00', closed: false },
  wed: { open: '08:00', close: '20:00', closed: false },
  thu: { open: '08:00', close: '20:00', closed: false },
  fri: { open: '08:00', close: '21:00', closed: false },
  sat: { open: '08:00', close: '21:00', closed: false },
  sun: { open: '10:00', close: '18:00', closed: false },
};

export const DAY_LABELS: Array<{ key: keyof WeeklyHours; label: string }> = [
  { key: 'mon', label: 'Monday' },
  { key: 'tue', label: 'Tuesday' },
  { key: 'wed', label: 'Wednesday' },
  { key: 'thu', label: 'Thursday' },
  { key: 'fri', label: 'Friday' },
  { key: 'sat', label: 'Saturday' },
  { key: 'sun', label: 'Sunday' },
];

export const PLATFORM_DEFAULTS: OperationalConfig = {
  entryMethods: ['walk_in', 'staff_registration'],
  queue: {
    enabled: true,
    organization: 'shared',
    allocation: 'fifo',
    staffPreference: 'no_preference',
    assignmentControl: 'automatic',
    visibility: 'public_position',
    customerIdentification: 'name_optional_phone',
    skipPolicy: 'requeue',
    closingPolicy: 'stop_new_finish_existing',
    priorityEnabled: false,
  },
  appointments: {
    mode: 'disabled',
    slotIntervalMinutes: 30,
    minAdvanceMinutes: 60,
    maxAdvanceDays: 30,
    cancellationHours: 4,
    lateArrivalGraceMinutes: 15,
    bufferMinutes: 10,
    confirmationRequired: true,
    depositRequired: false,
    depositPercent: 20,
  },
  operations: {
    notificationsSms: true,
    notificationsWhatsapp: true,
    notificationsEmail: false,
    paymentMethods: ['mtn_momo', 'airtel_money', 'cash'],
    receiptEnabled: true,
    receiptFooter: 'Thank you for visiting. Powered by SokoStyle Rwanda.',
    breakWindowLabel: '13:00 - 13:45',
    requireWorkstationForAssignedServices: false,
  },
  lockedKeys: [],
};

export const BUSINESS_CATEGORIES: Array<{
  id: BusinessCategory;
  label: string;
  tagline: string;
  imageUrl?: string;
}> = [
  {
    id: 'barbershop',
    label: 'Barbershop',
    tagline: 'Fast walk-in queues, barber allocation, and crisp service turns',
    imageUrl: BARBERSHOP_IMAGE,
  },
  {
    id: 'hair_salon',
    label: 'Hair Salon',
    tagline: 'Combined walk-ins and appointments with stylist scheduling',
    imageUrl: HAIR_SALON_IMAGE,
  },
  {
    id: 'beauty_salon',
    label: 'Beauty Salon',
    tagline: 'Service-based bookings, specialist assignment, and duration control',
    imageUrl: HAIR_SALON_IMAGE,
  },
  {
    id: 'nail_studio',
    label: 'Nail Studio',
    tagline: 'Appointment slots tied to technicians and manicure stations',
    imageUrl: SPA_NAILS_IMAGE,
  },
  {
    id: 'spa',
    label: 'Spa & Wellness',
    tagline: 'Scheduled treatments with room allocation and recovery buffers',
    imageUrl: SPA_NAILS_IMAGE,
  },
  {
    id: 'other',
    label: 'Other Studio',
    tagline: 'Flexible general template for any personal care business',
  },
];

export const BUSINESS_TEMPLATES: BusinessTemplate[] = [
  {
    id: 'tpl_barbershop_walkin_v1',
    category: 'barbershop',
    name: 'Walk-in Barbershop',
    version: 1,
    summary: 'Built for high-tempo walk-in shops with fair first-come-first-served barber rotation.',
    imageUrl: BARBERSHOP_IMAGE,
    highlights: [
      'Walk-in, staff registration, and branch QR entry',
      'Shared first-come-first-served queue',
      'Optional barber request with automatic fallback',
    ],
    defaults: {
      entryMethods: ['walk_in', 'staff_registration', 'qr_code'],
      queue: {
        ...PLATFORM_DEFAULTS.queue,
        enabled: true,
        organization: 'shared',
        allocation: 'fifo',
        staffPreference: 'customer_requests_staff',
        assignmentControl: 'automatic',
        visibility: 'public_position',
      },
      appointments: {
        ...PLATFORM_DEFAULTS.appointments,
        mode: 'disabled',
      },
      operations: {
        ...PLATFORM_DEFAULTS.operations,
        paymentMethods: ['mtn_momo', 'airtel_money', 'cash'],
      },
      lockedKeys: [],
    },
    starterServices: [
      {
        name: 'Signature Fade & Lineup',
        category: 'Haircuts',
        durationMinutes: 30,
        bufferMinutes: 5,
        priceRwf: 5000,
        requiresResource: true,
        resourceType: 'chair',
      },
      {
        name: 'Beard Trim & Hot Towel',
        category: 'Grooming',
        durationMinutes: 20,
        bufferMinutes: 5,
        priceRwf: 3000,
        requiresResource: true,
        resourceType: 'chair',
      },
      {
        name: 'Full Cut & Facial Steam',
        category: 'Packages',
        durationMinutes: 50,
        bufferMinutes: 10,
        priceRwf: 12000,
        requiresResource: true,
        resourceType: 'chair',
      },
    ],
  },
  {
    id: 'tpl_hair_salon_hybrid_v1',
    category: 'hair_salon',
    name: 'Hybrid Hair Salon',
    version: 1,
    summary: 'Balances scheduled braiding or styling sessions with steady walk-in traffic.',
    imageUrl: HAIR_SALON_IMAGE,
    highlights: [
      'Walk-ins and appointments active together',
      'Per-stylist queue and booking calendars',
      'WhatsApp and phone booking registration',
    ],
    defaults: {
      entryMethods: ['walk_in', 'staff_registration', 'public_booking_link', 'whatsapp_assisted', 'phone_registration'],
      queue: {
        ...PLATFORM_DEFAULTS.queue,
        enabled: true,
        organization: 'per_staff',
        allocation: 'next_available',
        staffPreference: 'customer_requests_staff',
        assignmentControl: 'receptionist',
      },
      appointments: {
        ...PLATFORM_DEFAULTS.appointments,
        mode: 'hybrid',
        slotIntervalMinutes: 30,
        bufferMinutes: 15,
      },
      operations: {
        ...PLATFORM_DEFAULTS.operations,
        paymentMethods: ['mtn_momo', 'airtel_money', 'cash', 'card'],
      },
      lockedKeys: [],
    },
    starterServices: [
      {
        name: 'Wash, Blow Dry & Press',
        category: 'Styling',
        durationMinutes: 60,
        bufferMinutes: 10,
        priceRwf: 15000,
        requiresResource: true,
        resourceType: 'chair',
      },
      {
        name: 'Knotless Braids (Medium)',
        category: 'Braiding',
        durationMinutes: 180,
        bufferMinutes: 20,
        priceRwf: 35000,
        requiresResource: true,
        resourceType: 'chair',
      },
      {
        name: 'Loc Retwist & Care',
        category: 'Natural Hair',
        durationMinutes: 90,
        bufferMinutes: 15,
        priceRwf: 20000,
        requiresResource: true,
        resourceType: 'chair',
      },
    ],
  },
  {
    id: 'tpl_beauty_salon_v1',
    category: 'beauty_salon',
    name: 'Beauty Salon Booking',
    version: 1,
    summary: 'Service-first scheduling for makeup, brows, lashes, and skincare studios.',
    imageUrl: HAIR_SALON_IMAGE,
    highlights: [
      'Online booking link and WhatsApp registration',
      'Receptionist-managed staff allocation',
      'Cancellation and late-arrival policies enabled',
    ],
    defaults: {
      entryMethods: ['public_booking_link', 'staff_registration', 'whatsapp_assisted', 'walk_in'],
      queue: {
        ...PLATFORM_DEFAULTS.queue,
        enabled: true,
        organization: 'per_service',
        allocation: 'manual',
        assignmentControl: 'receptionist',
      },
      appointments: {
        ...PLATFORM_DEFAULTS.appointments,
        mode: 'hybrid',
        slotIntervalMinutes: 30,
        minAdvanceMinutes: 120,
        bufferMinutes: 15,
      },
      operations: {
        ...PLATFORM_DEFAULTS.operations,
        paymentMethods: ['mtn_momo', 'airtel_money', 'cash', 'card'],
      },
      lockedKeys: [],
    },
    starterServices: [
      {
        name: 'Soft Glam Makeup',
        category: 'Makeup',
        durationMinutes: 60,
        bufferMinutes: 15,
        priceRwf: 25000,
        requiresResource: true,
        resourceType: 'station',
      },
      {
        name: 'Brow Sculpt & Tint',
        category: 'Brows',
        durationMinutes: 40,
        bufferMinutes: 10,
        priceRwf: 12000,
        requiresResource: true,
        resourceType: 'station',
      },
    ],
  },
  {
    id: 'tpl_nail_studio_v1',
    category: 'nail_studio',
    name: 'Nail Studio Stations',
    version: 1,
    summary: 'Coordinates technician availability with dedicated manicure and pedicure stations.',
    imageUrl: SPA_NAILS_IMAGE,
    highlights: [
      'Appointments tied to nail workstations',
      '30-minute booking slots with drying buffers',
      'QR walk-in overflow supported',
    ],
    defaults: {
      entryMethods: ['public_booking_link', 'qr_code', 'whatsapp_assisted', 'walk_in'],
      queue: {
        ...PLATFORM_DEFAULTS.queue,
        enabled: true,
        organization: 'per_service',
        allocation: 'next_available',
        assignmentControl: 'receptionist',
      },
      appointments: {
        ...PLATFORM_DEFAULTS.appointments,
        mode: 'hybrid',
        slotIntervalMinutes: 30,
        bufferMinutes: 10,
      },
      operations: {
        ...PLATFORM_DEFAULTS.operations,
        requireWorkstationForAssignedServices: true,
      },
      lockedKeys: [],
    },
    starterServices: [
      {
        name: 'Gel Manicure',
        category: 'Manicure',
        durationMinutes: 45,
        bufferMinutes: 10,
        priceRwf: 12000,
        requiresResource: true,
        resourceType: 'station',
      },
      {
        name: 'Spa Pedicure',
        category: 'Pedicure',
        durationMinutes: 60,
        bufferMinutes: 10,
        priceRwf: 18000,
        requiresResource: true,
        resourceType: 'station',
      },
    ],
  },
  {
    id: 'tpl_spa_rooms_v1',
    category: 'spa',
    name: 'Spa & Treatment Rooms',
    version: 1,
    summary: 'Calm appointment-first scheduling with private rooms and generous turnaround buffers.',
    imageUrl: SPA_NAILS_IMAGE,
    highlights: [
      'Appointments-only mode by default',
      'Treatment room allocation & buffer enforcement',
      'Confirmation workflow and deposit readiness',
    ],
    defaults: {
      entryMethods: ['public_booking_link', 'phone_registration', 'whatsapp_assisted', 'staff_registration'],
      queue: {
        ...PLATFORM_DEFAULTS.queue,
        enabled: false,
        organization: 'per_service',
        allocation: 'manual',
        assignmentControl: 'receptionist',
        visibility: 'private',
      },
      appointments: {
        ...PLATFORM_DEFAULTS.appointments,
        mode: 'appointments_only',
        slotIntervalMinutes: 60,
        minAdvanceMinutes: 180,
        cancellationHours: 12,
        bufferMinutes: 20,
        confirmationRequired: true,
        depositRequired: true,
        depositPercent: 30,
      },
      operations: {
        ...PLATFORM_DEFAULTS.operations,
        notificationsEmail: true,
        paymentMethods: ['mtn_momo', 'airtel_money', 'card', 'bank_transfer'],
        requireWorkstationForAssignedServices: true,
      },
      lockedKeys: [],
    },
    starterServices: [
      {
        name: 'Deep Tissue Massage (60m)',
        category: 'Massage',
        durationMinutes: 60,
        bufferMinutes: 20,
        priceRwf: 40000,
        requiresResource: true,
        resourceType: 'room',
      },
      {
        name: 'Botanical Radiance Facial',
        category: 'Skincare',
        durationMinutes: 75,
        bufferMinutes: 15,
        priceRwf: 45000,
        requiresResource: true,
        resourceType: 'room',
      },
    ],
  },
  {
    id: 'tpl_general_service_v1',
    category: 'other',
    name: 'General Service Studio',
    version: 1,
    summary: 'Balanced starter workflow you can customize for any multi-service personal care business.',
    highlights: [
      'Walk-in and appointment flexibility',
      'Clean MoMo and cash checkout defaults',
      'Easy branch-level override controls',
    ],
    defaults: {
      entryMethods: ['walk_in', 'staff_registration', 'public_booking_link'],
      queue: {
        ...PLATFORM_DEFAULTS.queue,
        enabled: true,
      },
      appointments: {
        ...PLATFORM_DEFAULTS.appointments,
        mode: 'hybrid',
      },
      operations: {
        ...PLATFORM_DEFAULTS.operations,
      },
      lockedKeys: [],
    },
    starterServices: [
      {
        name: 'Standard Consultation & Service',
        category: 'General',
        durationMinutes: 45,
        bufferMinutes: 10,
        priceRwf: 15000,
        requiresResource: false,
        resourceType: 'none',
      },
    ],
  },
];

export const ENTRY_METHOD_META: Array<{
  id: EntryMethod;
  label: string;
  description: string;
}> = [
  { id: 'walk_in', label: 'Walk-in', description: 'Customer arrives physically at the branch' },
  { id: 'staff_registration', label: 'Staff registration', description: 'Receptionist or staff adds customer' },
  { id: 'qr_code', label: 'QR code check-in', description: 'Customer scans branch QR code on arrival' },
  { id: 'public_booking_link', label: 'Public booking link', description: 'Customer reserves online before arriving' },
  { id: 'phone_registration', label: 'Phone registration', description: 'Staff logs incoming telephone requests' },
  { id: 'whatsapp_assisted', label: 'WhatsApp-assisted', description: 'Staff converts WhatsApp chat requests' },
];

export const PAYMENT_METHOD_META: Array<{ id: PaymentMethod; label: string }> = [
  { id: 'mtn_momo', label: 'MTN MoMo' },
  { id: 'airtel_money', label: 'Airtel Money' },
  { id: 'cash', label: 'Cash (RWF)' },
  { id: 'card', label: 'Debit / Credit Card' },
  { id: 'bank_transfer', label: 'Bank Transfer' },
];

export const LOCKABLE_KEYS_META: Array<{
  key: LockableConfigKey;
  label: string;
  group: string;
}> = [
  { key: 'entryMethods', label: 'Customer entry methods', group: 'Entry' },
  { key: 'queue.organization', label: 'Queue organization', group: 'Queue' },
  { key: 'queue.allocation', label: 'Queue allocation rule', group: 'Queue' },
  { key: 'queue.assignmentControl', label: 'Assignment control', group: 'Queue' },
  { key: 'queue.visibility', label: 'Queue display visibility', group: 'Queue' },
  { key: 'queue.priorityEnabled', label: 'Priority handling toggle', group: 'Queue' },
  { key: 'appointments.mode', label: 'Appointment mode', group: 'Appointments' },
  { key: 'appointments.slotIntervalMinutes', label: 'Booking time interval', group: 'Appointments' },
  { key: 'appointments.confirmationRequired', label: 'Booking confirmation rule', group: 'Appointments' },
  { key: 'operations.paymentMethods', label: 'Accepted payment methods', group: 'Operations' },
  { key: 'operations.receiptEnabled', label: 'Receipt preference', group: 'Operations' },
];

export const ROLE_META: Record<
  BusinessRole,
  { label: string; scope: string; description: string }
> = {
  owner: {
    label: 'Business Owner',
    scope: 'Entire business',
    description: 'Full control over identity, templates, branches, billing, and permissions',
  },
  business_manager: {
    label: 'Business Manager',
    scope: 'Assigned business or branches',
    description: 'Oversees multi-branch operations with explicitly delegated permissions',
  },
  branch_manager: {
    label: 'Branch Manager',
    scope: 'Assigned branch',
    description: 'Edits local branch settings, workflow overrides, and staff assignments',
  },
  receptionist: {
    label: 'Receptionist',
    scope: 'Assigned branch',
    description: 'Customer registration and desk allocation inside assigned branch',
  },
  staff: {
    label: 'Barber / Stylist',
    scope: 'Assigned branch',
    description: 'Personal service delivery workflow and assigned service queue',
  },
  accountant: {
    label: 'Accountant',
    scope: 'Assigned business or branches',
    description: 'Scoped to financial records and audit review',
  },
};

export const PERMISSION_MATRIX: Array<{
  key: PermissionKey;
  label: string;
  matrix: Record<Exclude<BusinessRole, 'accountant'>, 'yes' | 'no' | 'delegated'>;
}> = [
  {
    key: 'view_business_profile',
    label: 'View business profile',
    matrix: { owner: 'yes', business_manager: 'yes', branch_manager: 'yes', receptionist: 'delegated', staff: 'delegated' },
  },
  {
    key: 'edit_business_identity',
    label: 'Edit business identity',
    matrix: { owner: 'yes', business_manager: 'delegated', branch_manager: 'no', receptionist: 'no', staff: 'no' },
  },
  {
    key: 'create_branch',
    label: 'Create branch',
    matrix: { owner: 'yes', business_manager: 'delegated', branch_manager: 'no', receptionist: 'no', staff: 'no' },
  },
  {
    key: 'edit_branch_settings',
    label: 'Edit branch settings',
    matrix: { owner: 'yes', business_manager: 'delegated', branch_manager: 'yes', receptionist: 'no', staff: 'no' },
  },
  {
    key: 'archive_branch',
    label: 'Archive branch',
    matrix: { owner: 'yes', business_manager: 'no', branch_manager: 'no', receptionist: 'no', staff: 'no' },
  },
  {
    key: 'manage_users',
    label: 'Manage business users',
    matrix: { owner: 'yes', business_manager: 'delegated', branch_manager: 'delegated', receptionist: 'no', staff: 'no' },
  },
  {
    key: 'assign_branch_staff',
    label: 'Assign branch staff',
    matrix: { owner: 'yes', business_manager: 'delegated', branch_manager: 'yes', receptionist: 'no', staff: 'no' },
  },
  {
    key: 'change_template',
    label: 'Change business template',
    matrix: { owner: 'yes', business_manager: 'delegated', branch_manager: 'no', receptionist: 'no', staff: 'no' },
  },
  {
    key: 'edit_branch_workflow',
    label: 'Edit branch workflow',
    matrix: { owner: 'yes', business_manager: 'delegated', branch_manager: 'yes', receptionist: 'no', staff: 'no' },
  },
  {
    key: 'manage_services',
    label: 'Manage service catalogue',
    matrix: { owner: 'yes', business_manager: 'delegated', branch_manager: 'delegated', receptionist: 'no', staff: 'no' },
  },
  {
    key: 'view_config_history',
    label: 'View configuration history',
    matrix: { owner: 'yes', business_manager: 'delegated', branch_manager: 'delegated', receptionist: 'no', staff: 'no' },
  },
];

export function getTemplateById(templateId: string): BusinessTemplate {
  return BUSINESS_TEMPLATES.find((t) => t.id === templateId) ?? BUSINESS_TEMPLATES[0];
}

export function getRecommendedTemplate(category: BusinessCategory): BusinessTemplate {
  return BUSINESS_TEMPLATES.find((t) => t.category === category) ?? BUSINESS_TEMPLATES[0];
}

export function formatRwf(amount: number): string {
  return `RWF ${amount.toLocaleString('en-US')}`;
}
