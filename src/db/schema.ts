import {
  pgTable,
  pgEnum,
  uuid,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  uniqueIndex,
  index,
} from 'drizzle-orm/pg-core';

export const userRoleEnum = pgEnum('user_role', ['SUPER_ADMIN', 'MOSQUE_ADMIN']);
export const genderEnum = pgEnum('gender', ['MALE', 'FEMALE']);
export const acceptedGenderEnum = pgEnum('accepted_gender', ['MALE', 'FEMALE', 'BOTH']);
export const programTypeEnum = pgEnum('program_type', [
  'PUBLIC_MEN',
  'PUBLIC_WOMEN',
  'MOTHER_CHILD',
  'FATHER_CHILD',
  'STUDENT_BOYS',
  'STUDENT_GIRLS',
]);
export const registrationStatusEnum = pgEnum('registration_status', [
  'PENDING',
  'APPROVED',
  'REJECTED',
  'CANCELLED',
]);
export const familyRoleEnum = pgEnum('family_role', ['PARENT', 'CHILD']);
export const cardTypeEnum = pgEnum('card_type', ['MOTAKAF', 'KHADEM']);
export const cardStatusEnum = pgEnum('card_status', ['ACTIVE', 'REVOKED']);
export const paymentStatusEnum = pgEnum('payment_status', [
  'NOT_REQUIRED',
  'UNPAID',
  'RECEIPT_UPLOADED',
  'PAID',
]);
export const smsStatusEnum = pgEnum('sms_status', ['QUEUED', 'SENT', 'FAILED']);
export const surveyScopeEnum = pgEnum('survey_scope', ['MOSQUE_ONLY', 'COUNTY_WIDE']);
export const surveyStatusEnum = pgEnum('survey_status', ['DRAFT', 'ACTIVE', 'CLOSED']);
export const surveyQuestionTypeEnum = pgEnum('survey_question_type', [
  'SINGLE_CHOICE',
  'MULTI_CHOICE',
  'RATING',
  'TEXT',
]);

