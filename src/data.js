// Local content store — no backend, per project scope.
// Narrative structure: 4-Chapter Linear Story Arc (user-controlled pacing).
//
// Final Polish Pass (pulsAR-14, 2 Dec 2026) — media status:
// - Bab 1 audio: Kurt Waldheim's real 1977 UN greeting (verified line-for-line against
//   the transcript below), transcoded to mp3 for universal <audio> support.
// - Bab 2 audio: Ann Druyan's real sonified brainwave/EKG recording.
// - Bab 3 audio: the real multi-language greetings cut (Akkadian/Arabic/Amoy/Indonesian/
//   English-child), matching the transcript's language order.
// - Bab 4 audio: the real Voyager pulsar radio sample.
// - Images with a confirmed matching real photo/clip are wired in below (`placeholder: false`).
// - Entries still marked `placeholder: true` have no matching real asset yet — they keep
//   using the procedural canvas card, which is a clean, intentional fallback, not a bug.
//   Drop a real .jpg/.png/.gif into `public/images/` at the given `src` and flip the flag
//   to `false` once one is sourced. (Even if left `false` before the file exists, the
//   hologram loader safely falls back to the procedural canvas card on load error.)

export const CHAPTER_ORDER = [1, 2, 3, 4];

export const AUDIO_ASSETS = {
  ambient: '/audio/ambient_space.mp3',   // 35.00s seamless loop
  tapeClick: '/audio/sfx_tape_click.mp3', // 1.20s mechanical deck SFX
};

export const PROLOG = {
  eyebrow: "HUMANITY'S FARTHEST SPACECRAFT",
  title: 'VOYAGER 1',
  subtitle: '1977 — INTERSTELLAR',
  welcomeTitle: 'PIRINGAN EMAS VOYAGER',
  audioSrc: '/audio/intro_narasi.mp3', // 17.76s
  welcomeLines: [
    'Tahun 1977, Voyager Satu meluncur dengan sebuah piringan emas di sisinya.',
    'Di dalamnya: suara kita, gambar kita, salam kita.',
    'Sebuah pesan yang dikirim ke ruang hampa—tanpa pernah tahu apakah akan ada yang mendengarnya.',
    'Tekan "Mulai Kisah: Bab 1" untuk mendengarnya.',
  ],
  transcript: [
    { time: 0.0, speaker: 'PROLOG · 1977', text: 'Tahun 1977, Voyager Satu meluncur dengan sebuah piringan emas di sisinya.' },
    { time: 7.0, text: 'Di dalamnya: suara kita, gambar kita, salam kita.' },
    { time: 11.8, text: 'Sebuah pesan yang dikirim ke ruang hampa—tanpa pernah tahu apakah akan ada yang mendengarnya.' },
    { time: 17.2, text: 'Tekan "Mulai Kisah: Bab 1" untuk mendengarnya.' },
  ],
};

