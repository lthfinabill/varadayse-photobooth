/**
 * Isi halaman "Behind Us".
 *
 * Teks di bawah ini adalah isi BAWAAN. Setelah migration 007 dijalankan, OWNER bisa mengubah
 * semuanya dari panel admin (tab "Behind Us"); yang tersimpan di database menimpa isi bawaan ini.
 * Foto pembuat bisa diunggah dari admin, atau ditaruh di public/assets/behind-us/luthfi.jpg.
 */

export interface BehindUsStep {
  title: string;
  text: string;
}

export interface BehindUsContent {
  intro: string;

  storyHeading: string;
  /** Paragraf dipisahkan baris kosong. */
  story: string;

  makerHeading: string;
  makerName: string;
  makerRole: string;
  makerLocation: string;
  /** URL foto. Kosong = tampilkan inisial. */
  makerPhoto: string;
  /** Paragraf dipisahkan baris kosong. */
  makerBio: string;

  howHeading: string;
  steps: BehindUsStep[];

  contactHeading: string;
  /** Alamat email tujuan (juga dipakai tombol "Send ur photostrip design"). Kosong = tombol email disembunyikan. */
  contactEmail: string;
  /** Tautan media sosial. Kosong = tombolnya disembunyikan. */
  behanceUrl: string;
  linkedinUrl: string;
  instagramUrl: string;

  submitLabel: string;
  submitNote: string;
  submitSubject: string;
  submitBody: string;
}

export const MAX_BEHIND_US_STEPS = 8;

export const DEFAULT_BEHIND_US: BehindUsContent = {
  intro: 'The story, the maker, and how Varadayse works.',

  storyHeading: 'How it all began',
  story: [
    'Varadayse started as a designer’s idea: photo strips should feel personal, not generic. Instead of one more app to install, the booth lives right in the browser. Open it on any phone, tablet, or laptop, strike a pose, and leave with a strip that carries its own frame, its own colors, and your memory.',
    'From the logo to every frame, sticker, and button, everything is drawn by hand and put together with care, so the booth feels like a small studio that you can carry in your pocket.',
  ].join('\n\n'),

  makerHeading: 'Meet the maker',
  makerName: 'Luthfi Nabil Ramadhan',
  makerRole: 'Graphic Designer & Branding Specialist',
  makerLocation: 'Bogor, Indonesia',
  makerPhoto: '/assets/behind-us/luthfi.jpg',
  makerBio: [
    'Luthfi is a graphic designer and branding specialist based in Bogor, Indonesia, working across brand identity, posters, and social media design.',
    'He created Varadayse: the logo, the frames, and the booth itself.',
  ].join('\n\n'),

  howHeading: 'How it works',
  steps: [
    { title: 'Choose', text: 'Pick a set of 1, 3, 4, or 6 photos.' },
    { title: 'Pose', text: 'Follow the countdown, or hold a peace sign to snap.' },
    { title: 'Decorate', text: 'Add a frame, a filter, stickers, and your signature.' },
    { title: 'Keep', text: 'Save the photo, GIF, or Live Photo, or scan the QR for your gallery.' },
  ],

  contactHeading: 'Say hello',
  contactEmail: 'luthfinabilramadhan@gmail.com',
  behanceUrl: 'https://www.behance.net/lthfinabill',
  linkedinUrl: 'https://www.linkedin.com/in/luthfinabilramadhan/',
  instagramUrl: 'https://www.instagram.com/lthfinabill/',

  submitLabel: 'Send ur photostrip design',
  submitNote:
    'PNG with transparent photo holes, 1200 × 1800 px or 2400 × 3600 px. Tell me if it is for 1, 3, 4, or 6 photos.',
  submitSubject: 'Photostrip design for Varadayse',
  submitBody: [
    'Hi Luthfi,',
    '',
    'I would like to send my photostrip design for Varadayse.',
    '',
    'Name:',
    'Layout (1, 3, 4, or 6 photos):',
    'Link to the design file (PNG, transparent photo holes):',
    '',
    'Thank you!',
  ].join('\n'),
};

const STRING_KEYS = (Object.keys(DEFAULT_BEHIND_US) as (keyof BehindUsContent)[]).filter(
  (key) => typeof DEFAULT_BEHIND_US[key] === 'string'
);

/** Menggabungkan data dari database dengan isi bawaan; nilai yang bentuknya salah diabaikan. */
export function mergeBehindUs(stored: unknown): BehindUsContent {
  const merged: BehindUsContent = {
    ...DEFAULT_BEHIND_US,
    steps: DEFAULT_BEHIND_US.steps.map((s) => ({ ...s })),
  };
  if (!stored || typeof stored !== 'object') return merged;
  const data = stored as Record<string, unknown>;

  for (const key of STRING_KEYS) {
    if (typeof data[key] === 'string') {
      (merged as unknown as Record<string, unknown>)[key] = data[key];
    }
  }

  if (Array.isArray(data.steps)) {
    const steps = data.steps
      .filter(
        (s): s is BehindUsStep =>
          !!s && typeof (s as BehindUsStep).title === 'string' && typeof (s as BehindUsStep).text === 'string'
      )
      .slice(0, MAX_BEHIND_US_STEPS)
      .map((s) => ({ title: s.title, text: s.text }));
    merged.steps = steps;
  }
  return merged;
}

/** Memecah teks menjadi paragraf (dipisahkan baris kosong). */
export function toParagraphs(text: string): string[] {
  return text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

/** Salinan setiap kiriman desain frame. */
const SUBMIT_CC = 'varadayse@gmail.com';

export function buildSubmitMailto(content: Pick<BehindUsContent, 'contactEmail' | 'submitSubject' | 'submitBody'>): string {
  return `mailto:${content.contactEmail}?cc=${SUBMIT_CC}&subject=${encodeURIComponent(content.submitSubject)}&body=${encodeURIComponent(content.submitBody)}`;
}

export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  const letters = parts.length === 1 ? parts[0].slice(0, 2) : parts[0][0] + parts[parts.length - 1][0];
  return letters.toUpperCase();
}
