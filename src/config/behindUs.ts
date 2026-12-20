/**
 * Isi halaman "Behind Us". Ubah teks, tautan, dan foto di sini.
 * Foto pembuat: taruh file di public/assets/behind-us/luthfi.jpg
 * (jika file tidak ada, halaman menampilkan inisial sebagai pengganti).
 */

export const CONTACT_EMAIL = 'luthfinabilramadhan@gmail.com';

export interface BehindUsContact {
  id: 'email' | 'behance' | 'linkedin' | 'instagram';
  label: string;
  href: string;
}

export const BEHIND_US = {
  title: 'Behind Us',
  intro: 'The story, the maker, and how Varadayse works.',

  story: {
    heading: 'How it all began',
    paragraphs: [
      'Varadayse started as a designer’s idea: photo strips should feel personal, not generic. Instead of one more app to install, the booth lives right in the browser. Open it on any phone, tablet, or laptop, strike a pose, and leave with a strip that carries its own frame, its own colors, and your memory.',
      'From the logo to every frame, sticker, and button, everything is drawn by hand and put together with care, so the booth feels like a small studio that you can carry in your pocket.',
    ],
  },

  maker: {
    heading: 'Meet the maker',
    name: 'Luthfi Nabil Ramadhan',
    role: 'Graphic Designer & Branding Specialist',
    location: 'Bogor, Indonesia',
    photo: '/assets/behind-us/luthfi.jpg',
    initials: 'LN',
    bio: [
      'Luthfi is a graphic designer and branding specialist based in Bogor, Indonesia, working across brand identity, posters, and social media design.',
      'He created Varadayse: the logo, the frames, and the booth itself.',
    ],
  },

  how: {
    heading: 'How it works',
    steps: [
      { title: 'Choose', text: 'Pick a set of 1, 3, 4, or 6 photos.' },
      { title: 'Pose', text: 'Follow the countdown, or hold a peace sign to snap.' },
      { title: 'Decorate', text: 'Add a frame, a filter, stickers, and your signature.' },
      { title: 'Keep', text: 'Save the photo, GIF, or Live Photo, or scan the QR for your gallery.' },
    ],
  },

  contact: {
    heading: 'Say hello',
    items: [
      { id: 'email', label: 'Email', href: `mailto:${CONTACT_EMAIL}` },
      { id: 'behance', label: 'Behance', href: 'https://www.behance.net/lthfinabill' },
      { id: 'linkedin', label: 'LinkedIn', href: 'https://www.linkedin.com/in/luthfinabilramadhan/' },
      { id: 'instagram', label: 'Instagram', href: 'https://www.instagram.com/lthfinabill/' },
    ] as BehindUsContact[],
  },

  submit: {
    label: 'Send ur photostrip design',
    note: 'PNG with transparent photo holes, 1200 × 1800 px or 2400 × 3600 px. Tell me if it is for 1, 3, 4, or 6 photos.',
    subject: 'Photostrip design for Varadayse',
    body: [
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
  },
};

export function buildSubmitMailto(): string {
  const { subject, body } = BEHIND_US.submit;
  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
