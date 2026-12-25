import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Instagram, Linkedin, Mail } from 'lucide-react';
import { Header, LiveTimeBadge } from '../components/common/VaradayseLogo';
import { buildSubmitMailto, initialsOf, toParagraphs } from '../config/behindUs';
import { useBehindUs } from '../services/behindUsService';

const STEP_COLORS = ['#8B1232', '#4D674F', '#194765', '#382F29'];

/** Kartu bergaya editor: kotak abu dengan bilah judul berwarna. */
const Card: React.FC<{
  title: string;
  color: string;
  children: React.ReactNode;
}> = ({ title, color, children }) => (
  <section className="bg-[#D9D9D9] shadow-vara-card">
    <h2
      className="px-4 md:px-6 py-2.5 text-sm md:text-base font-semibold tracking-tight text-[#E9ECE9]"
      style={{ backgroundColor: color }}
    >
      {title}
    </h2>
    <div className="p-4 md:p-6">{children}</div>
  </section>
);

type ContactId = 'email' | 'behance' | 'linkedin' | 'instagram';

const ContactIcon: React.FC<{ id: ContactId }> = ({ id }) => {
  switch (id) {
    case 'email':
      return <Mail size={22} strokeWidth={2} />;
    case 'linkedin':
      return <Linkedin size={22} strokeWidth={2} />;
    case 'instagram':
      return <Instagram size={22} strokeWidth={2} />;
    default:
      // Logo Behance berupa tulisan "Bē"
      return <span className="text-lg font-bold leading-none tracking-tight">Bē</span>;
  }
};

