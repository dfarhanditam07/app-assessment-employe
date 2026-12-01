import type { NextApiRequest, NextApiResponse } from 'next';
import ExcelJS from 'exceljs';
import { requireAuth } from '@/lib/auth';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).json({ message: 'Method Not Allowed' });
  }

  const user = requireAuth(req, res, ['super_admin', 'admin', 'pengajar']);
  if (!user) return;

  const sampleRows = [
    {
      kode: 'QB-101',
      mata_pelajaran: 'Kepemimpinan Situasional',
      kategori: 'Konsep Dasar',
      topik: 'Gaya Kepemimpinan',
      kesulitan: 'mudah',
      tipe: 'multiple_choice',
      pertanyaan: 'Gaya kepemimpinan yang fokus tugas tinggi dan hubungan tinggi disebut?',
      opsi_a: 'Telling',
      opsi_b: 'Selling',
      opsi_c: 'Participating',
      opsi_d: 'Delegating',
      jawaban_benar: 'B',
      poin: 10,
      pembahasan: 'Selling (S2) memadukan arahan jelas dan dukungan emosional tinggi.',
    },
    {
      kode: 'QB-102',
      mata_pelajaran: 'Manajemen Proyek',
      kategori: 'Evaluasi',
      topik: 'Risiko Proyek',
      kesulitan: 'sedang',
      tipe: 'true_false',
      pertanyaan: 'Identifikasi risiko sebaiknya dilakukan hanya setelah proyek selesai.',
      opsi_a: 'Benar',
      opsi_b: 'Salah',
      opsi_c: '',
      opsi_d: '',
      jawaban_benar: 'SALAH',
      poin: 10,
      pembahasan: 'Identifikasi risiko harus dilakukan sejak tahap inisiasi dan perencanaan.',
    },
    {
      kode: 'QB-103',
      mata_pelajaran: 'Kepemimpinan Situasional',
      kategori: 'Analisis',
      topik: 'Karakteristik Tim',
      kesulitan: 'sulit',
      tipe: 'complex_multiple_choice',
      pertanyaan: 'Pilih 2 ciri tim dengan tingkat kesiapan R4:',
      opsi_a: 'Kompetensi tinggi',
      opsi_b: 'Komitmen dan motivasi tinggi',
      opsi_c: 'Membutuhkan instruksi rinci setiap hari',
      opsi_d: 'Tidak mampu bekerja mandiri',
      jawaban_benar: 'A,B',
      poin: 15,
      pembahasan: 'Tim R4 mampu (kompeten) dan mau (termotivasi) bekerja secara mandiri.',
    },
  ];

  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('Template_Soal');
  worksheet.columns = Object.keys(sampleRows[0]).map(key => ({
    header: key,
    key,
    width: Math.max(14, key.length + 2),
  }));
  worksheet.addRows(sampleRows);
  worksheet.getRow(1).font = { bold: true };
  worksheet.views = [{ state: 'frozen', ySplit: 1 }];
  const buffer = Buffer.from(await workbook.xlsx.writeBuffer());

  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
  res.setHeader('Content-Disposition', 'attachment; filename="template_import_soal_cbt.xlsx"');
  return res.status(200).send(buffer);
}
