// Local content store — no backend, per project scope.
// Real literary Indonesian (sastra) transcripts drafted 1 Dec 2026, based on the
// actual historical content of the Voyager Golden Record. Timestamps are cue
// points in seconds — re-check them against the final trimmed audio length
// once the real clips are in (Phase 2) and nudge if they drift out of sync.
// `audioSrc` paths stay as placeholders until the 4 NASA clips are trimmed &
// added under /public/audio/ — swap the filename (remove "placeholder") and
// activateModule() in main.js will automatically stop using the beep stand-in.

export const MODULES = {
  1: {
    title: 'Pidato Perdamaian',
    auraColor: '#F6C453', // gold
    // SCOPE EXCEPTION (confirmed 1 Dec 2026): Module 1 is allowed to run
    // longer than the other modules' 20-45s budget, since it carries TWO
    // distinct historical messages (Waldheim's spoken UN speech + Carter's
    // written message). Target audio length ~75-80s. Document this
    // exception explicitly in the UAS report / QA checklist so it doesn't
    // read as scope creep — it's a deliberate, approved deviation.
    audioSrc: '/audio/module1-placeholder.mp3',
    showPortrait: true,
    // Sumber: sambutan Sekretaris Jenderal PBB Kurt Waldheim, 1977.
    // + Pesan tertulis Presiden AS Jimmy Carter, 1977 (ditambahkan 1 Des 2026).
    transcript: [
      { time: 0, text: 'Sebagai Sekretaris Jenderal Perserikatan Bangsa-Bangsa,' },
      { time: 4, text: 'organisasi yang menghimpun seratus empat puluh tujuh negara anggota—' },
      { time: 8, text: 'hampir mewakili seluruh penghuni planet Bumi ini—' },
      { time: 12, text: 'aku mengirimkan salam, atas nama segenap umat manusia di planet kita.' },
      { time: 17, text: 'Kami melangkah keluar dari tata surya, menuju semesta raya,' },
      { time: 21, text: 'semata mencari perdamaian dan persahabatan;' },
      { time: 25, text: 'mengajar jika kami dipanggil, dan belajar jika kami diberi kesempatan.' },
      { time: 30, text: 'Kami sadar sepenuhnya, planet ini dan segala penghuninya' },
      { time: 34, text: 'hanyalah secuil kecil dari semesta luas yang mengitari kami—' },
      { time: 38, text: 'dan dengan kerendahan hati serta harapan, kami melangkahkan kaki ini.' },
      // --- Pesan tertulis Presiden Jimmy Carter (bukan sambutan lisan Waldheim) ---
      { time: 43, text: '— Pesan Tertulis Presiden Jimmy Carter —' },
      { time: 46, text: 'Inilah hadiah dari sebuah dunia kecil nan jauh—' },
      { time: 50, text: 'tanda mata berupa suara, ilmu pengetahuan, citra, musik, pikiran, dan perasaan kami.' },
      { time: 55, text: 'Kami berupaya bertahan melewati zaman kami agar dapat hidup hingga zaman kalian.' },
      { time: 60, text: 'Kami berharap suatu hari nanti, setelah menyelesaikan persoalan-persoalan yang kami hadapi,' },
      { time: 65, text: 'kami dapat bergabung dengan komunitas peradaban galaksi.' },
      { time: 70, text: 'Piringan ini mewakili harapan dan tekad kami, serta niat baik kami di tengah semesta yang luas dan menakjubkan.' },
    ],
  },
  2: {
    title: 'Gelombang Pikiran & Cinta',
    auraColor: '#E88D9D', // rose
    audioSrc: '/audio/module2-placeholder.mp3',
    showPortrait: false,
    // Sumber: perekaman EEG/EKG Ann Druyan, 3 Juni 1977, dua hari setelah ia
    // dan Carl Sagan memutuskan untuk menikah.
    transcript: [
      { time: 0, text: 'Pada tanggal 3 Juni 1977, di New York,' },
      { time: 4, text: 'Ann Druyan duduk tenang, kabel-kabel terpasang di kepala dan dadanya.' },
      { time: 9, text: 'Ia baru saja berjanji untuk menikah—dua hari sebelumnya.' },
      { time: 13, text: 'Dalam satu jam perekaman, pikirannya mengalir:' },
      { time: 17, text: 'sejarah Bumi, perang dan damai, kelaparan dan harapan,' },
      { time: 21, text: 'dan di atas segalanya—cinta yang baru saja ia temukan.' },
      { time: 26, text: 'Gelombang otak dan detak jantungnya diubah menjadi bunyi,' },
      { time: 30, text: 'dikirim melintasi bintang-bintang, sebagai bukti:' },
      { time: 34, text: 'bahwa manusia pernah merasa, dan pernah mencinta.' },
    ],
  },
  3: {
    title: 'Salam 55 Bahasa & Anak Bumi',
    auraColor: '#F6C453', // amber/gold
    audioSrc: '/audio/module3-placeholder.mp3',
    showPortrait: false,
    // Sumber: salam dalam 55 bahasa (termasuk salam Bahasa Indonesia asli di
    // rekaman) + salam penutup oleh Nick Sagan, 6 tahun, dalam Bahasa Inggris
    // ("Hello from the children of planet Earth") — diterjemahkan di sini.
    transcript: [
      { time: 0, text: 'Dari enam puluh lima bahasa yang terekam, satu di antaranya adalah bahasa kita.' },
      { time: 5, text: 'Suara itu berkata lembut:' },
      { time: 8, text: '"Selamat malam, hadirin sekalian."' },
      { time: 12, text: '"Selamat berpisah, dan sampai bertemu lagi di waktu yang akan datang."' },
      { time: 17, text: 'Dan di antara suara-suara dewasa itu, terselip satu suara kanak-kanak—' },
      { time: 21, text: 'Nick Sagan, enam tahun, berkata dengan polos:' },
      { time: 25, text: '"Salam dari anak-anak planet Bumi."' },
    ],
  },
  4: {
    title: 'Peta Pulang & Sandi Morse',
    auraColor: '#6CD4FF', // cyan/indigo
    audioSrc: '/audio/module4-placeholder.mp3',
    showPortrait: false,
    // Sumber: diagram peta pulsar pada sampul Golden Record (14 pulsar sebagai
    // penanda posisi Bumi secara galaktik, diukir dalam satuan waktu biner).
    // Catatan: "Per aspera ad astra" BUKAN ukiran literal pada sampul asli —
    // baris ini disajikan sebagai pemaknaan puitis/terjemahan emosional dari
    // peta pulsar tersebut, bukan klaim sejarah harfiah. Pertimbangkan
    // melabeli baris ini "(makna)" di UI jika akurasi sejarah dinilai saat UAS.
    transcript: [
      { time: 0, text: 'Di sampul piringan, empat belas garis memancar dari satu titik—' },
      { time: 4, text: 'empat belas pulsar, degub jantung alam semesta, menjadi peta pulang.' },
      { time: 9, text: 'Setiap denyutnya terukir presisi, menunjukkan arah dan waktu:' },
      { time: 13, text: 'sebuah alamat kosmis, ditulis dalam bahasa fisika, bukan kata.' },
      { time: 18, text: 'Jika suatu saat makhluk lain menemukannya,' },
      { time: 22, text: 'mereka akan tahu: dari bintang mana pesan ini berasal.' },
      { time: 27, text: 'Dan jika diterjemahkan ke dalam satu ungkapan harapan—' },
      { time: 31, text: 'ia akan berbunyi: per aspera ad astra.' },
      { time: 35, text: 'Melalui kesulitan, menuju bintang-bintang.' },
    ],
  },
};
