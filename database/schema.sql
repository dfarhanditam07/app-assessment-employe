-- Skema Database MySQL untuk Platform CBT & Situational Leadership Assessment
-- PT. Surveyor Indonesia

CREATE DATABASE IF NOT EXISTS `situational_leadership`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `situational_leadership`;

-- 1. Tabel Pengguna (Super Admin, Admin, Pengajar, Peserta / User)
CREATE TABLE IF NOT EXISTS `users` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `nik` VARCHAR(50) NOT NULL,
  `password` VARCHAR(255) NOT NULL,
  `nama` VARCHAR(150) NOT NULL,
  `role` ENUM('super_admin', 'admin', 'pengajar', 'peserta', 'user') NOT NULL DEFAULT 'peserta',
  `unit_kerja` VARCHAR(100) NOT NULL DEFAULT '',
  `jabatan` VARCHAR(100) NOT NULL DEFAULT '',
  `kelas` VARCHAR(100) NOT NULL DEFAULT '',
  `kelompok` VARCHAR(100) NOT NULL DEFAULT '',
  `departemen` VARCHAR(100) NOT NULL DEFAULT '',
  `email` VARCHAR(150) NOT NULL DEFAULT '',
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `last_login_at` TIMESTAMP NULL DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_users_nik` (`nik`),
  KEY `idx_users_role` (`role`),
  KEY `idx_users_unit_kerja` (`unit_kerja`),
  KEY `idx_users_departemen` (`departemen`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE `users`
  MODIFY COLUMN `role` ENUM('super_admin', 'admin', 'pengajar', 'peserta', 'user') NOT NULL DEFAULT 'peserta';

-- 2. Tabel Hasil Assessment Situational Leadership (Existing - Preserved)
CREATE TABLE IF NOT EXISTS `assessments` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `nik` VARCHAR(50) NOT NULL,
  `nama` VARCHAR(150) NOT NULL,
  `unit_kerja` VARCHAR(100) NOT NULL DEFAULT '',
  `jawaban` JSON NOT NULL,
  `telling_score` INT NOT NULL DEFAULT 0,
  `selling_score` INT NOT NULL DEFAULT 0,
  `participating_score` INT NOT NULL DEFAULT 0,
  `delegating_score` INT NOT NULL DEFAULT 0,
  `dominant_style` VARCHAR(50) NOT NULL,
  `leadership_style` ENUM('Telling', 'Selling', 'Participating', 'Delegating') NOT NULL,
  `notes` TEXT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_assessments_nik` (`nik`),
  KEY `idx_assessments_style` (`leadership_style`),
  KEY `idx_assessments_unit_kerja` (`unit_kerja`),
  KEY `idx_assessments_created_at` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Tabel Notifikasi Sistem
