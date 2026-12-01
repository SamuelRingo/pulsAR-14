// Local content store — no backend, per project scope.
// Fill in real timestamps + translated lines as you finalize transcripts in Phase 2.
// `audioSrc` paths are placeholders until the 4 NASA clips are trimmed & added under /public/audio/.

export const MODULES = {
  1: {
    title: 'Pidato Perdamaian',
    auraColor: '#F6C453', // gold
    audioSrc: '/audio/module1-placeholder.mp3',
    showPortrait: true,
    transcript: [
      { time: 0, text: '[Ganti dengan baris transkrip nyata — UN Opening Speech 1977]' },
      { time: 4, text: '[Baris 2...]' },
      { time: 8, text: '[Baris 3...]' },
    ],
  },
  2: {
    title: 'Gelombang Pikiran & Cinta',
    auraColor: '#E88D9D', // rose
    audioSrc: '/audio/module2-placeholder.mp3',
    showPortrait: false,
    transcript: [
      { time: 0, text: '[Ganti dengan baris transkrip nyata — Ann Druyan EEG/EKG]' },
      { time: 4, text: '[Baris 2...]' },
    ],
  },
  3: {
    title: 'Salam 55 Bahasa & Anak Bumi',
    auraColor: '#F6C453', // amber/gold
    audioSrc: '/audio/module3-placeholder.mp3',
    showPortrait: false,
    transcript: [
      { time: 0, text: '[Ganti dengan sapaan 55 bahasa — termasuk Bahasa Indonesia & Nick Sagan]' },
      { time: 4, text: '[Baris 2...]' },
    ],
  },
  4: {
    title: 'Peta Pulang & Sandi Morse',
    auraColor: '#6CD4FF', // cyan/indigo
    audioSrc: '/audio/module4-placeholder.mp3',
    showPortrait: false,
    transcript: [
      { time: 0, text: '[Ganti dengan baris transkrip nyata — Pulsar Map & "Per aspera ad astra"]' },
      { time: 4, text: '[Baris 2...]' },
    ],
  },
};
