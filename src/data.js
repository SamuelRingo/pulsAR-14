// Local content store — no backend, per project scope.
// Narrative structure: 4-Chapter Linear Story Arc (user-controlled pacing).
//
// [USER INPUT NEEDED] — Replacement Guide:
// 1. Drop real .mp3 files into `public/audio/` matching `audioSrc` below,
//    then set `audioPlaceholder: false` (or delete the property) on that chapter.
// 2. Drop real .jpg/.png files into `public/images/` matching each `images[].src`,
//    then set `placeholder: false` on that image entry.
//    (Even if left `false` before the file exists, the hologram loader safely
//    falls back to the procedural canvas card on load error.)

export const CHAPTER_ORDER = [1, 2, 3, 4];

export const PROLOG = {
  eyebrow: "HUMANITY'S FARTHEST SPACECRAFT",
  title: 'VOYAGER 1',
  subtitle: '1977 — INTERSTELLAR',
  welcomeTitle: 'PIRINGAN EMAS VOYAGER',
  welcomeLines: [
    'Piringan Emas Voyager telah hadir di mejamu.',
    'Sebuah kapsul waktu dari tahun 1977—',
    'membawa suara, citra, dan harapan umat manusia.',
    'Tekan "Mulai Kisah: Bab 1" untuk mendengarnya.',
  ],
};

export const OUTRO = {
  header: 'EPILOG · TERIMA KASIH',
  badge: 'AD ASTRA · 1977',
  title: 'Terima Kasih — Per Aspera Ad Astra',
  auraColor: '#6CD4FF',
  lines: [
    'Terima kasih telah mendengarkan.',
    'Di tengah sunyinya samudra semesta, piringan ini masih terus melaju—',
    'membawa harapan kita menuju bintang-bintang.',
  ],
  imageCard: {
    title: 'Voyager 1 — Menuju Bintang',
    subtitle: 'Per Aspera Ad Astra',
    kind: 'pulsar-map',
    placeholder: true,
  },
};