export const BehindUsPage: React.FC = () => {
  const { content: c } = useBehindUs();
  const [photoFailed, setPhotoFailed] = useState(false);

  // Foto bawaan bisa gagal dimuat sebelum isi dari database tiba; coba lagi saat URL foto berganti.
  useEffect(() => {
    setPhotoFailed(false);
  }, [c.makerPhoto]);

  // Tombol kontak hanya tampil jika tautannya diisi
  type ContactItem = { id: ContactId; label: string; href: string; external: boolean };
  const contacts = (
    [
      {
        id: 'email',
        label: 'Email',
        href: c.contactEmail ? `mailto:${c.contactEmail}` : '',
        external: false,
      },
      { id: 'behance', label: 'Behance', href: c.behanceUrl, external: true },
      { id: 'linkedin', label: 'LinkedIn', href: c.linkedinUrl, external: true },
      {
        id: 'instagram',
        label: 'Instagram',
        href: c.instagramUrl,
        external: true,
      },
    ] as ContactItem[]
  ).filter((item) => item.href.trim() !== '');

  return (
    <div className="min-h-app flex flex-col bg-[#E9ECE9] text-[#101014] relative overflow-hidden">
      <Header />

      {/* Empat garis vertikal, sama seperti halaman Home */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-2 md:right-[4%] flex gap-1.5 md:gap-5 z-0"
      >
        <div className="w-2 md:w-6 h-full bg-[#8B1232]" />
        <div className="w-2 md:w-6 h-full bg-[#4D674F]" />
        <div className="w-2 md:w-6 h-full bg-[#194765]" />
        <div className="w-2 md:w-6 h-full bg-[#382F29]" />
      </div>

      <main className="flex-1 relative z-10 w-full max-w-4xl mx-auto px-5 md:px-8 py-8 md:py-12 space-y-7 md:space-y-9">
        <header className="text-center">
          <h1 className="text-[1.9rem] sm:text-5xl md:text-6xl font-semibold tracking-tight">Behind Us</h1>
          <p className="mt-2 text-xs md:text-sm max-w-md mx-auto">{c.intro}</p>
        </header>

        <Card title={c.storyHeading} color="#8B1232">
          <div className="space-y-3 text-sm md:text-base leading-relaxed text-justify">
            {toParagraphs(c.story).map((p) => (
              <p key={p}>{p}</p>
            ))}
          </div>
        </Card>

        <Card title={c.makerHeading} color="#4D674F">
          <div className="grid md:grid-cols-[230px_1fr] gap-7 md:gap-10 items-center">
            <div className="mx-auto w-[190px] md:w-[230px] -rotate-[2deg] bg-[#E9ECE9] p-2 pb-8 shadow-vara-card">
              {photoFailed || !c.makerPhoto ? (
                <div
                  role="img"
                  aria-label={c.makerName}
                  className="aspect-[4/5] w-full bg-[#3D3D3F] text-[#E9ECE9] flex items-center justify-center text-5xl font-semibold tracking-tight"
                >
                  {initialsOf(c.makerName)}
                </div>
              ) : (
                <img
                  key={c.makerPhoto}
                  src={c.makerPhoto}
                  alt={c.makerName}
                  onError={() => setPhotoFailed(true)}
                  className="aspect-[4/5] w-full object-cover bg-[#3D3D3F]"
                />
              )}
            </div>

            <div className="text-center md:text-left">
              <h3 className="text-xl md:text-2xl font-semibold tracking-tight">{c.makerName}</h3>
              <p className="mt-1 text-xs md:text-sm font-medium text-[#8B1232]">
                {[c.makerRole, c.makerLocation].filter(Boolean).join(' · ')}
              </p>
              <div className="mt-4 space-y-3 text-sm md:text-base leading-relaxed">
                {toParagraphs(c.makerBio).map((p) => (
                  <p key={p}>{p}</p>
                ))}
              </div>
            </div>
          </div>
        </Card>

        <Card title={c.howHeading} color="#194765">
          <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {c.steps.map((step, i) => (
              <li key={step.title} className="flex sm:flex-col items-start gap-3">
                <span
                  className="shrink-0 w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold text-[#E9ECE9]"
                  style={{
                    backgroundColor: STEP_COLORS[i % STEP_COLORS.length],
                  }}
                >
                  {i + 1}
                </span>
                <div>
                  <h3 className="text-base font-semibold tracking-tight">{step.title}</h3>
                  <p className="mt-1 text-xs md:text-sm leading-snug">{step.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </Card>

        <Card title={c.contactHeading} color="#382F29">
          <div className="flex flex-col items-center gap-6">
            <div className="flex items-center justify-center gap-3 md:gap-4">
              {contacts.map((item) => (
                <a
                  key={item.id}
                  href={item.href}
                  target={item.external ? '_blank' : undefined}
                  rel={item.external ? 'noopener noreferrer' : undefined}
                  aria-label={item.label}
                  title={item.label}
                  className="btn-pop w-12 h-12 md:w-14 md:h-14 rounded-lg bg-[#3D3D3F] hover:bg-[#101014] text-[#E9ECE9] flex items-center justify-center shadow-[0_4px_0_#9E9E9E] focus:outline-none focus-visible:ring-4 focus-visible:ring-[#8B1232]/40"
                >
                  <ContactIcon id={item.id} />
                </a>
              ))}
            </div>

            <div className="flex flex-col items-center gap-2 text-center">
              {c.contactEmail && c.submitLabel && (
                <a
                  href={buildSubmitMailto(c)}
                  className="btn-pop inline-flex items-center justify-center gap-2 px-6 h-[54px] md:h-[60px] bg-[#E9ECE9] border-2 border-dashed border-[#3D3D3F] rounded-xl shadow-[0_4px_0_#9E9E9E] text-base md:text-lg text-[#3D3D3F] focus:outline-none focus-visible:ring-4 focus-visible:ring-[#8B1232]/40"
                >
                  <span>{c.submitLabel}</span>
                  <ArrowUpRight size={20} strokeWidth={2} />
                </a>
              )}
              {c.submitNote && <p className="text-[11px] md:text-xs max-w-sm leading-snug">{c.submitNote}</p>}
            </div>
          </div>
        </Card>

        <div className="text-center">
          <Link
            to="/"
            className="btn-pop inline-flex items-center justify-center px-6 h-[44px] bg-[#3D3D3F] hover:bg-[#101014] text-[#E9ECE9] text-sm rounded-lg"
          >
            Back to Home
          </Link>
        </div>
      </main>

      <LiveTimeBadge />
    </div>
  );
};
