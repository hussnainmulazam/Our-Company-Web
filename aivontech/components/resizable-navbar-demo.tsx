"use client";
import {
  Navbar,
  NavBody,
  NavItems,
  MobileNav,
  NavbarLogo,
  NavbarButton,
  MobileNavHeader,
  MobileNavToggle,
  MobileNavMenu,
} from "@/components/ui/resizable-navbar";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { api, type UserPublic } from "@/lib/api";

export default function NavbarDemo() {
  const navItems = [
    {
      name: "Home",
      link: "/",
    },
    {
      name: "Services",
      link: "/services",
    },
    {
      name: "About",
      link: "/about",
    },
    {
      name: "Careers",
      link: "/careers",
    },
    {
      name: "AivonTech Institute",
      link: "/institute",
      newTab: true,
    },
    {
      name: "Contact",
      link: "/contact",
    },
  ];

  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [user, setUser] = useState<UserPublic | null>(null);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    let active = true;
    api.auth
      .session()
      .then((res) => {
        if (active) setUser(res.authenticated ? res.user : null);
      })
      .catch(() => {
        if (active) setUser(null);
      });
    return () => {
      active = false;
    };
  }, [pathname]);

  const handleLogout = async () => {
    try {
      await api.auth.logout();
    } finally {
      setUser(null);
      setIsMobileMenuOpen(false);
      router.push("/");
      router.refresh();
    }
  };

  return (
    <div className="relative w-full">
      <Navbar>
        {/* Desktop Navigation */}
        <NavBody>
          <NavbarLogo userRole={user?.role} />
          <NavItems items={navItems} />
          <div className="relative z-20 flex shrink-0 items-center gap-2 whitespace-nowrap">
            {user ? (
              <NavbarButton
                as="button"
                type="button"
                onClick={handleLogout}
                variant="primary"
              >
                Sign out
              </NavbarButton>
            ) : (
              <NavbarButton href="/login" variant="primary">
                Sign in
              </NavbarButton>
            )}
          </div>
        </NavBody>

        {/* Mobile Navigation */}
        <MobileNav>
          <MobileNavHeader>
            <NavbarLogo userRole={user?.role} />
            <MobileNavToggle
              isOpen={isMobileMenuOpen}
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            />
          </MobileNavHeader>

          <MobileNavMenu
            isOpen={isMobileMenuOpen}
            onClose={() => setIsMobileMenuOpen(false)}
          >
            {navItems.map((item, idx) =>
              item.newTab ? (
                <a
                  key={`mobile-link-${idx}`}
                  href={item.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="relative text-neutral-600 dark:text-neutral-300"
                >
                  <span className="block">{item.name}</span>
                </a>
              ) : (
                <Link
                  key={`mobile-link-${idx}`}
                  href={item.link}
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="relative text-neutral-600 dark:text-neutral-300"
                >
                  <span className="block">{item.name}</span>
                </Link>
              ),
            )}
            <div className="flex w-full flex-col gap-3 pt-2 border-t border-slate-100">
              {user ? (
                <>
                  {user.role === "user" && (
                    <NavbarButton
                      href="/dashboard"
                      onClick={() => setIsMobileMenuOpen(false)}
                      variant="secondary"
                      className="w-full"
                    >
                      Client Dashboard
                    </NavbarButton>
                  )}
                  <NavbarButton
                    as="button"
                    type="button"
                    onClick={handleLogout}
                    variant="primary"
                    className="w-full"
                  >
                    Sign out
                  </NavbarButton>
                </>
              ) : (
                <NavbarButton
                  href="/login"
                  onClick={() => setIsMobileMenuOpen(false)}
                  variant="primary"
                  className="w-full"
                >
                  Sign in
                </NavbarButton>
              )}
            </div>
          </MobileNavMenu>
        </MobileNav>
      </Navbar>
    </div>
  );
}
