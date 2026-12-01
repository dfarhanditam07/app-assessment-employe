export type LeadershipStyleKey = 'Telling' | 'Selling' | 'Participating' | 'Delegating';

export interface LeadershipStyleInfo {
  key: LeadershipStyleKey;
  code: 'S1' | 'S2' | 'S3' | 'S4';
  title: string;
  subtitle: string;
  taskFocus: 'Tinggi' | 'Rendah';
  relationshipFocus: 'Tinggi' | 'Rendah';
  followerReadiness: string;
  summary: string;
  characteristics: string;
  strengths: string[];
  developmentTips: string[];
  badgeClass: string;
  accentColor: string;
  bgSoftClass: string;
  textClass: string;
  borderClass: string;
}

export const LEADERSHIP_STYLES: Record<LeadershipStyleKey, LeadershipStyleInfo> = {
  Telling: {
    key: 'Telling',
    code: 'S1',
    title: 'Telling (Directing)',
    subtitle: 'Tugas Tinggi • Hubungan Rendah',
    taskFocus: 'Tinggi',
    relationshipFocus: 'Rendah',
    followerReadiness: 'R1 — Kompetensi rendah, komitmen tinggi (Belum mampu, namun termotivasi)',
    summary:
      'Pemimpin memberikan instruksi yang jelas, spesifik, dan mengawasi pelaksanaan tugas secara ketat langkah demi langkah.',
    characteristics:
      'Pemimpin memberi instruksi yang sangat jelas, mengarahkan langkah demi langkah, dan mengawasi secara ketat karena pengikut belum punya kemampuan atau pengalaman yang cukup. Pemimpin harus tegas dan mengontrol agar tugas dapat diselesaikan dengan benar.',
    strengths: [
      'Keputusan cepat dan struktur kerja sangat jelas',
      'Efektif untuk anggota tim baru atau situasi darurat',
      'Meminimalkan ambiguitas peran dan standar kerja',
    ],
    developmentTips: [
      'Mulai libatkan tim dalam diskusi ringan setelah kompetensi meningkat',
      'Berikan umpan balik positif agar motivasi awal tim tetap terjaga',
      'Hindari micromanagement pada anggota tim yang sudah berpengalaman',
    ],
    badgeClass: 'bg-rose-50 text-rose-700 border border-rose-200',
    accentColor: '#E11D48',
    bgSoftClass: 'bg-rose-50',
    textClass: 'text-rose-700',
    borderClass: 'border-rose-200',
  },
  Selling: {
    key: 'Selling',
    code: 'S2',
    title: 'Selling (Coaching)',
    subtitle: 'Tugas Tinggi • Hubungan Tinggi',
    taskFocus: 'Tinggi',
    relationshipFocus: 'Tinggi',
    followerReadiness: 'R2 — Kompetensi rendah, komitmen rendah (Perlu arahan sekaligus motivasi)',
    summary:
      'Pemimpin tetap memberikan arahan terstruktur sambil menjelaskan alasan keputusan dan membangun komunikasi dua arah.',
    characteristics:
      'Pemimpin masih harus mengarahkan secara jelas, tapi juga memberikan dukungan emosional dan motivasi untuk meningkatkan semangat dan keterampilan pengikut. Pemimpin menjelaskan mengapa tugas itu penting dan mengajak berdiskusi untuk meningkatkan komitmen.',
    strengths: [
      'Menyeimbangkan kejelasan target dengan dukungan emosional',
      'Membangun pemahaman dan rasa memiliki (buy-in) tim',
      'Efektif mempercepat pembelajaran melalui coaching aktif',
    ],
    developmentTips: [
      'Dorong anggota tim mengusulkan solusi sebelum Anda memberi jawaban',
      'Secara bertahap kurangi arahan teknis seiring meningkatnya keahlian tim',
      'Pastikan diskusi tetap terarah pada hasil yang disepakati',
    ],
    badgeClass: 'bg-amber-50 text-amber-700 border border-amber-200',
    accentColor: '#D97706',
    bgSoftClass: 'bg-amber-50',
    textClass: 'text-amber-700',
    borderClass: 'border-amber-200',
  },
  Participating: {
    key: 'Participating',
    code: 'S3',
    title: 'Participating (Supporting)',
    subtitle: 'Tugas Rendah • Hubungan Tinggi',
    taskFocus: 'Rendah',
    relationshipFocus: 'Tinggi',
    followerReadiness: 'R3 — Kompetensi tinggi, komitmen bervariasi (Mampu namun butuh dukungan)',
    summary:
      'Pemimpin berperan sebagai fasilitator, mendengarkan masukan, dan berbagi pengambilan keputusan bersama tim.',
    characteristics:
      'Pemimpin mengurangi arahan teknis tapi lebih banyak mendukung secara emosional dan berkolaborasi dengan pengikut. Pemimpin membantu mengatasi hambatan motivasi dan mendengarkan masukan pengikut agar mereka lebih bersemangat.',
    strengths: [
      'Meningkatkan kolaborasi, kepercayaan, dan keterlibatan tim',
      'Memberi ruang bagi kreativitas dan inisiatif anggota tim',
      'Efektif mengatasi kejenuhan atau keraguan diri pada tim yang kompeten',
    ],
    developmentTips: [
      'Tetap jaga keselarasan terhadap tenggat waktu dan standar mutu',
      'Bantu tim mengambil keputusan tegas saat diskusi berlarut-larut',
      'Berikan otonomi penuh ketika kepercayaan diri tim sudah pulih',
    ],
    badgeClass: 'bg-blue-50 text-blue-700 border border-blue-200',
    accentColor: '#2563EB',
    bgSoftClass: 'bg-blue-50',
    textClass: 'text-blue-700',
    borderClass: 'border-blue-200',
  },
  Delegating: {
    key: 'Delegating',
    code: 'S4',
    title: 'Delegating',
    subtitle: 'Tugas Rendah • Hubungan Rendah',
    taskFocus: 'Rendah',
    relationshipFocus: 'Rendah',
    followerReadiness: 'R4 — Kompetensi tinggi, komitmen tinggi (Mampu dan termotivasi mandiri)',
    summary:
      'Pemimpin menyerahkan tanggung jawab pengambilan keputusan dan eksekusi kepada tim yang sudah matang dan mandiri.',
    characteristics:
      'Ketika pengikut mampu dan termotivasi, pemimpin dapat menyerahkan tugas sepenuhnya kepada mereka, dan hanya perlu memantau dari jauh untuk memastikan semuanya berjalan sesuai rencana. Pengikut pada tingkat ini hampir tidak memerlukan dukungan atau pujian yang sering, meskipun pengakuan tetap akan dihargai.',
    strengths: [
      'Memberdayakan tim berkinerja tinggi secara maksimal',
      'Membebaskan waktu pemimpin untuk fokus strategis',
      'Mendorong akuntabilitas dan kemandirian profesional',
    ],
    developmentTips: [
      'Tetap lakukan check-in berkala untuk memastikan keselarasan strategis',
      'Apresiasi pencapaian tim pada momen penting agar motivasi bertahan',
      'Siap turun tangan jika terjadi perubahan lingkup atau krisis baru',
    ],
    badgeClass: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
    accentColor: '#059669',
    bgSoftClass: 'bg-emerald-50',
    textClass: 'text-emerald-700',
    borderClass: 'border-emerald-200',
  },
};

export function getStyleDescription(style: string): string {
  const info = LEADERSHIP_STYLES[style as LeadershipStyleKey];
  if (!info) return '-';
  return `Pengikut: ${info.followerReadiness}.\nPemimpin: ${info.subtitle}.\nKarakteristik: ${info.characteristics}`;
}