export const OUTRO = {
  header: 'EPILOG · TERIMA KASIH',
  badge: 'AD ASTRA · 1977',
  title: 'Terima Kasih — Per Aspera Ad Astra',
  auraColor: '#6CD4FF',
  audioSrc: '/audio/outro_narasi.mp3', // 18.96s
  lines: [
    'Terima kasih sudah mendengarkan.',
    'Suatu hari, kita tak akan lagi bisa mendengar Voyager.',
    'Ia tak akan tahu. Mungkin di luar sana tak ada siapa-siapa.',
    'Tapi ia akan tetap melaju, membawa bukti kecil bahwa kita pernah ada.',
  ],
  transcript: [
    { time: 0.0, speaker: 'EPILOG · VOYAGER 1', text: 'Terima kasih sudah mendengarkan.' },
    { time: 4.2, text: 'Suatu hari, kita tak akan lagi bisa mendengar Voyager.' },
    { time: 8.8, text: 'Ia tak akan tahu. Mungkin di luar sana tak ada siapa-siapa.' },
    { time: 14.2, text: 'Tapi ia akan tetap melaju, membawa bukti kecil bahwa kita pernah ada.' },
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
    auraColor: '#F2B84B',
    audioSrc: '/audio/bab1_pidato_perdamaian.mp3',
    audioPlaceholder: false,
    followUpAudioSrc: '/audio/bab1_carter_narasi.mp3', // 48.72s
    followUpDelayMs: 500,
    durationHint: 96,
    images: [
      {
        time: 0,
        src: '/images/bab1_portrait.jpg',
        placeholder: false,
        title: 'Kurt Waldheim',
        subtitle: 'Sekjen PBB · 1977',
        kind: 'portrait-waldheim',
      },
      {
        time: 0, // shown when followUpAudioSrc (Carter) starts
        isFollowUp: true,
        src: '/images/bab1_carter.jpg',
        placeholder: true,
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
      { time: 21, text: 'semata mencari perdamaian dan persahatan;' },
      { time: 25, text: 'mengajar jika kami dipanggil, dan belajar jika kami diberi kesempatan.' },
      { time: 30, text: 'Kami sadar sepenuhnya, planet ini dan segala penghuninya' },
      { time: 34, text: 'hanyalah secuil kecil dari semesta luas yang mengitari kami—' },
      { time: 38, text: 'dan dengan kerendahan hati serta harapan, kami melangkahkan kaki ini.' },
    ],
    followUpTranscript: [
      { time: 0.0, speaker: 'PRESIDEN JIMMY CARTER', text: 'Bersama rekaman suara itu, Presiden Jimmy Carter menitipkan pesan tertulis—' },
      { time: 5.2, text: 'sebuah surat yang diperkirakan akan bertahan satu miliar tahun ke depan, jauh setelah wajah Bumi berubah.' },
      { time: 12.5, text: 'Di antara dua ratus miliar bintang di galaksi kita, jika ada yang kelak menemukannya,' },
      { time: 18.5, text: 'inilah pesan dari sebuah dunia kecil nan jauh: tanda mata berupa suara, sains, citra, musik, serta perasaan kami.' },
      { time: 27.0, text: 'Kami tengah berjuang melewati zaman kami agar dapat hidup hingga zaman kalian—' },
      { time: 32.5, text: 'berharap suatu hari nanti, setelah menuntaskan persoalan di Bumi, kami bisa bergabung dalam peradaban galaksi.' },
      { time: 40.5, text: 'Piringan ini adalah wujud harapan, tekad, serta niat baik kami di tengah semesta yang luas dan menakjubkan.' },
    ],
  },

  2: {
    id: 2,
    chapterLabel: 'Bab 2 / 4',
    chapterHook: 'Potret Kehidupan, Sains & Cinta',
    title: 'Citra Bumi & Gelombang Pikiran',
    auraColor: '#E88D9D', // Soft Rose / Violet
    audioSrc: '/audio/bab2_gelombang_cinta.mp3',
    audioPlaceholder: false, // real Ann Druyan brainwave/EKG recording now in public/audio/
    durationHint: 40,
    images: [
      {
        time: 0,
        src: '/images/bab2_sagan_druyan.jpg',
        placeholder: false, // real Carl Sagan photo in public/images/
        title: 'Carl Sagan & Ann Druyan',
        subtitle: 'Rekaman EEG / EKG · 3 Juni 1977',
        kind: 'sagan-druyan',
      },
      {
        time: 13,
        src: '/images/bab2_earth.png',
        placeholder: false, // real Earth-atmosphere photo in public/images/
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
    audioPlaceholder: false, // real multi-language greetings cut now in public/audio/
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
        src: '/images/bab3_child_earth.gif',
        placeholder: false, // real "Children with Globe" clip in public/images/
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
    audioPlaceholder: false, // real Voyager pulsar radio sample now in public/audio/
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