CREATE TABLE IF NOT EXISTS `notifications` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_nik` VARCHAR(50) NULL,
  `target_role` ENUM('all', 'super_admin', 'admin', 'pengajar', 'peserta', 'user') NOT NULL DEFAULT 'all',
  `title` VARCHAR(150) NOT NULL,
  `message` TEXT NOT NULL,
  `type` ENUM('info', 'success', 'warning') NOT NULL DEFAULT 'info',
  `is_read` TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_notifications_role` (`target_role`),
  KEY `idx_notifications_nik` (`user_nik`),
  KEY `idx_notifications_read` (`is_read`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE `notifications`
  MODIFY COLUMN `target_role` ENUM('all', 'super_admin', 'admin', 'pengajar', 'peserta', 'user') NOT NULL DEFAULT 'all';

-- 4. Bank Soal CBT (Question Bank)
CREATE TABLE IF NOT EXISTS `question_banks` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `code` VARCHAR(40) NOT NULL,
  `subject` VARCHAR(100) NOT NULL,
  `category` VARCHAR(100) NOT NULL DEFAULT 'Umum',
  `topic` VARCHAR(120) NOT NULL DEFAULT '',
  `difficulty` ENUM('mudah', 'sedang', 'sulit') NOT NULL DEFAULT 'sedang',
  `type` ENUM('multiple_choice', 'complex_multiple_choice', 'true_false', 'essay', 'short_answer') NOT NULL DEFAULT 'multiple_choice',
  `question_text` TEXT NOT NULL,
  `options` JSON NULL,
  `correct_answer` JSON NULL,
  `explanation` TEXT NULL,
  `points` INT NOT NULL DEFAULT 10,
  `media_url` VARCHAR(500) NULL,
  `attachment_url` VARCHAR(500) NULL,
  `table_data` JSON NULL,
  `is_published` TINYINT(1) NOT NULL DEFAULT 1,
  `created_by` VARCHAR(50) NOT NULL DEFAULT 'admin',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_qb_subject` (`subject`),
  KEY `idx_qb_difficulty` (`difficulty`),
  KEY `idx_qb_type` (`type`),
  KEY `idx_qb_published` (`is_published`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Template Ujian
CREATE TABLE IF NOT EXISTS `exam_templates` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(150) NOT NULL,
  `description` TEXT NULL,
  `subject` VARCHAR(100) NOT NULL DEFAULT 'Umum',
  `duration_minutes` INT NOT NULL DEFAULT 60,
  `passing_score` INT NOT NULL DEFAULT 70,
  `shuffle_questions` TINYINT(1) NOT NULL DEFAULT 1,
  `shuffle_options` TINYINT(1) NOT NULL DEFAULT 1,
  `max_attempts` INT NOT NULL DEFAULT 1,
  `show_result` TINYINT(1) NOT NULL DEFAULT 1,
  `show_explanation` TINYINT(1) NOT NULL DEFAULT 1,
  `question_count` INT NOT NULL DEFAULT 20,
  `created_by` VARCHAR(50) NOT NULL DEFAULT 'admin',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Ujian CBT (Exams)
CREATE TABLE IF NOT EXISTS `exams` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `title` VARCHAR(200) NOT NULL,
  `description` TEXT NULL,
  `subject` VARCHAR(100) NOT NULL DEFAULT 'Umum',
  `access_token` VARCHAR(32) NULL,
  `duration_minutes` INT NOT NULL DEFAULT 60,
  `passing_score` INT NOT NULL DEFAULT 70,
  `start_time` DATETIME NULL,
  `end_time` DATETIME NULL,
  `question_count` INT NOT NULL DEFAULT 0,
  `shuffle_questions` TINYINT(1) NOT NULL DEFAULT 1,
  `shuffle_options` TINYINT(1) NOT NULL DEFAULT 1,
  `max_attempts` INT NOT NULL DEFAULT 1,
  `show_result` TINYINT(1) NOT NULL DEFAULT 1,
  `show_explanation` TINYINT(1) NOT NULL DEFAULT 1,
  `allow_certificate` TINYINT(1) NOT NULL DEFAULT 1,
  `instructions` TEXT NULL,
  `status` ENUM('draft', 'published', 'archived') NOT NULL DEFAULT 'published',
  `created_by` VARCHAR(50) NOT NULL DEFAULT 'admin',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_exams_status` (`status`),
  KEY `idx_exams_subject` (`subject`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. Relasi Soal Ujian
CREATE TABLE IF NOT EXISTS `exam_questions` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `exam_id` INT UNSIGNED NOT NULL,
  `question_id` INT UNSIGNED NOT NULL,
  `order_index` INT NOT NULL DEFAULT 0,
  `points` INT NOT NULL DEFAULT 10,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_exam_question` (`exam_id`, `question_id`),
  CONSTRAINT `fk_eq_exam` FOREIGN KEY (`exam_id`) REFERENCES `exams` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_eq_question` FOREIGN KEY (`question_id`) REFERENCES `question_banks` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. Sesi & Hasil Pengerjaan Ujian Peserta (Exam Attempts)
CREATE TABLE IF NOT EXISTS `exam_attempts` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `exam_id` INT UNSIGNED NOT NULL,
  `user_nik` VARCHAR(50) NOT NULL,
  `user_nama` VARCHAR(150) NOT NULL,
  `unit_kerja` VARCHAR(100) NOT NULL DEFAULT '',
  `attempt_number` INT NOT NULL DEFAULT 1,
  `question_order` JSON NOT NULL,
  `option_orders` JSON NULL,
  `answers` JSON NULL,
  `flagged_questions` JSON NULL,
  `score` DECIMAL(6,2) NOT NULL DEFAULT 0.00,
  `max_score` DECIMAL(6,2) NOT NULL DEFAULT 0.00,
  `percentage` DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  `passed` TINYINT(1) NOT NULL DEFAULT 0,
  `needs_manual_grading` TINYINT(1) NOT NULL DEFAULT 0,
  `manual_scores` JSON NULL,
  `status` ENUM('in_progress', 'submitted', 'graded') NOT NULL DEFAULT 'in_progress',
  `started_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `submitted_at` TIMESTAMP NULL DEFAULT NULL,
  `time_remaining_seconds` INT NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  KEY `idx_attempts_exam` (`exam_id`),
  KEY `idx_attempts_nik` (`user_nik`),
  KEY `idx_attempts_status` (`status`),
  CONSTRAINT `fk_attempts_exam` FOREIGN KEY (`exam_id`) REFERENCES `exams` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. Audit Log Aktivitas
CREATE TABLE IF NOT EXISTS `audit_logs` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `actor_nik` VARCHAR(50) NOT NULL,
  `actor_nama` VARCHAR(150) NOT NULL,
  `actor_role` VARCHAR(30) NOT NULL,
  `action` VARCHAR(100) NOT NULL,
  `module` VARCHAR(80) NOT NULL,
  `target_id` VARCHAR(80) NULL,
  `details` TEXT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_audit_actor` (`actor_nik`),
  KEY `idx_audit_module` (`module`),
  KEY `idx_audit_created_at` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
