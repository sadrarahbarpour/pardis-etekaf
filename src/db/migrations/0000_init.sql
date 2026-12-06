CREATE TYPE "user_role" AS ENUM ('SUPER_ADMIN', 'MOSQUE_ADMIN');
CREATE TYPE "gender" AS ENUM ('MALE', 'FEMALE');
CREATE TYPE "accepted_gender" AS ENUM ('MALE', 'FEMALE', 'BOTH');
CREATE TYPE "program_type" AS ENUM (
  'PUBLIC_MEN',
  'PUBLIC_WOMEN',
  'MOTHER_CHILD',
  'FATHER_CHILD',
  'STUDENT_BOYS',
  'STUDENT_GIRLS'
);
CREATE TYPE "registration_status" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED');
CREATE TYPE "family_role" AS ENUM ('PARENT', 'CHILD');
CREATE TYPE "card_type" AS ENUM ('MOTAKAF', 'KHADEM');
CREATE TYPE "card_status" AS ENUM ('ACTIVE', 'REVOKED');
CREATE TYPE "payment_status" AS ENUM ('NOT_REQUIRED', 'UNPAID', 'RECEIPT_UPLOADED', 'PAID');
CREATE TYPE "sms_status" AS ENUM ('QUEUED', 'SENT', 'FAILED');

CREATE TABLE "users" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "full_name" text NOT NULL,
  "username" text NOT NULL UNIQUE,
  "mobile" text,
  "password_hash" text NOT NULL,
  "role" "user_role" NOT NULL,
  "is_active" boolean DEFAULT true NOT NULL,
  "failed_login_attempts" integer DEFAULT 0 NOT NULL,
  "locked_until" timestamp with time zone,
  "last_login_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "admin_sessions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "token_hash" text NOT NULL UNIQUE,
  "ip_address" text,
  "user_agent" text,
  "expires_at" timestamp with time zone NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE INDEX "admin_sessions_user_idx" ON "admin_sessions" ("user_id");

CREATE TABLE "cycles" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "title" text NOT NULL,
  "jalali_year" integer NOT NULL,
  "start_date" timestamp with time zone NOT NULL,
  "end_date" timestamp with time zone NOT NULL,
  "registration_starts_at" timestamp with time zone NOT NULL,
  "registration_ends_at" timestamp with time zone NOT NULL,
  "is_active" boolean DEFAULT false NOT NULL,
  "is_archived" boolean DEFAULT false NOT NULL,
  "description" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "mosques" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "name" text NOT NULL,
  "address" text NOT NULL,
  "phone" text,
  "is_active" boolean DEFAULT true NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "mosque_admins" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "mosque_id" uuid NOT NULL REFERENCES "mosques"("id") ON DELETE CASCADE,
  "is_active" boolean DEFAULT true NOT NULL,
  "assigned_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE UNIQUE INDEX "mosque_admins_user_mosque_uidx" ON "mosque_admins" ("user_id", "mosque_id");
CREATE INDEX "mosque_admins_mosque_idx" ON "mosque_admins" ("mosque_id");

CREATE TABLE "cycle_mosques" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "cycle_id" uuid NOT NULL REFERENCES "cycles"("id") ON DELETE CASCADE,
  "mosque_id" uuid NOT NULL REFERENCES "mosques"("id") ON DELETE CASCADE,
  "program_type" "program_type" NOT NULL,
  "title_suffix" text,
  "accepted_gender" "accepted_gender" NOT NULL,
  "min_age" integer DEFAULT 7 NOT NULL,
  "max_age" integer DEFAULT 99 NOT NULL,
  "capacity" integer NOT NULL,
  "fee_toman" integer DEFAULT 0 NOT NULL,
  "description" text,
  "is_active" boolean DEFAULT true NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE INDEX "cycle_mosques_cycle_idx" ON "cycle_mosques" ("cycle_id");
CREATE INDEX "cycle_mosques_mosque_idx" ON "cycle_mosques" ("mosque_id");

CREATE TABLE "pardis_phases" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "name" text NOT NULL UNIQUE,
  "sort_order" integer DEFAULT 0 NOT NULL,
  "is_active" boolean DEFAULT true NOT NULL
);

