import Link from "next/link";
import { ArrowLeft, Mail, MapPin, Phone } from "lucide-react";
import { Logo } from "@/components/Logo";

export function InstituteFooter() {
  return (
    <footer className="bg-[#0F2544] text-slate-200 border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10 pb-12 border-b border-white/10">
          {/* Brand */}
          <div className="space-y-4">
            <Link href="/institute" className="inline-flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center p-1.5">
                <Logo variant="icon" className="w-full h-full" />
              </span>
              <span className="text-lg font-extrabold tracking-tight text-white">
                AivonTech <span className="text-[#00B4D8]">Institute</span>
              </span>
            </Link>
            <p className="text-sm text-slate-300 font-light leading-relaxed">
              Practical software engineering, AI systems, cloud infrastructure, and cybersecurity cohorts taught by
              practicing enterprise architects.
            </p>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-cyan-300 hover:text-white transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back to AivonTech
            </Link>
          </div>

          {/* Institute Links */}
          <div className="space-y-4">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-white">Academy</h3>
            <ul className="space-y-2.5 text-sm text-slate-300">
              <li>
                <Link href="/institute" className="hover:text-[#00B4D8] transition-colors">
                  Institute Home
                </Link>
              </li>
              <li>
                <Link href="/institute/courses" className="hover:text-[#00B4D8] transition-colors">
                  Active Courses
                </Link>
              </li>
              <li>
                <Link href="/institute/about" className="hover:text-[#00B4D8] transition-colors">
                  About the Institute
                </Link>
              </li>
              <li>
                <Link href="/institute/verify" className="hover:text-[#00B4D8] transition-colors">
                  Verify Certificate
                </Link>
              </li>
            </ul>
          </div>

          {/* AivonTech Company Links */}
          <div className="space-y-4">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-white">AivonTech</h3>
            <ul className="space-y-2.5 text-sm text-slate-300">
              <li>
                <Link href="/" className="hover:text-[#00B4D8] transition-colors">
                  Company Website
                </Link>
              </li>
              <li>
                <Link href="/services" className="hover:text-[#00B4D8] transition-colors">
                  Enterprise Services
                </Link>
              </li>
              <li>
                <Link href="/careers" className="hover:text-[#00B4D8] transition-colors">
                  Careers & Internships
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-[#00B4D8] transition-colors">
                  Contact Admissions
                </Link>
              </li>
            </ul>
          </div>

          {/* Campus Contact */}
          <div className="space-y-4">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-white">Admissions Office</h3>
            <ul className="space-y-3 text-sm text-slate-300">
              <li className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#00B4D8] shrink-0 mt-0.5" />
                <span>Depalpur, District Okara, Punjab, Pakistan</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-[#00B4D8] shrink-0" />
                <a href="tel:03704570873" className="hover:text-[#00B4D8] transition-colors">
                  03704570873
                </a>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-[#00B4D8] shrink-0" />
                <a href="mailto:contact@aivontech.com" className="hover:text-[#00B4D8] transition-colors">
                  contact@aivontech.com
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
          <p>© {new Date().getFullYear()} AivonTech Institute — Division of AIvontech. All rights reserved.</p>
          <div className="flex items-center gap-5">
            <Link href="/privacy" className="hover:text-white transition-colors">
              Privacy Policy
            </Link>
            <Link href="/terms" className="hover:text-white transition-colors">
              Terms
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
