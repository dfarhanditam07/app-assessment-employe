import mysql from 'mysql2/promise';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import type { Connection, RowDataPacket } from 'mysql2/promise';

dotenv.config({ path: '.env.local' });

async function ensureColumn(
  connection: Connection,
  database: string,
  table: string,
  column: string,
  definition: string
) {
  const [rows] = await connection.execute<RowDataPacket[]>(
    `SELECT 1 FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ? LIMIT 1`,
    [database, table, column]
  );
  if (rows.length === 0) {
    await connection.query(`ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${definition}`);
  }
}

async function initDb() {
  const host = process.env.MYSQL_HOST || '127.0.0.1';
  const port = Number(process.env.MYSQL_PORT || 3306);
  const user = process.env.MYSQL_USER || 'root';
  const password = process.env.MYSQL_PASSWORD || '';
  const database = process.env.MYSQL_DATABASE || 'situational_leadership';

  const connection = await mysql.createConnection({
    host,
    port,
    user,
    password,
    multipleStatements: true,
  });

  try {
    console.log(`Connected to MySQL at ${host}:${port}`);

    const schemaPath = path.resolve(process.cwd(), 'database/schema.sql');
    if (fs.existsSync(schemaPath)) {
      const schemaSql = fs.readFileSync(schemaPath, 'utf8');
      await connection.query(schemaSql);
      console.log('Applied database/schema.sql');
    } else {
      await connection.query(`CREATE DATABASE IF NOT EXISTS \`${database}\``);
    }

    await connection.query(`USE \`${database}\``);

    await ensureColumn(
      connection,
      database,
      'users',
      'kelas',
      "VARCHAR(100) NOT NULL DEFAULT '' AFTER `jabatan`"
    );
    await ensureColumn(
      connection,
      database,
      'users',
      'kelompok',
      "VARCHAR(100) NOT NULL DEFAULT '' AFTER `kelas`"
    );
    await ensureColumn(
      connection,
      database,
      'users',
      'departemen',
      "VARCHAR(100) NOT NULL DEFAULT '' AFTER `kelompok`"
    );
    await ensureColumn(
      connection,
      database,
      'users',
      'last_login_at',
      'TIMESTAMP NULL DEFAULT NULL AFTER `is_active`'
    );
    await ensureColumn(
      connection,
      database,
      'exam_attempts',
      'option_orders',
      'JSON NULL AFTER `question_order`'
    );

    const seedDemoData =
      process.env.NODE_ENV !== 'production' || process.env.SEED_DEMO_DATA === 'true';

    if (seedDemoData) {
      const adminHash = await bcrypt.hash('admin123', 10);
      const pengajarHash = await bcrypt.hash('pengajar123', 10);
      const userHash = await bcrypt.hash('user123', 10);

      const seedUsers = [
        [
          'superadmin',
          adminHash,
          'Super Administrator',
          'super_admin',
          'Human Capital & IT',
          'Head of HC',
          'Manajemen',
          'Tim Pusat',
          'HC & IT',
          'superadmin@surveyor.co.id',
        ],
        [
          'admin',
          adminHash,
          'Administrator',
          'admin',
          'Human Capital & IT',
          'System Admin',
          'Manajemen',
          'Tim Pusat',
          'HC & IT',
          'admin@surveyor.co.id',
        ],
        [
          'pengajar',
          pengajarHash,
          'Dr. Hendra Wijaya',
          'pengajar',
          'Learning & Development',
          'Lead Assessor',
          'Batch A',
          'Kelompok 1',
          'L&D Center',
          'hendra@surveyor.co.id',
        ],
        [
          '1001',
          userHash,
          'Budi Santoso',
          'peserta',
          'Operasional & Inspeksi',
          'Team Leader',
          'Batch A',
          'Kelompok 1',
          'Operasional',
          'budi.santoso@surveyor.co.id',
        ],
        [
          '1002',
          userHash,
          'Siti Aminah',
          'peserta',
          'Keuangan & Akuntansi',
          'Senior Analyst',
          'Batch A',
          'Kelompok 2',
          'Keuangan',
          'siti.aminah@surveyor.co.id',
        ],
      ];

      for (const u of seedUsers) {
        await connection.execute(
          `INSERT IGNORE INTO users (nik, password, nama, role, unit_kerja, jabatan, kelas, kelompok, departemen, email)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          u
        );
      }

      const [qCount] = await connection.query<mysql.RowDataPacket[]>(
        'SELECT COUNT(*) AS cnt FROM question_banks'
      );
      if (Number(qCount[0]?.cnt || 0) === 0) {
        const sampleQuestions = [
          [
            'QB-001',
            'Kepemimpinan Situasional',
            'Konsep Dasar',
            'Gaya Telling',
            'mudah',
            'multiple_choice',
            'Pada model Hersey & Blanchard, gaya kepemimpinan yang ditandai dengan fokus tugas tinggi dan fokus hubungan rendah adalah...',
            JSON.stringify([
              { key: 'A', text: 'Telling (Directing)', isCorrect: true },
              { key: 'B', text: 'Selling (Coaching)', isCorrect: false },
              { key: 'C', text: 'Participating (Supporting)', isCorrect: false },
              { key: 'D', text: 'Delegating', isCorrect: false },
            ]),
            JSON.stringify('A'),
            'Gaya Telling (S1) tepat digunakan ketika anggota tim belum memiliki kompetensi cukup sehingga membutuhkan arahan instruksi yang spesifik.',
            10,
          ],
          [
            'QB-002',
            'Kepemimpinan Situasional',
            'Implementasi Tim',
            'Gaya Participating & Selling',
            'sedang',
            'complex_multiple_choice',
            'Manakah pernyataan yang BENAR mengenai karakteristik pemimpin dengan gaya Selling (S2)? (Pilih lebih dari satu)',
            JSON.stringify([
              {
                key: 'A',
                text: 'Memberikan arahan tugas yang jelas dan terstruktur',
                isCorrect: true,
              },
              { key: 'B', text: 'Membangun komunikasi dua arah dan motivasi', isCorrect: true },
              {
                key: 'C',
                text: 'Menyerahkan seluruh keputusan tanpa pengawasan',
                isCorrect: false,
              },
              { key: 'D', text: 'Menghindari diskusi dengan anggota tim', isCorrect: false },
            ]),
            JSON.stringify(['A', 'B']),
            'Gaya Selling (S2) memadukan perilaku tugas tinggi dan perilaku hubungan tinggi untuk membangun pemahaman serta komitmen.',
            15,
          ],
          [
            'QB-003',
            'Manajemen Risiko & K3',
            'Prosedur Inspeksi',
            'Standar Keselamatan',
            'mudah',
            'true_false',
            'Benar atau Salah: Dalam gaya Delegating (S4), pemimpin tetap perlu melakukan pemantauan strategis secara berkala terhadap tim yang mandiri.',
            JSON.stringify([
              { key: 'BENAR', text: 'Benar', isCorrect: true },
              { key: 'SALAH', text: 'Salah', isCorrect: false },
            ]),
            JSON.stringify('BENAR'),
            'Meski eksekusi diserahkan penuh kepada tim berkinerja tinggi, pemimpin tetap bertanggung jawab atas keselarasan tujuan strategis.',
            10,
          ],
          [
            'QB-004',
            'Kepemimpinan Situasional',
            'Terminologi',
            'Model Hersey-Blanchard',
            'sedang',
            'short_answer',
            'Sebutkan nama lain dari gaya kepemimpinan S4 dalam model Situational Leadership!',
            JSON.stringify([]),
            JSON.stringify('Delegating'),
            'S4 dikenal sebagai Delegating (pendelegasian), cocok untuk tingkat kesiapan tim R4.',
            10,
          ],
          [
            'QB-005',
            'Studi Kasus Manajerial',
            'Pengembangan Tim',
            'Coaching & Mentoring',
            'sulit',
            'essay',
            'Jelaskan bagaimana Anda menerapkan transisi dari gaya Telling ke Selling pada karyawan baru yang mulai menunjukkan peningkatan kompetensi!',
            JSON.stringify([]),
            JSON.stringify(''),
            'Jawaban ideal mencakup pemberian apresiasi, mulai membuka ruang diskusi dua arah, menjelaskan alasan di balik SOP, dan mengurangi micromanagement bertahap.',
            20,
          ],
        ];

        for (const q of sampleQuestions) {
          await connection.execute(
            `INSERT INTO question_banks (code, subject, category, topic, difficulty, type, question_text, options, correct_answer, explanation, points, is_published, created_by)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'admin')`,
            q
          );
        }
        // Seed 1 sample template
        await connection.execute(
          `INSERT INTO exam_templates (name, description, subject, duration_minutes, passing_score, shuffle_questions, shuffle_options, max_attempts, show_result, show_explanation, question_count, created_by)
         VALUES (?, ?, ?, ?, ?, 1, 1, 2, 1, 1, 5, 'admin')`,
          [
            'Template Ujian Kompetensi Dasar',
            'Template standar untuk evaluasi kompetensi karyawan 5 soal campuran.',
            'Kepemimpinan Situasional',
            30,
            70,
          ]
        );

        // Seed 1 published CBT exam
        const [examRes] = await connection.execute<mysql.ResultSetHeader>(
          `INSERT INTO exams (title, description, subject, access_token, duration_minutes, passing_score, question_count, shuffle_questions, shuffle_options, max_attempts, show_result, show_explanation, allow_certificate, instructions, status, created_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, 1, 1, 3, 1, 1, 1, ?, 'published', 'admin')`,
          [
            'Ujian Sertifikasi Kepemimpinan & Kompetensi Dasar',
            'Evaluasi pemahaman model Situational Leadership dan studi kasus manajerial.',
            'Kepemimpinan Situasional',
            'CBT2026',
            30,
            70,
            5,
            '1. Pastikan koneksi internet stabil.\n2. Jawablah seluruh soal sesuai pemahaman Anda.\n3. Gunakan fitur Tandai Soal jika ingin meninjau ulang jawaban sebelum submit.',
          ]
        );

        const examId = examRes.insertId;
        const [qRows] = await connection.query<mysql.RowDataPacket[]>(
          'SELECT id, points FROM question_banks ORDER BY id ASC'
        );
        for (let i = 0; i < qRows.length; i++) {
          await connection.execute(
            'INSERT INTO exam_questions (exam_id, question_id, order_index, points) VALUES (?, ?, ?, ?)',
            [examId, qRows[i].id, i + 1, qRows[i].points]
          );
        }
      }
    } else {
      console.log('Production mode: demo accounts and sample CBT data were not seeded');
    }

    console.log('MySQL CBT & Assessment database initialization completed');
  } catch (error) {
    console.error('Error initializing MySQL database:', error);
    process.exitCode = 1;
  } finally {
    await connection.end();
  }
}

initDb();
