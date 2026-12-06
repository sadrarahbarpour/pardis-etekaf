CREATE TYPE "survey_scope" AS ENUM ('MOSQUE_ONLY', 'COUNTY_WIDE');
CREATE TYPE "survey_status" AS ENUM ('DRAFT', 'ACTIVE', 'CLOSED');
CREATE TYPE "survey_question_type" AS ENUM ('SINGLE_CHOICE', 'MULTI_CHOICE', 'RATING', 'TEXT');

CREATE TABLE "servants" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tracking_code" text NOT NULL UNIQUE,
  "cycle_id" uuid NOT NULL REFERENCES "cycles"("id") ON DELETE RESTRICT,
  "mosque_id" uuid REFERENCES "mosques"("id") ON DELETE RESTRICT,
  "first_name" text NOT NULL,
  "last_name" text NOT NULL,
  "national_code" text NOT NULL,
  "gender" "gender" NOT NULL,
  "mobile" text NOT NULL,
  "photo_path" text,
  "role_title" text NOT NULL,
  "notes" text,
  "extra_info" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "status" "registration_status" DEFAULT 'PENDING' NOT NULL,
  "status_reason" text,
  "reviewed_by" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "reviewed_at" timestamp with time zone,
  "deleted_at" timestamp with time zone,
  "deleted_by" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE INDEX "servants_cycle_mosque_status_idx" ON "servants" ("cycle_id", "mosque_id", "status");
CREATE INDEX "servants_cycle_national_idx" ON "servants" ("cycle_id", "national_code");
CREATE UNIQUE INDEX "servants_cycle_national_unique_idx"
  ON "servants" ("cycle_id", "national_code")
  WHERE "deleted_at" IS NULL AND "status" <> 'CANCELLED';

ALTER TABLE "issued_cards"
  ADD COLUMN "servant_id" uuid REFERENCES "servants"("id") ON DELETE CASCADE;
CREATE INDEX "issued_cards_servant_idx" ON "issued_cards" ("servant_id");

CREATE TABLE "surveys" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "cycle_id" uuid NOT NULL REFERENCES "cycles"("id") ON DELETE CASCADE,
  "scope" "survey_scope" NOT NULL,
  "owner_mosque_id" uuid REFERENCES "mosques"("id") ON DELETE CASCADE,
  "title" text NOT NULL,
  "description" text,
  "target_day" text,
  "is_mandatory" boolean DEFAULT false NOT NULL,
  "is_anonymous" boolean DEFAULT true NOT NULL,
  "allow_multiple_responses" boolean DEFAULT false NOT NULL,
  "starts_at" timestamp with time zone NOT NULL,
  "ends_at" timestamp with time zone NOT NULL,
  "target_config" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "status" "survey_status" DEFAULT 'ACTIVE' NOT NULL,
  "public_slug" text NOT NULL UNIQUE,
  "created_by" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE INDEX "surveys_cycle_scope_idx" ON "surveys" ("cycle_id", "scope", "owner_mosque_id");

CREATE TABLE "survey_questions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "survey_id" uuid NOT NULL REFERENCES "surveys"("id") ON DELETE CASCADE,
  "question_text" text NOT NULL,
  "question_type" "survey_question_type" NOT NULL,
  "options" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "is_required" boolean DEFAULT true NOT NULL,
  "sort_order" integer DEFAULT 0 NOT NULL
);
CREATE INDEX "survey_questions_survey_idx" ON "survey_questions" ("survey_id", "sort_order");

CREATE TABLE "survey_responses" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "survey_id" uuid NOT NULL REFERENCES "surveys"("id") ON DELETE CASCADE,
  "cycle_id" uuid NOT NULL REFERENCES "cycles"("id") ON DELETE CASCADE,
  "mosque_id" uuid REFERENCES "mosques"("id") ON DELETE SET NULL,
  "registration_id" uuid REFERENCES "registrations"("id") ON DELETE SET NULL,
  "respondent_hash" text,
  "submitted_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE INDEX "survey_responses_survey_idx" ON "survey_responses" ("survey_id");
CREATE INDEX "survey_responses_hash_idx" ON "survey_responses" ("survey_id", "respondent_hash");

CREATE TABLE "survey_answers" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "response_id" uuid NOT NULL REFERENCES "survey_responses"("id") ON DELETE CASCADE,
  "question_id" uuid NOT NULL REFERENCES "survey_questions"("id") ON DELETE CASCADE,
  "selected_options" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "rating_value" integer,
  "text_value" text
);
CREATE INDEX "survey_answers_response_idx" ON "survey_answers" ("response_id");

CREATE TABLE "certificates" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "cycle_id" uuid NOT NULL REFERENCES "cycles"("id") ON DELETE RESTRICT,
  "mosque_id" uuid NOT NULL REFERENCES "mosques"("id") ON DELETE RESTRICT,
  "registration_id" uuid NOT NULL UNIQUE REFERENCES "registrations"("id") ON DELETE CASCADE,
  "certificate_number" text NOT NULL UNIQUE,
  "official_text" text NOT NULL,
  "issued_by" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "issued_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE INDEX "certificates_cycle_mosque_idx" ON "certificates" ("cycle_id", "mosque_id");

CREATE TABLE "sms_templates" (
  "key" text PRIMARY KEY NOT NULL,
  "title" text NOT NULL,
  "body_template" text NOT NULL,
  "is_active" boolean DEFAULT true NOT NULL,
  "updated_by" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
