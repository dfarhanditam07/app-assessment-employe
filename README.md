# Surveyor CBT Pro

Platform Next.js untuk Situational Leadership Assessment dan pengelolaan bank soal CBT. Fitur inti yang sudah tersedia mencakup assessment lama, dashboard, autentikasi berbasis role, serta CRUD, preview, impor, dan lampiran soal.

## 🚀 Live Demo

You can try the deployed app here: [https://app-assessment-employe.vercel.app/](https://app-assessment-employe.vercel.app/)

## 📦 Features

- Situational Leadership Assessment dan laporan hasil
- Navigasi sidebar responsif serta tema terang/gelap
- Bank soal multi-tipe: pilihan ganda, pilihan kompleks, benar/salah, essay, dan isian singkat
- Tambah, edit, duplikasi, hapus, preview, dan publikasi soal
- Import `.xlsx`, `.csv`, dan `.docx`; template `.xlsx` tersedia setelah login sebagai staff
- Upload gambar atau PDF untuk soal (maksimal 5 MB)
- Penyusunan ujian dari bank soal, jadwal/token akses, pengacakan, durasi, batas percobaan, dan status publikasi
- Alur pengerjaan peserta dengan instruksi, timer server, autosave jawaban, penanda tinjau, dan submit otomatis
- Penilaian otomatis untuk soal objektif; kunci jawaban tidak dikirim saat ujian berlangsung

> Rekap/analisis hasil, ekspor, koreksi essay, sertifikat, monitoring, audit UI/API, backup/restore, dan integrasi provider AI masih tahap berikutnya. Jangan gunakan sebagai sistem ujian produksi sebelum kontrol keamanan, hasil, dan operasional dilengkapi.

## 🛠️ Getting Started (Local Setup)

### Prasyarat

- Node.js 22.6 atau lebih baru
- MySQL 8 atau lebih baru

### 1. Clone the repository

```bash
git clone https://github.com/your-repo/app-assessment-employe.git
```

### 2. Navigate to the project directory

```bash
cd app-assessment-employe
```

### 3. Install dependencies

```bash
npm install
```

### 4. Set up environment variables

- Copy `.env.example` to `.env.local`, lalu atur koneksi MySQL dan `JWT_SECRET` acak dengan panjang minimal 32 karakter (misalnya hasil `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`). Jangan gunakan nilai contoh pada deployment. Development memakai secret sementara jika nilai belum aman; sesi akan berakhir saat server dimulai ulang.

### 5. Initialize or migrate the database

Jalankan sekali untuk membuat tabel dan menaikkan skema database lama tanpa menghapus datanya. Akun dan data demo hanya ditambahkan di luar production; jangan aktifkan `SEED_DEMO_DATA` di production kecuali memang disengaja:

```bash
npm run init-db
```

### 6. Run the development server

```bash
npm run dev
```

The app will be available at [http://localhost:3000](http://localhost:3000).

## 👤 Akun Demo Lokal

Gunakan hanya untuk pengembangan lokal; ganti password dan secret sebelum deployment.

| Role | NIK | Password |
|---|---|---|
| Super Admin | `superadmin` | `admin123` |
| Admin | `admin` | `admin123` |
| Pengajar | `pengajar` | `pengajar123` |
| Peserta | `1001` atau `1002` | `user123` |

## 📄 Format Import Soal

Template Excel menyediakan kolom `kode`, `mata_pelajaran`, `kategori`, `topik`, `kesulitan`, `tipe`, `pertanyaan`, `opsi_a`–`opsi_d`, `jawaban_benar`, `poin`, dan `pembahasan`. Kunci jawaban pilihan ganda memakai label opsi, misalnya `A`; untuk pilihan kompleks gunakan `A,B`.

Dokumen Word `.docx` dibaca sebagai blok teks yang dipisahkan baris kosong. Baris pertama adalah soal; baris berikutnya dapat berisi opsi seperti `A. Opsi`, `Jawaban: A`, `Mapel: ...`, dan `Pembahasan: ...`. Impor menampilkan nomor dan alasan untuk baris yang gagal. Format `.xls` lama tidak didukung; simpan sebagai `.xlsx` atau `.csv`.

## 📚 Folder Structure

```
src/pages/        # Next.js pages and API routes
src/components/   # Reusable React components
src/context/      # Auth and theme contexts
src/data/         # Assessment content
src/models/       # Shared TypeScript models
src/lib/          # MySQL, auth, audit, and validation helpers
database/         # MySQL schema and migrations
public/           # Static assets and uploaded question media
```

## 📝 Technologies Used

- Next.js
- React
- MySQL
- Tailwind CSS

## 📄 License

This project is licensed under the MIT License.

## 🙏 Contributions

Feel free to open issues or submit pull requests to improve this project!