export const users = pgTable('users', {
  id: uuid('id').defaultRandom().primaryKey(),
  fullName: text('full_name').notNull(),
  username: text('username').notNull().unique(),
  mobile: text('mobile'),
  passwordHash: text('password_hash').notNull(),
  role: userRoleEnum('role').notNull(),
  isActive: boolean('is_active').notNull().default(true),
  failedLoginAttempts: integer('failed_login_attempts').notNull().default(0),
  lockedUntil: timestamp('locked_until', { withTimezone: true }),
  lastLoginAt: timestamp('last_login_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const adminSessions = pgTable(
  'admin_sessions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull().unique(),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('admin_sessions_user_idx').on(table.userId)]
);

export const cycles = pgTable('cycles', {
  id: uuid('id').defaultRandom().primaryKey(),
  title: text('title').notNull(),
  jalaliYear: integer('jalali_year').notNull(),
  startDate: timestamp('start_date', { withTimezone: true }).notNull(),
  endDate: timestamp('end_date', { withTimezone: true }).notNull(),
  registrationStartsAt: timestamp('registration_starts_at', { withTimezone: true }).notNull(),
  registrationEndsAt: timestamp('registration_ends_at', { withTimezone: true }).notNull(),
  isActive: boolean('is_active').notNull().default(false),
  isArchived: boolean('is_archived').notNull().default(false),
  description: text('description'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const mosques = pgTable('mosques', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: text('name').notNull(),
  address: text('address').notNull(),
  phone: text('phone'),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const mosqueAdmins = pgTable(
  'mosque_admins',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    mosqueId: uuid('mosque_id')
      .notNull()
      .references(() => mosques.id, { onDelete: 'cascade' }),
    isActive: boolean('is_active').notNull().default(true),
    assignedAt: timestamp('assigned_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('mosque_admins_user_mosque_uidx').on(table.userId, table.mosqueId),
    index('mosque_admins_mosque_idx').on(table.mosqueId),
  ]
);

export const cycleMosques = pgTable(
  'cycle_mosques',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    cycleId: uuid('cycle_id')
      .notNull()
      .references(() => cycles.id, { onDelete: 'cascade' }),
    mosqueId: uuid('mosque_id')
      .notNull()
      .references(() => mosques.id, { onDelete: 'cascade' }),
    programType: programTypeEnum('program_type').notNull(),
    titleSuffix: text('title_suffix'),
    acceptedGender: acceptedGenderEnum('accepted_gender').notNull(),
    minAge: integer('min_age').notNull().default(7),
    maxAge: integer('max_age').notNull().default(99),
    capacity: integer('capacity').notNull(),
    feeToman: integer('fee_toman').notNull().default(0),
    description: text('description'),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('cycle_mosques_cycle_idx').on(table.cycleId),
    index('cycle_mosques_mosque_idx').on(table.mosqueId),
  ]
);

export const pardisPhases = pgTable('pardis_phases', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: text('name').notNull().unique(),
  sortOrder: integer('sort_order').notNull().default(0),
  isActive: boolean('is_active').notNull().default(true),
});

export const members = pgTable('members', {
  id: uuid('id').defaultRandom().primaryKey(),
  mobile: text('mobile').notNull().unique(),
  fullName: text('full_name'),
  firstName: text('first_name'),
  lastName: text('last_name'),
  nationalCode: text('national_code'),
  birthDateJalali: text('birth_date_jalali'),
  gender: genderEnum('gender'),
  phaseId: uuid('phase_id').references(() => pardisPhases.id, { onDelete: 'set null' }),
  parentMobile: text('parent_mobile'),
  profileCompleted: boolean('profile_completed').notNull().default(false),
  isActive: boolean('is_active').notNull().default(true),
  lastLoginAt: timestamp('last_login_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const memberOtpCodes = pgTable(
  'member_otp_codes',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    mobile: text('mobile').notNull(),
    codeHash: text('code_hash').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    attempts: integer('attempts').notNull().default(0),
    consumedAt: timestamp('consumed_at', { withTimezone: true }),
    ipAddress: text('ip_address'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('member_otp_mobile_idx').on(table.mobile, table.createdAt)]
);

export const memberSessions = pgTable(
  'member_sessions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    memberId: uuid('member_id')
      .notNull()
      .references(() => members.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull().unique(),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('member_sessions_member_idx').on(table.memberId)]
);

export type PaymentMethod = 'CARD_TO_CARD' | 'AT_MOSQUE' | 'FREE';
export type PaymentStatus =
  | 'PAY_AT_MOSQUE'
  | 'RECEIPT_SUBMITTED'
  | 'PAID'
  | 'RECEIPT_REJECTED'
  | 'FREE';

export const registrations = pgTable(
  'registrations',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    trackingCode: text('tracking_code').notNull().unique(),
    memberId: uuid('member_id').references(() => members.id, { onDelete: 'set null' }),
    cycleId: uuid('cycle_id')
      .notNull()
      .references(() => cycles.id, { onDelete: 'restrict' }),
    cycleMosqueId: uuid('cycle_mosque_id')
      .notNull()
      .references(() => cycleMosques.id, { onDelete: 'restrict' }),
    mosqueId: uuid('mosque_id')
      .notNull()
      .references(() => mosques.id, { onDelete: 'restrict' }),
    firstName: text('first_name').notNull(),
    lastName: text('last_name').notNull(),
    nationalCode: text('national_code').notNull(),
    birthDate: timestamp('birth_date', { withTimezone: true }).notNull(),
    birthDateJalali: text('birth_date_jalali').notNull(),
    computedAge: integer('computed_age').notNull(),
    gender: genderEnum('gender').notNull(),
    mobile: text('mobile').notNull(),
    phaseId: uuid('phase_id')
      .notNull()
      .references(() => pardisPhases.id, { onDelete: 'restrict' }),
    parentMobile: text('parent_mobile'),
    photoPath: text('photo_path'),
    familyGroupId: uuid('family_group_id'),
    familyRole: familyRoleEnum('family_role'),
    extraInfo: jsonb('extra_info').$type<Record<string, unknown>>().notNull().default({}),
    status: registrationStatusEnum('status').notNull().default('PENDING'),
    statusReason: text('status_reason'),
    reviewedBy: uuid('reviewed_by').references(() => users.id, { onDelete: 'set null' }),
    reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
    isAttendanceConfirmed: boolean('is_attendance_confirmed').notNull().default(false),
    isDuplicateOverride: boolean('is_duplicate_override').notNull().default(false),
    feeSnapshotToman: integer('fee_snapshot_toman').notNull().default(0),
    paymentMethod: text('payment_method').$type<PaymentMethod>().notNull().default('AT_MOSQUE'),
    paymentStatus: text('payment_status').$type<PaymentStatus>().notNull().default('PAY_AT_MOSQUE'),
    paymentReceiptData: text('payment_receipt_data'),
    paymentReference: text('payment_reference'),
    paymentVerifiedBy: uuid('payment_verified_by').references(() => users.id, {
      onDelete: 'set null',
    }),
    paymentVerifiedAt: timestamp('payment_verified_at', { withTimezone: true }),
    paymentRejectReason: text('payment_reject_reason'),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    deletedBy: uuid('deleted_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('registrations_cycle_mosque_status_idx').on(
      table.cycleId,
      table.mosqueId,
      table.status
    ),
    index('registrations_cycle_national_idx').on(table.cycleId, table.nationalCode),
    index('registrations_family_group_idx').on(table.familyGroupId),
    index('registrations_member_idx').on(table.memberId),
  ]
);

export const payments = pgTable('payments', {
  id: uuid('id').defaultRandom().primaryKey(),
  registrationId: uuid('registration_id')
    .notNull()
    .references(() => registrations.id, { onDelete: 'cascade' }),
  amountToman: integer('amount_toman').notNull(),
  method: text('method').notNull(),
  receiptImagePath: text('receipt_image_path'),
  trackingRef: text('tracking_ref'),
  status: paymentStatusEnum('status').notNull().default('UNPAID'),
  verifiedBy: uuid('verified_by').references(() => users.id, { onDelete: 'set null' }),
  verifiedAt: timestamp('verified_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export interface CardTemplateConfig {
  primaryColor: string;
  accentColor: string;
  textColor: string;
  headerTitle: string;
  subtitle: string;
  footerText: string;
  showPhoto: boolean;
  showProgramType: boolean;
}

export const cardTemplates = pgTable(
  'card_templates',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    cycleId: uuid('cycle_id').references(() => cycles.id, { onDelete: 'cascade' }),
    mosqueId: uuid('mosque_id').references(() => mosques.id, { onDelete: 'cascade' }),
    cardType: cardTypeEnum('card_type').notNull().default('MOTAKAF'),
    name: text('name').notNull(),
    logoPath: text('logo_path'),
    backgroundImagePath: text('background_image_path'),
    config: jsonb('config').$type<CardTemplateConfig>().notNull(),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('card_templates_lookup_idx').on(table.cycleId, table.mosqueId, table.cardType)]
);

export const issuedCards = pgTable(
  'issued_cards',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    cycleId: uuid('cycle_id')
      .notNull()
      .references(() => cycles.id, { onDelete: 'restrict' }),
    mosqueId: uuid('mosque_id')
      .notNull()
      .references(() => mosques.id, { onDelete: 'restrict' }),
    cardType: cardTypeEnum('card_type').notNull().default('MOTAKAF'),
    registrationId: uuid('registration_id').references(() => registrations.id, {
      onDelete: 'cascade',
    }),
    servantId: uuid('servant_id').references(() => servants.id, {
      onDelete: 'cascade',
    }),
    cardNumber: text('card_number').notNull().unique(),
    verifyToken: text('verify_token').notNull().unique(),
    templateId: uuid('template_id')
      .notNull()
      .references(() => cardTemplates.id, { onDelete: 'restrict' }),
    status: cardStatusEnum('status').notNull().default('ACTIVE'),
    issuedBy: uuid('issued_by').references(() => users.id, { onDelete: 'set null' }),
    issuedAt: timestamp('issued_at', { withTimezone: true }).notNull().defaultNow(),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
  },
  (table) => [
    index('issued_cards_registration_idx').on(table.registrationId),
    index('issued_cards_servant_idx').on(table.servantId),
    index('issued_cards_mosque_cycle_idx').on(table.mosqueId, table.cycleId),
  ]
);

export const servants = pgTable(
  'servants',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    trackingCode: text('tracking_code').notNull().unique(),
    cycleId: uuid('cycle_id')
      .notNull()
      .references(() => cycles.id, { onDelete: 'restrict' }),
    mosqueId: uuid('mosque_id').references(() => mosques.id, { onDelete: 'restrict' }),
    firstName: text('first_name').notNull(),
    lastName: text('last_name').notNull(),
    nationalCode: text('national_code').notNull(),
    gender: genderEnum('gender').notNull(),
    mobile: text('mobile').notNull(),
    photoPath: text('photo_path'),
    roleTitle: text('role_title').notNull(),
    notes: text('notes'),
    extraInfo: jsonb('extra_info').$type<Record<string, unknown>>().notNull().default({}),
    status: registrationStatusEnum('status').notNull().default('PENDING'),
    statusReason: text('status_reason'),
    reviewedBy: uuid('reviewed_by').references(() => users.id, { onDelete: 'set null' }),
    reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    deletedBy: uuid('deleted_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('servants_cycle_mosque_status_idx').on(table.cycleId, table.mosqueId, table.status),
    index('servants_cycle_national_idx').on(table.cycleId, table.nationalCode),
  ]
);

export interface SurveyTargetConfig {
  targetAllMosques?: boolean;
  mosqueIds?: string[];
  gender?: 'ALL' | 'MALE' | 'FEMALE';
}

export const surveys = pgTable(
  'surveys',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    cycleId: uuid('cycle_id')
      .notNull()
      .references(() => cycles.id, { onDelete: 'cascade' }),
    scope: surveyScopeEnum('scope').notNull(),
    ownerMosqueId: uuid('owner_mosque_id').references(() => mosques.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    description: text('description'),
    targetDay: text('target_day'),
    isMandatory: boolean('is_mandatory').notNull().default(false),
    isAnonymous: boolean('is_anonymous').notNull().default(true),
    allowMultipleResponses: boolean('allow_multiple_responses').notNull().default(false),
    startsAt: timestamp('starts_at', { withTimezone: true }).notNull(),
    endsAt: timestamp('ends_at', { withTimezone: true }).notNull(),
    targetConfig: jsonb('target_config').$type<SurveyTargetConfig>().notNull().default({}),
    status: surveyStatusEnum('status').notNull().default('ACTIVE'),
    publicSlug: text('public_slug').notNull().unique(),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('surveys_cycle_scope_idx').on(table.cycleId, table.scope, table.ownerMosqueId)]
);

export const surveyQuestions = pgTable(
  'survey_questions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    surveyId: uuid('survey_id')
      .notNull()
      .references(() => surveys.id, { onDelete: 'cascade' }),
    questionText: text('question_text').notNull(),
    questionType: surveyQuestionTypeEnum('question_type').notNull(),
    options: jsonb('options').$type<string[]>().notNull().default([]),
    isRequired: boolean('is_required').notNull().default(true),
    sortOrder: integer('sort_order').notNull().default(0),
  },
  (table) => [index('survey_questions_survey_idx').on(table.surveyId, table.sortOrder)]
);

export const surveyResponses = pgTable(
  'survey_responses',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    surveyId: uuid('survey_id')
      .notNull()
      .references(() => surveys.id, { onDelete: 'cascade' }),
    cycleId: uuid('cycle_id')
      .notNull()
      .references(() => cycles.id, { onDelete: 'cascade' }),
    mosqueId: uuid('mosque_id').references(() => mosques.id, { onDelete: 'set null' }),
    registrationId: uuid('registration_id').references(() => registrations.id, {
      onDelete: 'set null',
    }),
    respondentHash: text('respondent_hash'),
    submittedAt: timestamp('submitted_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('survey_responses_survey_idx').on(table.surveyId),
    index('survey_responses_hash_idx').on(table.surveyId, table.respondentHash),
  ]
);

export const surveyAnswers = pgTable(
  'survey_answers',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    responseId: uuid('response_id')
      .notNull()
      .references(() => surveyResponses.id, { onDelete: 'cascade' }),
    questionId: uuid('question_id')
      .notNull()
      .references(() => surveyQuestions.id, { onDelete: 'cascade' }),
    selectedOptions: jsonb('selected_options').$type<string[]>().notNull().default([]),
    ratingValue: integer('rating_value'),
    textValue: text('text_value'),
  },
  (table) => [index('survey_answers_response_idx').on(table.responseId)]
);

export const certificates = pgTable(
  'certificates',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    cycleId: uuid('cycle_id')
      .notNull()
      .references(() => cycles.id, { onDelete: 'restrict' }),
    mosqueId: uuid('mosque_id')
      .notNull()
      .references(() => mosques.id, { onDelete: 'restrict' }),
    registrationId: uuid('registration_id')
      .notNull()
      .unique()
      .references(() => registrations.id, { onDelete: 'cascade' }),
    certificateNumber: text('certificate_number').notNull().unique(),
    officialText: text('official_text').notNull(),
    issuedBy: uuid('issued_by').references(() => users.id, { onDelete: 'set null' }),
    issuedAt: timestamp('issued_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('certificates_cycle_mosque_idx').on(table.cycleId, table.mosqueId)]
);

export const smsTemplates = pgTable('sms_templates', {
  key: text('key').primaryKey(),
  title: text('title').notNull(),
  bodyTemplate: text('body_template').notNull(),
  isActive: boolean('is_active').notNull().default(true),
  updatedBy: uuid('updated_by').references(() => users.id, { onDelete: 'set null' }),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const smsLogs = pgTable(
  'sms_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    cycleId: uuid('cycle_id').references(() => cycles.id, { onDelete: 'set null' }),
    mosqueId: uuid('mosque_id').references(() => mosques.id, { onDelete: 'set null' }),
    recipientMobile: text('recipient_mobile').notNull(),
    templateKey: text('template_key').notNull(),
    messageBody: text('message_body').notNull(),
    providerName: text('provider_name').notNull().default('sandbox'),
    providerMessageId: text('provider_message_id'),
    status: smsStatusEnum('status').notNull().default('QUEUED'),
    errorMessage: text('error_message'),
    sentAt: timestamp('sent_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('sms_logs_cycle_idx').on(table.cycleId)]
);

export const auditLogs = pgTable(
  'audit_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    actorUserId: uuid('actor_user_id').references(() => users.id, { onDelete: 'set null' }),
    actorRole: text('actor_role').notNull(),
    mosqueId: uuid('mosque_id').references(() => mosques.id, { onDelete: 'set null' }),
    action: text('action').notNull(),
    entityType: text('entity_type').notNull(),
    entityId: text('entity_id').notNull(),
    beforeData: jsonb('before_data').$type<Record<string, unknown> | null>(),
    afterData: jsonb('after_data').$type<Record<string, unknown> | null>(),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('audit_logs_created_idx').on(table.createdAt),
    index('audit_logs_mosque_idx').on(table.mosqueId),
  ]
);

export const systemSettings = pgTable('system_settings', {
  key: text('key').primaryKey(),
  value: jsonb('value').$type<unknown>().notNull(),
  description: text('description'),
  updatedBy: uuid('updated_by').references(() => users.id, { onDelete: 'set null' }),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});
