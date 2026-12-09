"use client";
// The flogalhq header: same class names, so flogalhq-shell.css and glass.css
// style it unchanged. The menu sits outside the bar because the bar's blur would
// trap a fixed panel inside it.
import { useEffect, useRef, useState } from "react";

export interface NavProps {
  employer: string;
  homeHref: string;
  links: { href: string; label: string }[];
  language: { href: string; label: string; code: "en" | "es" } | null;
  cta: { href: string; label: string };
  labels: { menu: string; nav: string };
}

export function Nav({ employer, homeHref, links, language, cta, labels }: NavProps) {
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      toggle.current?.focus();
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [open]);

  return (
    <>
      <header className="nav">
        <div className="nav-inner">
          <a className="nav-brand" href={homeHref}>
            <span className="wordmark">{employer}</span>
          </a>
          <nav className="nav-main" aria-label={labels.nav}>
            <ul className="nav-links">
              {links.map((link) => (
                <li key={link.href}>
                  <a href={link.href}>{link.label}</a>
                </li>
              ))}
            </ul>
          </nav>
          {language && (
            <a className="nav-lang" href={language.href} hrefLang={language.code} lang={language.code}>
              {language.label}
            </a>
          )}
          <a className="nav-cta" href={cta.href}>
            {cta.label}
          </a>
          <button
            ref={toggle}
            className="nav-toggle"
            type="button"
            aria-label={labels.menu}
            aria-expanded={open}
            aria-controls="mobileNav"
            onClick={() => setOpen(!open)}
          >
            <span className="nav-toggle-bar" />
            <span className="nav-toggle-bar" />
            <span className="nav-toggle-bar" />
          </button>
        </div>
      </header>
      <div className="mobile-nav" id="mobileNav" hidden={!open}>
        <ul className="mobile-nav-links">
          {links.map((link) => (
            <li key={link.href}>
              <a href={link.href} onClick={() => setOpen(false)}>
                {link.label}
              </a>
            </li>
          ))}
        </ul>
        <a className="mobile-nav-cta" href={cta.href} onClick={() => setOpen(false)}>
          {cta.label}
        </a>
      </div>
    </>
  );
}
