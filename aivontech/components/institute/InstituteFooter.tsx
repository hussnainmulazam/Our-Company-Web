import Link from "next/link";
import { Mail, MapPin, Phone, UserCheck } from "lucide-react";
import { LazyBackgroundBeams } from "@/components/lazy-beams";
import { Logo } from "@/components/Logo";

export function InstituteFooter() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="bg-[#020617] text-white pt-20 pb-10 border-t border-white/5 relative overflow-hidden selection:bg-[#00B4D8]/30">
      {/* Immersive background glow & Grid */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-[size:24px_24px] pointer-events-none z-0"></div>
      <div className="absolute left-1/2 top-0 -translate-x-1/2 -z-10 h-[400px] w-[800px] rounded-full bg-[#00B4D8] opacity-10 blur-[120px] pointer-events-none"></div>

      {/* Interactive Laser Beams Background */}
      <LazyBackgroundBeams className="absolute inset-0 z-0 opacity-40 mix-blend-screen pointer-events-auto" />

      {/* Massive Background Watermark */}
      <div
        className="absolute bottom-0 left-0 right-0 w-full flex justify-center items-end pointer-events-none opacity-[0.15] select-none z-0 overflow-hidden pb-4"
        aria-hidden="true"
      >
        <span className="text-[14vw] font-black whitespace-nowrap tracking-tighter bg-gradient-to-b from-white to-transparent bg-clip-text text-transparent drop-shadow-2xl">
          INSTITUTE
        </span>
      </div>

      <div className="max-w-7xl mx-auto px-6 sm:px-8 relative z-10">
        {/* Links Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-x-8 gap-y-14 mb-16">
          {/* Institute Intro & Admissions Contact (Span 5) */}
          <div className="lg:col-span-5 pr-0 lg:pr-10">
            <Link
              href="/institute"
              className="font-bold text-2xl sm:text-3xl flex items-center gap-3 mb-6 focus:outline-none group"
            >
              <Logo variant="dark" className="h-9 w-auto" />
              <span className="text-lg font-extrabold tracking-tight text-[#00B4D8]">
                Institute
              </span>
            </Link>
            <p className="text-slate-300 font-light leading-relaxed mb-8 text-base">
              Training engineers and AI practitioners through mentor-led cohorts, production code reviews, and cryptographically verifiable completion credentials.
            </p>

            {/* Verified Direct Admissions Contact Information */}
            <div className="space-y-4 text-sm">
              <div className="flex items-center gap-4 group">
                <div className="w-10 h-10 shrink-0 rounded-full bg-white/5 border border-white/10 flex items-center justify-center group-hover:bg-[#00B4D8] group-hover:border-[#00B4D8] transition-all">
                  <Mail className="w-4 h-4 text-[#00B4D8] group-hover:text-white transition-colors" />
                </div>
                <div>
                  <span className="block text-[10px] uppercase tracking-widest text-slate-400">
                    Admissions Email
                  </span>
                  <a
                    href="mailto:contact@aivontech.com"
                    className="text-white hover:text-[#00B4D8] transition-colors font-medium tracking-wide"
                  >
                    contact@aivontech.com
                  </a>
                </div>
              </div>

              <div className="flex items-center gap-4 group">
                <div className="w-10 h-10 shrink-0 rounded-full bg-white/5 border border-white/10 flex items-center justify-center group-hover:bg-[#00B4D8] group-hover:border-[#00B4D8] transition-all">
                  <UserCheck className="w-4 h-4 text-[#00B4D8] group-hover:text-white transition-colors" />
                </div>
                <div>
                  <span className="block text-[10px] uppercase tracking-widest text-slate-400">
                    Academic Lead
                  </span>
                  <a
                    href="mailto:hussnainmulazam@gmail.com"
                    className="text-white hover:text-[#00B4D8] transition-colors font-medium tracking-wide"
                  >
                    hussnainmulazam@gmail.com
                  </a>
                </div>
              </div>

              <div className="flex items-center gap-4 group">
                <div className="w-10 h-10 shrink-0 rounded-full bg-white/5 border border-white/10 flex items-center justify-center group-hover:bg-[#00B4D8] group-hover:border-[#00B4D8] transition-all">
                  <Phone className="w-4 h-4 text-[#00B4D8] group-hover:text-white transition-colors" />
                </div>
                <div>
                  <span className="block text-[10px] uppercase tracking-widest text-slate-400">
                    Admissions Phone / WhatsApp
                  </span>
                  <a
                    href="tel:+923704570873"
                    className="text-white hover:text-[#00B4D8] transition-colors font-medium tracking-wide"
                  >
                    03704570873 (+92 370 4570873)
                  </a>
                </div>
              </div>

              <div className="flex items-center gap-4 group">
                <div className="w-10 h-10 shrink-0 rounded-full bg-white/5 border border-white/10 flex items-center justify-center group-hover:bg-[#00B4D8] group-hover:border-[#00B4D8] transition-all">
                  <MapPin className="w-4 h-4 text-[#00B4D8] group-hover:text-white transition-colors" />
                </div>
                <div>
                  <span className="block text-[10px] uppercase tracking-widest text-slate-400">
                    Campus Location
                  </span>
                  <span className="text-white font-medium tracking-wide">
                    Depalpur, Okara, Pakistan
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Institute Navigation */}
          <div className="lg:col-span-2">
            <h3 className="text-white font-extrabold mb-7 tracking-widest uppercase text-xs">
              Institute
            </h3>
            <ul className="space-y-4">
              {[
                { label: "Institute Home", href: "/institute" },
                { label: "Active Courses", href: "/institute/courses" },
                { label: "Verify Certificate", href: "/institute/verify" },
                { label: "About Academy", href: "/institute/about" },
                { label: "Student Login", href: "/institute/login" },
                { label: "Enroll Now", href: "/institute/signup" },
              ].map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="text-slate-200 hover:text-[#00B4D8] text-base font-light transition-all flex items-center group relative w-fit"
                  >
                    <span className="absolute -left-4 opacity-0 text-[#00B4D8] group-hover:opacity-100 group-hover:left-0 transition-all duration-300">
                      ›
                    </span>
                    <span className="group-hover:translate-x-3 transition-transform duration-300">
                      {item.label}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Learning Tracks & Company Bridge */}
          <div className="lg:col-span-3">
            <h3 className="text-white font-extrabold mb-7 tracking-widest uppercase text-xs">
              Programs &amp; Company
            </h3>
            <ul className="space-y-4">
              {[
                { name: "All Program Tracks", path: "/institute/courses" },
                { name: "Admissions Enquiry", path: "/institute#enquiry" },
                { name: "My Learning Portal", path: "/institute/student" },
                { name: "AivonTech Company", path: "/" },
                { name: "Enterprise Services", path: "/services" },
                { name: "Careers & Internships", path: "/careers" },
              ].map((link) => (
                <li key={link.name}>
                  <Link
                    href={link.path}
                    className="text-slate-200 hover:text-[#00B4D8] text-base font-light transition-all flex items-center group relative w-fit"
                  >
                    <span className="absolute bottom-0 left-0 w-0 h-[1px] bg-[#00B4D8] group-hover:w-full transition-all duration-500"></span>
                    {link.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Policies & Legal */}
          <div className="lg:col-span-2">
            <h3 className="text-white font-extrabold mb-7 tracking-widest uppercase text-xs">
              Policies &amp; Legal
            </h3>
            <ul className="space-y-4">
              {[
                { name: "Security Practices", path: "/security" },
                { name: "FAQ", path: "/faq" },
                { name: "Privacy Policy", path: "/privacy" },
                { name: "Terms of Service", path: "/terms" },
              ].map((legal) => (
                <li key={legal.path}>
                  <Link
                    href={legal.path}
                    className="text-slate-200 hover:text-[#00B4D8] text-base font-light transition-colors"
                  >
                    {legal.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Bottom Section: Copyright & Socials */}
        <div className="flex flex-col md:flex-row items-center justify-between gap-6 border-t border-white/10 pt-10">
          <div className="flex flex-col md:flex-row items-center gap-2 text-center md:text-left">
            <p className="text-white text-sm font-medium tracking-wide">
              &copy; {currentYear} AivonTech Institute — Division of AivonTech. All rights reserved.
            </p>
            <span className="hidden md:block text-white/50">•</span>
            <p className="text-slate-300 text-sm font-light">Depalpur, Okara, Pakistan</p>
          </div>

          <div className="flex items-center gap-3">
            <a
              href="https://www.linkedin.com"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="AivonTech Institute on LinkedIn"
              className="w-12 h-12 bg-white/[0.03] border border-white/5 rounded-2xl flex items-center justify-center text-white hover:bg-[#00B4D8] transition-all hover:-translate-y-2 hover:shadow-[0_10px_20px_rgba(0,180,216,0.3)]"
            >
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fillRule="evenodd"
                  d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z"
                  clipRule="evenodd"
                />
              </svg>
            </a>
            <a
              href="https://github.com"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="AivonTech Institute on GitHub"
              className="w-12 h-12 bg-white/[0.03] border border-white/5 rounded-2xl flex items-center justify-center text-white hover:bg-[#00B4D8] transition-all hover:-translate-y-2 hover:shadow-[0_10px_20px_rgba(0,180,216,0.3)]"
            >
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fillRule="evenodd"
                  d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"
                  clipRule="evenodd"
                />
              </svg>
            </a>
            <a
              href="https://x.com"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="AivonTech Institute on X"
              className="w-12 h-12 bg-white/[0.03] border border-white/5 rounded-2xl flex items-center justify-center text-white hover:bg-[#00B4D8] transition-all hover:-translate-y-2 hover:shadow-[0_10px_20px_rgba(0,180,216,0.3)]"
            >
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M8.29 20.251c7.547 0 11.675-6.253 11.675-11.675 0-.178 0-.355-.012-.53A8.348 8.348 0 0022 5.92a8.19 8.19 0 01-2.357.646 4.118 4.118 0 001.804-2.27 8.224 8.224 0 01-2.605.996 4.107 4.107 0 00-6.993 3.743 11.65 11.65 0 01-8.457-4.287 4.106 4.106 0 001.27 5.477A4.072 4.072 0 012.8 9.713v.052a4.105 4.105 0 003.292 4.022 4.095 4.095 0 01-1.853.07 4.108 4.108 0 003.834 2.85A8.233 8.233 0 012 18.407a11.616 11.616 0 006.29 1.84" />
              </svg>
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
