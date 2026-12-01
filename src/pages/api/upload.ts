import type { NextApiRequest, NextApiResponse } from 'next';
import formidable, { type File as FormidableFile } from 'formidable';
import fs from 'fs/promises';
import path from 'path';
import { randomUUID } from 'crypto';
import { requireAuth } from '@/lib/auth';

export const config = {
  api: {
    bodyParser: false,
  },
};

const ALLOWED_MIMES: Record<string, string> = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'application/pdf': '.pdf',
};

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB

function hasExpectedSignature(bytes: Buffer, mimeType: string) {
  switch (mimeType) {
    case 'image/png':
      return bytes
        .subarray(0, 8)
        .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    case 'image/jpeg':
      return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    case 'image/webp':
      return bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP';
    case 'image/gif':
      return ['GIF87a', 'GIF89a'].includes(bytes.toString('ascii', 0, 6));
    case 'application/pdf':
      return bytes.toString('ascii', 0, 5) === '%PDF-';
    default:
      return false;
  }
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ message: 'Method Not Allowed' });
  }

  const user = requireAuth(req, res, ['super_admin', 'admin', 'pengajar']);
  if (!user) return;

  const form = formidable({
    uploadDir: path.join(process.cwd(), 'public', 'uploads'),
    keepExtensions: true,
    maxFileSize: MAX_FILE_SIZE,
    filter: part => {
      return Boolean(part.mimetype && ALLOWED_MIMES[part.mimetype]);
    },
  });

  let temporaryFiles: FormidableFile[] = [];
  try {
    const uploadDir = path.join(process.cwd(), 'public', 'uploads');
    await fs.mkdir(uploadDir, { recursive: true });
    const [, files] = await form.parse(req);
    temporaryFiles = Object.values(files).flatMap(file =>
      Array.isArray(file) ? file : file ? [file] : []
    );
    const uploaded = Array.isArray(files.file) ? files.file[0] : files.file;
    if (!uploaded || temporaryFiles.length !== 1) {
      return res.status(400).json({
        message:
          'File tidak valid atau format tidak didukung (hanya PNG, JPG, WEBP, GIF, PDF maks 5MB)',
      });
    }

    const mimeType = uploaded.mimetype || '';
    const bytes = await fs.readFile(uploaded.filepath);
    if (!hasExpectedSignature(bytes, mimeType)) {
      return res
        .status(400)
        .json({ message: 'Isi file tidak sesuai dengan format yang diizinkan' });
    }

    const safeName = `qmedia_${randomUUID()}${ALLOWED_MIMES[mimeType]}`;
    const targetPath = path.join(uploadDir, safeName);

    await fs.rename(uploaded.filepath, targetPath);
    temporaryFiles = [];

    return res.status(200).json({
      url: `/uploads/${safeName}`,
      filename: safeName,
      size: uploaded.size,
      mimetype: mimeType,
    });
  } catch (error) {
    console.error('Upload error:', error);
    const isTooLarge =
      typeof error === 'object' &&
      error !== null &&
      ('code' in error ? error.code === 'maxFileSize' : false);
    return res.status(isTooLarge ? 413 : 400).json({
      message: isTooLarge ? 'Ukuran file melebihi batas maksimal 5MB' : 'Gagal mengunggah file',
    });
  } finally {
    await Promise.all(
      temporaryFiles.map(async file => {
        try {
          await fs.unlink(file.filepath);
        } catch (error) {
          if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) {
            console.warn('Temporary upload cleanup failed:', error);
          }
        }
      })
    );
  }
}