CREATE TABLE "registrations" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tracking_code" text NOT NULL UNIQUE,
  "cycle_id" uuid NOT NULL REFERENCES "cycles"("id") ON DELETE RESTRICT,
  "cycle_mosque_id" uuid NOT NULL REFERENCES "cycle_mosques"("id") ON DELETE RESTRICT,
  "mosque_id" uuid NOT NULL REFERENCES "mosques"("id") ON DELETE RESTRICT,
  "first_name" text NOT NULL,
  "last_name" text NOT NULL,
  "national_code" text NOT NULL,
  "birth_date" timestamp with time zone NOT NULL,
  "birth_date_jalali" text NOT NULL,
  "computed_age" integer NOT NULL,
  "gender" "gender" NOT NULL,
  "mobile" text NOT NULL,
  "phase_id" uuid NOT NULL REFERENCES "pardis_phases"("id") ON DELETE RESTRICT,
  "parent_mobile" text,
  "photo_path" text,
  "family_group_id" uuid,
  "family_role" "family_role",
  "extra_info" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "status" "registration_status" DEFAULT 'PENDING' NOT NULL,
  "status_reason" text,
  "reviewed_by" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "reviewed_at" timestamp with time zone,
  "is_attendance_confirmed" boolean DEFAULT false NOT NULL,
  "is_duplicate_override" boolean DEFAULT false NOT NULL,
  "fee_snapshot_toman" integer DEFAULT 0 NOT NULL,
  "payment_status" "payment_status" DEFAULT 'NOT_REQUIRED' NOT NULL,
  "deleted_at" timestamp with time zone,
  "deleted_by" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE INDEX "registrations_cycle_mosque_status_idx" ON "registrations" ("cycle_id", "mosque_id", "status");
CREATE INDEX "registrations_cycle_national_idx" ON "registrations" ("cycle_id", "national_code");
CREATE INDEX "registrations_family_group_idx" ON "registrations" ("family_group_id");
CREATE UNIQUE INDEX "registrations_cycle_national_unique_idx"
  ON "registrations" ("cycle_id", "national_code")
  WHERE "deleted_at" IS NULL AND "status" <> 'CANCELLED' AND "is_duplicate_override" = false;

CREATE TABLE "payments" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "registration_id" uuid NOT NULL REFERENCES "registrations"("id") ON DELETE CASCADE,
  "amount_toman" integer NOT NULL,
  "method" text NOT NULL,
  "receipt_image_path" text,
  "tracking_ref" text,
  "status" "payment_status" DEFAULT 'UNPAID' NOT NULL,
  "verified_by" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "verified_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "card_templates" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "cycle_id" uuid REFERENCES "cycles"("id") ON DELETE CASCADE,
  "mosque_id" uuid REFERENCES "mosques"("id") ON DELETE CASCADE,
  "card_type" "card_type" DEFAULT 'MOTAKAF' NOT NULL,
  "name" text NOT NULL,
  "logo_path" text,
  "background_image_path" text,
  "config" jsonb NOT NULL,
  "is_active" boolean DEFAULT true NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE INDEX "card_templates_lookup_idx" ON "card_templates" ("cycle_id", "mosque_id", "card_type");

CREATE TABLE "issued_cards" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "cycle_id" uuid NOT NULL REFERENCES "cycles"("id") ON DELETE RESTRICT,
  "mosque_id" uuid NOT NULL REFERENCES "mosques"("id") ON DELETE RESTRICT,
  "card_type" "card_type" DEFAULT 'MOTAKAF' NOT NULL,
  "registration_id" uuid REFERENCES "registrations"("id") ON DELETE CASCADE,
  "card_number" text NOT NULL UNIQUE,
  "verify_token" text NOT NULL UNIQUE,
  "template_id" uuid NOT NULL REFERENCES "card_templates"("id") ON DELETE RESTRICT,
  "status" "card_status" DEFAULT 'ACTIVE' NOT NULL,
  "issued_by" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "issued_at" timestamp with time zone DEFAULT now() NOT NULL,
  "revoked_at" timestamp with time zone
);
CREATE INDEX "issued_cards_registration_idx" ON "issued_cards" ("registration_id");
CREATE INDEX "issued_cards_mosque_cycle_idx" ON "issued_cards" ("mosque_id", "cycle_id");

CREATE TABLE "sms_logs" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "cycle_id" uuid REFERENCES "cycles"("id") ON DELETE SET NULL,
  "mosque_id" uuid REFERENCES "mosques"("id") ON DELETE SET NULL,
  "recipient_mobile" text NOT NULL,
  "template_key" text NOT NULL,
  "message_body" text NOT NULL,
  "provider_name" text DEFAULT 'sandbox' NOT NULL,
  "provider_message_id" text,
  "status" "sms_status" DEFAULT 'QUEUED' NOT NULL,
  "error_message" text,
  "sent_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE INDEX "sms_logs_cycle_idx" ON "sms_logs" ("cycle_id");

CREATE TABLE "audit_logs" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "actor_user_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "actor_role" text NOT NULL,
  "mosque_id" uuid REFERENCES "mosques"("id") ON DELETE SET NULL,
  "action" text NOT NULL,
  "entity_type" text NOT NULL,
  "entity_id" text NOT NULL,
  "before_data" jsonb,
  "after_data" jsonb,
  "ip_address" text,
  "user_agent" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE INDEX "audit_logs_created_idx" ON "audit_logs" ("created_at");
CREATE INDEX "audit_logs_mosque_idx" ON "audit_logs" ("mosque_id");

CREATE TABLE "system_settings" (
  "key" text PRIMARY KEY NOT NULL,
  "value" jsonb NOT NULL,
  "description" text,
  "updated_by" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