export const MODULES = {
  1: {
    id: 1,
    chapterLabel: 'Bab 1 / 4',
    chapterHook: 'Kenapa Kita Mengirim Ini?',
    title: 'Pidato Perdamaian',
    auraColor: '#F6C453', // Warm Gold / Amber
    // SCOPE EXCEPTION (confirmed 1 Dec 2026): Module 1 runs ~75-80s to carry
    // both Kurt Waldheim's spoken UN speech and Jimmy Carter's written letter.
    audioSrc: '/audio/bab1_pidato_perdamaian.mp3',
    audioPlaceholder: true, // [USER INPUT NEEDED] set false once public/audio/bab1_pidato_perdamaian.mp3 exists
    durationHint: 76,
    images: [
      {
        time: 0,
        src: '/images/bab1_portrait.jpg',
        placeholder: true, // [USER INPUT NEEDED]
        title: 'Kurt Waldheim',
        subtitle: 'Sekjen PBB · 1977',
        kind: 'portrait-waldheim',
      },
      {
        time: 43,
        src: '/images/bab1_carter.jpg',
        placeholder: true, // [USER INPUT NEEDED]
        title: 'Jimmy Carter',
        subtitle: 'Presiden AS · Pesan Tertulis',
        kind: 'portrait-carter',
      },
    ],
    transcript: [
      { time: 0, speaker: 'PBB · KURT WALDHEIM', text: 'Sebagai Sekretaris Jenderal Perserikatan Bangsa-Bangsa,' },
      { time: 4, text: 'organisasi yang menghimpun seratus empat puluh tujuh negara anggota—' },
      { time: 8, text: 'hampir mewakili seluruh penghuni planet Bumi ini—' },
      { time: 12, text: 'aku mengirimkan salam, atas nama segenap umat manusia di planet kita.' },
      { time: 17, text: 'Kami melangkah keluar dari tata surya, menuju semesta raya,' },
      { time: 21, text: 'semata mencari perdamaian dan persahabatan;' },
      { time: 25, text: 'mengajar jika kami dipanggil, dan belajar jika kami diberi kesempatan.' },
      { time: 30, text: 'Kami sadar sepenuhnya, planet ini dan segala penghuninya' },
      { time: 34, text: 'hanyalah secuil kecil dari semesta luas yang mengitari kami—' },
      { time: 38, text: 'dan dengan kerendahan hati serta harapan, kami melangkahkan kaki ini.' },
      { time: 43, speaker: 'PRESIDEN JIMMY CARTER', text: '— Pesan Tertulis Presiden Jimmy Carter —' },
      { time: 46, text: 'Inilah hadiah dari sebuah dunia kecil nan jauh—' },
      { time: 50, text: 'tanda mata berupa suara, ilmu pengetahuan, citra, musik, pikiran, dan perasaan kami.' },
      { time: 55, text: 'Kami berupaya bertahan melewati zaman kami agar dapat hidup hingga zaman kalian.' },
      { time: 60, text: 'Kami berharap suatu hari nanti, setelah menyelesaikan persoalan-persoalan yang kami hadapi,' },
      { time: 65, text: 'kami dapat bergabung dengan komunitas peradaban galaksi.' },
      { time: 70, text: 'Piringan ini mewakili harapan dan tekad kami, serta niat baik kami di tengah semesta.' },
    ],
  },

  2: {
    id: 2,
    chapterLabel: 'Bab 2 / 4',
    chapterHook: 'Potret Kehidupan, Sains & Cinta',
    title: 'Citra Bumi & Gelombang Pikiran',
    auraColor: '#E88D9D', // Soft Rose / Violet
    audioSrc: '/audio/bab2_gelombang_cinta.mp3',
    audioPlaceholder: true, // [USER INPUT NEEDED] set false once public/audio/bab2_gelombang_cinta.mp3 exists
    durationHint: 40,
    images: [
      {
        time: 0,
        src: '/images/bab2_sagan_druyan.jpg',
        placeholder: true, // [USER INPUT NEEDED]
        title: 'Carl Sagan & Ann Druyan',
        subtitle: 'Rekaman EEG / EKG · 3 Juni 1977',
        kind: 'sagan-druyan',
      },
      {
        time: 13,
        src: '/images/bab2_earth.jpg',
        placeholder: true, // [USER INPUT NEEDED]
        title: 'Citra Planet Bumi',
        subtitle: 'Arsip 116 Foto Golden Record',
        kind: 'earth',
      },
      {
        time: 21,
        src: '/images/bab2_dna.png',
        placeholder: true, // [USER INPUT NEEDED]
        title: 'Struktur DNA & Sains',
        subtitle: 'Definisi Biologi & Tata Surya',
        kind: 'dna',
      },
      {
        time: 28,
        src: '/images/bab2_tajmahal.jpg',
        placeholder: true, // [USER INPUT NEEDED]
        title: 'Taj Mahal & Karya Manusia',
        subtitle: 'Arsitektur & Peradaban Bumi',
        kind: 'tajmahal',
      },
    ],
    transcript: [
      { time: 0, speaker: 'NEW YORK · 3 JUNI 1977', text: 'Pada tanggal 3 Juni 1977, di New York,' },
      { time: 4, text: 'Ann Druyan duduk tenang, sensor EEG dan EKG terpasang di kepala dan dadanya.' },
      { time: 9, text: 'Dua hari sebelumnya, ia dan Carl Sagan baru saja berjanji untuk menikah.' },
      { time: 13, speaker: '116 CITRA & GELOMBANG OTAK', text: 'Di samping 116 citra tata surya, Bumi, DNA, hingga Taj Mahal—' },
      { time: 17, text: 'dalam satu jam perekaman itu, pikirannya mengalir bebas:' },
      { time: 21, text: 'tentang sejarah panjang Bumi, sains, kemanusiaan, perang dan damai,' },
      { time: 26, text: 'dan di atas segalanya—cinta yang baru saja ia temukan.' },
      { time: 30, text: 'Gelombang otak dan detak jantungnya diubah menjadi bunyi yang berdenyut,' },
      { time: 34, text: 'dikirim melintasi bintang-bintang sebagai bukti: manusia pernah merasa, dan pernah mencinta.' },
    ],
  },

  3: {
    id: 3,
    chapterLabel: 'Bab 3 / 4',
    chapterHook: 'Salam dari Penjuru Bumi',
    title: 'Bahasa Lintas Peradaban & Anak Bumi',
    auraColor: '#FF9F68', // Warm Sunrise / Coral-Gold
    audioSrc: '/audio/bab3_salam_bahasa.mp3',
    audioPlaceholder: true, // [USER INPUT NEEDED] set false once public/audio/bab3_salam_bahasa.mp3 exists
    durationHint: 36,
    images: [
      {
        time: 0,
        src: '/images/bab3_greetings.jpg',
        placeholder: true, // [USER INPUT NEEDED]
        title: '55 Bahasa Lintas Zaman',
        subtitle: '>65% Populasi Dunia · 1977',
        kind: 'languages',
      },
      {
        time: 27,
        src: '/images/bab3_greetings.jpg',
        placeholder: true, // [USER INPUT NEEDED]
        title: 'Nick Sagan (6 Tahun)',
        subtitle: '"Hello from the children of planet Earth!"',
        kind: 'child-earth',
      },
    ],
    transcript: [
      { time: 0, speaker: '55 BAHASA DUNIA', text: 'Lima puluh lima bahasa kuno dan modern menyapa dari satu piringan emas.' },
      { time: 4, speaker: 'AKADIA / SUMERIA · ±6.000 THN', text: '"Semoga semuanya baik-baik saja."' },
      { time: 9, speaker: 'ARAB', text: '"Salam untuk sahabat-sahabat kami di bintang-bintang. Semoga waktu mempertemukan kita."' },
      { time: 15, speaker: 'AMOY (MIN NAN)', text: '"Sahabat angkasa, apa kabar kalian semua? Sudahkah kalian makan? Datanglah berkunjung."' },
      { time: 21, speaker: 'INDONESIA · ILYAS HARUN', text: '"Selamat malam, hadirin sekalian. Selamat berpisah dan sampai bertemu lagi di lain waktu."' },
      { time: 27, speaker: 'INGGRIS · NICK SAGAN (6 THN)', text: 'Dan seorang anak kecil menutup salam seluruh umat manusia:' },
      { time: 31, text: '"Halo dari anak-anak planet Bumi!"' },
    ],
  },

  4: {
    id: 4,
    chapterLabel: 'Bab 4 / 4 (Epilog)',
    chapterHook: 'Jalan Pulang Menuju Bintang',
    title: 'Peta Pulsar & Jam Kosmis',
    auraColor: '#6CD4FF', // Deep Cyan / Indigo
    audioSrc: '/audio/bab4_peta_pulsar.mp3',
    audioPlaceholder: true, // [USER INPUT NEEDED] set false once public/audio/bab4_peta_pulsar.mp3 exists
    durationHint: 38,
    highlightEngraving: true,
    images: [
      {
        time: 0,
        src: '/images/bab4_pulsar_diagram.png',
        placeholder: true, // [USER INPUT NEEDED]
        title: 'Peta 14 Pulsar & Jam U-238',
        subtitle: 'Penunjuk Arah & Waktu 4,5 Miliar Tahun',
        kind: 'pulsar-map',
      },
    ],
    transcript: [
      { time: 0, speaker: 'DIAGRAM SAMPUL EMAS', text: 'Di sampul piringan, empat belas garis memancar dari satu titik—' },
      { time: 4, text: 'empat belas pulsar, mercusuar alam semesta, menjadi peta pulang menuju Matahari.' },
      { time: 9, text: 'Di sisinya terukir jam radioaktif Uranium-238: penanda usia empat koma lima miliar tahun,' },
      { time: 14, text: 'agar penemu kelak tahu kapan pesan ini dilepaskan ke ruang antarbintang.' },
      { time: 19, text: 'Sebuah alamat kosmis yang ditulis dalam bahasa fisika dan cahaya, bukan kata.' },
      { time: 24, text: 'Jika miliaran tahun lagi sebuah tangan asing menyentuh ukiran emas ini,' },
      { time: 29, speaker: 'MAKNA PUITIS · HARAPAN', text: 'mereka akan mengerti gema harapan kita—per aspera ad astra:' },
      { time: 33, text: 'Melalui kesulitan, menuju bintang-bintang.' },
    ],
  },
};
