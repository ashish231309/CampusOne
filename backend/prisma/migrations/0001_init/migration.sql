-- CampusOne PostgreSQL Schema Migration (0001_init)

DO $$ BEGIN CREATE TYPE "UserRole" AS ENUM ('student', 'faculty', 'authority', 'admin'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "UserStatus" AS ENUM ('active', 'blocked'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "DeviceType" AS ENUM ('classroom', 'lab', 'library'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "AttendanceSource" AS ENUM ('biometric', 'manual', 'qr_event'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "AttendanceStatus" AS ENUM ('present', 'absent', 'late', 'excused', 'entry', 'exit'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "ExamType" AS ENUM ('class_test', 'assignment', 'sessional', 'end_sem'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "FeeStatus" AS ENUM ('pending', 'partial', 'paid', 'overdue'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "FineStatus" AS ENUM ('unpaid', 'paid', 'waived'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "NoticeType" AS ENUM ('notice', 'reschedule', 'event', 'alert'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "ExamFormStatus" AS ENUM ('pending', 'approved', 'rejected'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "DisciplinaryActionType" AS ENUM ('block', 'restrict', 'unblock'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "users" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "password_hash" TEXT NOT NULL,
  "role" "UserRole" NOT NULL,
  "department_scope" TEXT,
  "status" "UserStatus" NOT NULL DEFAULT 'active',
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "users_email_key" ON "users"("email");
CREATE INDEX IF NOT EXISTS "users_role_idx" ON "users"("role");
CREATE INDEX IF NOT EXISTS "users_status_idx" ON "users"("status");
CREATE INDEX IF NOT EXISTS "users_department_scope_idx" ON "users"("department_scope");

CREATE TABLE IF NOT EXISTS "refresh_tokens" (
  "id" TEXT NOT NULL,
  "user_id" TEXT NOT NULL,
  "token_hash" TEXT NOT NULL,
  "family_id" TEXT NOT NULL,
  "expires_at" TIMESTAMP(3) NOT NULL,
  "revoked_at" TIMESTAMP(3),
  "replaced_by_id" TEXT,
  "user_agent" TEXT,
  "ip_address" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "refresh_tokens_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "refresh_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "refresh_tokens_token_hash_key" ON "refresh_tokens"("token_hash");
CREATE INDEX IF NOT EXISTS "refresh_tokens_user_id_idx" ON "refresh_tokens"("user_id");
CREATE INDEX IF NOT EXISTS "refresh_tokens_family_id_idx" ON "refresh_tokens"("family_id");
CREATE INDEX IF NOT EXISTS "refresh_tokens_expires_at_idx" ON "refresh_tokens"("expires_at");

CREATE TABLE IF NOT EXISTS "departments" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "code" TEXT NOT NULL,
  CONSTRAINT "departments_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "departments_name_key" ON "departments"("name");
CREATE UNIQUE INDEX IF NOT EXISTS "departments_code_key" ON "departments"("code");

CREATE TABLE IF NOT EXISTS "classes" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "department_id" TEXT NOT NULL,
  "program" TEXT NOT NULL,
  "year" INTEGER NOT NULL,
  "section" TEXT NOT NULL,
  "room" TEXT,
  "academic_year" TEXT NOT NULL DEFAULT '2026-27',
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "classes_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "classes_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "departments"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "classes_dept_program_year_sec_key" ON "classes"("department_id", "program", "year", "section");
CREATE INDEX IF NOT EXISTS "classes_department_id_idx" ON "classes"("department_id");

CREATE TABLE IF NOT EXISTS "students" (
  "id" TEXT NOT NULL,
  "user_id" TEXT NOT NULL,
  "roll_no" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "year" INTEGER NOT NULL,
  "course" TEXT NOT NULL,
  "section" TEXT NOT NULL,
  "department" TEXT NOT NULL,
  "class_id" TEXT,
  "contact_info" JSONB,
  "fingerprint_template_ref" TEXT,
  CONSTRAINT "students_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "students_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "students_class_id_fkey" FOREIGN KEY ("class_id") REFERENCES "classes"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "students_user_id_key" ON "students"("user_id");
CREATE UNIQUE INDEX IF NOT EXISTS "students_roll_no_key" ON "students"("roll_no");
CREATE UNIQUE INDEX IF NOT EXISTS "students_fingerprint_template_ref_key" ON "students"("fingerprint_template_ref");
CREATE INDEX IF NOT EXISTS "students_department_year_idx" ON "students"("department", "year");
CREATE INDEX IF NOT EXISTS "students_course_section_idx" ON "students"("course", "section");
CREATE INDEX IF NOT EXISTS "students_class_id_idx" ON "students"("class_id");

CREATE TABLE IF NOT EXISTS "faculty" (
  "id" TEXT NOT NULL,
  "user_id" TEXT NOT NULL,
  "department" TEXT NOT NULL,
  "designation" TEXT NOT NULL,
  CONSTRAINT "faculty_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "faculty_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "faculty_user_id_key" ON "faculty"("user_id");
CREATE INDEX IF NOT EXISTS "faculty_department_idx" ON "faculty"("department");

CREATE TABLE IF NOT EXISTS "courses" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "code" TEXT NOT NULL,
  "department_id" TEXT NOT NULL,
  "credits" INTEGER NOT NULL,
  CONSTRAINT "courses_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "courses_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "departments"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "courses_code_key" ON "courses"("code");
CREATE INDEX IF NOT EXISTS "courses_department_id_idx" ON "courses"("department_id");

CREATE TABLE IF NOT EXISTS "timetables" (
  "id" TEXT NOT NULL,
  "course_id" TEXT NOT NULL,
  "faculty_id" TEXT NOT NULL,
  "class_id" TEXT,
  "room" TEXT NOT NULL,
  "day" TEXT NOT NULL,
  "start_time" TEXT NOT NULL,
  "end_time" TEXT NOT NULL,
  "section" TEXT NOT NULL,
  CONSTRAINT "timetables_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "timetables_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "timetables_faculty_id_fkey" FOREIGN KEY ("faculty_id") REFERENCES "faculty"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "timetables_class_id_fkey" FOREIGN KEY ("class_id") REFERENCES "classes"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "timetables_faculty_id_day_idx" ON "timetables"("faculty_id", "day");
CREATE INDEX IF NOT EXISTS "timetables_room_day_idx" ON "timetables"("room", "day");
CREATE INDEX IF NOT EXISTS "timetables_course_id_section_idx" ON "timetables"("course_id", "section");
CREATE INDEX IF NOT EXISTS "timetables_class_id_idx" ON "timetables"("class_id");

CREATE TABLE IF NOT EXISTS "devices" (
  "id" TEXT NOT NULL,
  "device_code" TEXT NOT NULL,
  "type" "DeviceType" NOT NULL,
  "mapped_room" TEXT NOT NULL,
  "api_key_hash" TEXT,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  CONSTRAINT "devices_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "devices_device_code_key" ON "devices"("device_code");
CREATE INDEX IF NOT EXISTS "devices_type_idx" ON "devices"("type");
CREATE INDEX IF NOT EXISTS "devices_mapped_room_idx" ON "devices"("mapped_room");

CREATE TABLE IF NOT EXISTS "events" (
  "id" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "venue" TEXT NOT NULL,
  "start_time" TIMESTAMP(3) NOT NULL,
  "end_time" TIMESTAMP(3) NOT NULL,
  "geofence_lat" DOUBLE PRECISION NOT NULL,
  "geofence_lng" DOUBLE PRECISION NOT NULL,
  "geofence_radius_m" INTEGER NOT NULL,
  "created_by" TEXT NOT NULL,
  CONSTRAINT "events_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "events_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "events_start_time_end_time_idx" ON "events"("start_time", "end_time");
CREATE INDEX IF NOT EXISTS "events_created_by_idx" ON "events"("created_by");

CREATE TABLE IF NOT EXISTS "qr_token_nonces" (
  "id" TEXT NOT NULL,
  "event_id" TEXT NOT NULL,
  "nonce" TEXT NOT NULL,
  "issued_by" TEXT NOT NULL,
  "expires_at" TIMESTAMP(3) NOT NULL,
  "used_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "qr_token_nonces_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "qr_token_nonces_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "qr_token_nonces_nonce_key" ON "qr_token_nonces"("nonce");
CREATE INDEX IF NOT EXISTS "qr_token_nonces_event_id_idx" ON "qr_token_nonces"("event_id");
CREATE INDEX IF NOT EXISTS "qr_token_nonces_expires_at_idx" ON "qr_token_nonces"("expires_at");

CREATE TABLE IF NOT EXISTS "attendance" (
  "id" TEXT NOT NULL,
  "student_id" TEXT NOT NULL,
  "course_id" TEXT,
  "timetable_id" TEXT,
  "source" "AttendanceSource" NOT NULL,
  "status" "AttendanceStatus" NOT NULL DEFAULT 'present',
  "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "device_id" TEXT,
  "event_id" TEXT,
  "marked_by" TEXT,
  CONSTRAINT "attendance_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "attendance_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "attendance_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "attendance_timetable_id_fkey" FOREIGN KEY ("timetable_id") REFERENCES "timetables"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "attendance_device_id_fkey" FOREIGN KEY ("device_id") REFERENCES "devices"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "attendance_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "attendance_student_id_timestamp_idx" ON "attendance"("student_id", "timestamp");
CREATE INDEX IF NOT EXISTS "attendance_course_id_timestamp_idx" ON "attendance"("course_id", "timestamp");
CREATE INDEX IF NOT EXISTS "attendance_timetable_id_timestamp_idx" ON "attendance"("timetable_id", "timestamp");
CREATE INDEX IF NOT EXISTS "attendance_device_id_idx" ON "attendance"("device_id");
CREATE INDEX IF NOT EXISTS "attendance_event_id_idx" ON "attendance"("event_id");
CREATE INDEX IF NOT EXISTS "attendance_student_id_event_id_idx" ON "attendance"("student_id", "event_id");

CREATE TABLE IF NOT EXISTS "exams" (
  "id" TEXT NOT NULL,
  "course_id" TEXT NOT NULL,
  "type" "ExamType" NOT NULL,
  "title" TEXT NOT NULL,
  "semester" INTEGER NOT NULL,
  "max_marks" DOUBLE PRECISION NOT NULL,
  CONSTRAINT "exams_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "exams_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "exams_course_id_semester_idx" ON "exams"("course_id", "semester");

CREATE TABLE IF NOT EXISTS "results" (
  "id" TEXT NOT NULL,
  "student_id" TEXT NOT NULL,
  "exam_id" TEXT NOT NULL,
  "marks_obtained" DOUBLE PRECISION NOT NULL,
  "graded_by" TEXT NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "results_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "results_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "results_exam_id_fkey" FOREIGN KEY ("exam_id") REFERENCES "exams"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "results_graded_by_fkey" FOREIGN KEY ("graded_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "results_student_id_exam_id_key" ON "results"("student_id", "exam_id");
CREATE INDEX IF NOT EXISTS "results_student_id_idx" ON "results"("student_id");
CREATE INDEX IF NOT EXISTS "results_exam_id_idx" ON "results"("exam_id");

CREATE TABLE IF NOT EXISTS "fees" (
  "id" TEXT NOT NULL,
  "student_id" TEXT NOT NULL,
  "label" TEXT NOT NULL DEFAULT 'Semester Tuition Fee',
  "total_amount" DECIMAL(10, 2) NOT NULL,
  "paid_amount" DECIMAL(10, 2) NOT NULL DEFAULT 0,
  "due_date" TIMESTAMP(3) NOT NULL,
  "status" "FeeStatus" NOT NULL DEFAULT 'pending',
  CONSTRAINT "fees_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "fees_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "fees_student_id_status_idx" ON "fees"("student_id", "status");
CREATE INDEX IF NOT EXISTS "fees_due_date_idx" ON "fees"("due_date");

CREATE TABLE IF NOT EXISTS "fee_payments" (
  "id" TEXT NOT NULL,
  "fee_id" TEXT NOT NULL,
  "amount" DECIMAL(10, 2) NOT NULL,
  "method" TEXT NOT NULL DEFAULT 'online',
  "reference_no" TEXT,
  "paid_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "recorded_by" TEXT,
  CONSTRAINT "fee_payments_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "fee_payments_fee_id_fkey" FOREIGN KEY ("fee_id") REFERENCES "fees"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "fee_payments_fee_id_idx" ON "fee_payments"("fee_id");

CREATE TABLE IF NOT EXISTS "fines" (
  "id" TEXT NOT NULL,
  "student_id" TEXT NOT NULL,
  "amount" DECIMAL(10, 2) NOT NULL,
  "reason" TEXT NOT NULL,
  "status" "FineStatus" NOT NULL DEFAULT 'unpaid',
  "imposed_by" TEXT NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "fines_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "fines_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "fines_imposed_by_fkey" FOREIGN KEY ("imposed_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "fines_student_id_idx" ON "fines"("student_id");
CREATE INDEX IF NOT EXISTS "fines_imposed_by_idx" ON "fines"("imposed_by");

CREATE TABLE IF NOT EXISTS "exam_forms" (
  "id" TEXT NOT NULL,
  "student_id" TEXT NOT NULL,
  "semester" INTEGER NOT NULL,
  "academic_year" TEXT NOT NULL DEFAULT '2026-27',
  "status" "ExamFormStatus" NOT NULL DEFAULT 'pending',
  "remarks" TEXT,
  "submitted_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "reviewed_by" TEXT,
  "reviewed_at" TIMESTAMP(3),
  CONSTRAINT "exam_forms_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "exam_forms_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "exam_forms_student_sem_year_key" ON "exam_forms"("student_id", "semester", "academic_year");
CREATE INDEX IF NOT EXISTS "exam_forms_status_idx" ON "exam_forms"("status");

CREATE TABLE IF NOT EXISTS "notices" (
  "id" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "content" TEXT NOT NULL,
  "type" "NoticeType" NOT NULL DEFAULT 'notice',
  "target_scope" TEXT NOT NULL,
  "posted_by" TEXT NOT NULL,
  "attachment_url" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "notices_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "notices_posted_by_fkey" FOREIGN KEY ("posted_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "notices_target_scope_idx" ON "notices"("target_scope");
CREATE INDEX IF NOT EXISTS "notices_type_idx" ON "notices"("type");
CREATE INDEX IF NOT EXISTS "notices_created_at_idx" ON "notices"("created_at");

CREATE TABLE IF NOT EXISTS "notice_reads" (
  "id" TEXT NOT NULL,
  "notice_id" TEXT NOT NULL,
  "user_id" TEXT NOT NULL,
  "read_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "notice_reads_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "notice_reads_notice_id_fkey" FOREIGN KEY ("notice_id") REFERENCES "notices"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "notice_reads_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "notice_reads_notice_user_key" ON "notice_reads"("notice_id", "user_id");
CREATE INDEX IF NOT EXISTS "notice_reads_user_id_idx" ON "notice_reads"("user_id");

CREATE TABLE IF NOT EXISTS "disciplinary_logs" (
  "id" TEXT NOT NULL,
  "student_id" TEXT NOT NULL,
  "authority_id" TEXT NOT NULL,
  "action_type" "DisciplinaryActionType" NOT NULL,
  "reason" TEXT NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "disciplinary_logs_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "disciplinary_logs_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "disciplinary_logs_authority_id_fkey" FOREIGN KEY ("authority_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "disciplinary_logs_student_id_idx" ON "disciplinary_logs"("student_id");
CREATE INDEX IF NOT EXISTS "disciplinary_logs_authority_id_idx" ON "disciplinary_logs"("authority_id");

CREATE TABLE IF NOT EXISTS "assessments" (
  "id" TEXT NOT NULL,
  "course_id" TEXT NOT NULL,
  "faculty_id" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "duration_min" INTEGER NOT NULL,
  "strike_limit" INTEGER NOT NULL DEFAULT 3,
  "question_bank_json" JSONB NOT NULL,
  "randomize" BOOLEAN NOT NULL DEFAULT true,
  "is_published" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "assessments_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "assessments_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "assessments_faculty_id_fkey" FOREIGN KEY ("faculty_id") REFERENCES "faculty"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "assessments_course_id_idx" ON "assessments"("course_id");
CREATE INDEX IF NOT EXISTS "assessments_faculty_id_idx" ON "assessments"("faculty_id");

CREATE TABLE IF NOT EXISTS "assessment_attempts" (
  "id" TEXT NOT NULL,
  "assessment_id" TEXT NOT NULL,
  "student_id" TEXT NOT NULL,
  "seed" TEXT NOT NULL,
  "answers_json" JSONB,
  "score" DOUBLE PRECISION,
  "subjective_score" DOUBLE PRECISION,
  "strikes" INTEGER NOT NULL DEFAULT 0,
  "status" TEXT NOT NULL DEFAULT 'in_progress',
  "flagged_events_json" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "auto_submitted" BOOLEAN NOT NULL DEFAULT false,
  "started_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expires_at" TIMESTAMP(3),
  "submitted_at" TIMESTAMP(3),
  "graded_by" TEXT,
  CONSTRAINT "assessment_attempts_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "assessment_attempts_assessment_id_fkey" FOREIGN KEY ("assessment_id") REFERENCES "assessments"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "assessment_attempts_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "assessment_attempts_assessment_id_student_id_key" ON "assessment_attempts"("assessment_id", "student_id");
CREATE INDEX IF NOT EXISTS "assessment_attempts_assessment_id_idx" ON "assessment_attempts"("assessment_id");
CREATE INDEX IF NOT EXISTS "assessment_attempts_student_id_idx" ON "assessment_attempts"("student_id");

CREATE TABLE IF NOT EXISTS "audit_logs" (
  "id" TEXT NOT NULL,
  "actor_user_id" TEXT,
  "action" TEXT NOT NULL,
  "target_type" TEXT NOT NULL,
  "target_id" TEXT,
  "details_json" JSONB,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "audit_logs_actor_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "audit_logs_actor_user_id_idx" ON "audit_logs"("actor_user_id");
CREATE INDEX IF NOT EXISTS "audit_logs_action_idx" ON "audit_logs"("action");
CREATE INDEX IF NOT EXISTS "audit_logs_target_type_target_id_idx" ON "audit_logs"("target_type", "target_id");
CREATE INDEX IF NOT EXISTS "audit_logs_created_at_idx" ON "audit_logs"("created_at");
