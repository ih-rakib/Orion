import type { Metadata } from "next";
import Link from "next/link";
import { AskUniverseChat } from "@/components/ask-universe-chat";
import { EyeOnEarth } from "@/components/eye-on-earth";
import { MobileMenu } from "@/components/mobile-menu";

export const metadata: Metadata = {
  title: "Eye on Earth",
  description:
    "Watch Earth live in 3D: the ISS position, earthquakes from the last 24 hours, and upcoming launches, with an Ask the Universe chat grounded in live data.",
};

export default function EarthPage() {
  return (
    <main className="earth-page" id="main-content">
      <header className="subject-header">
        <Link href="/" className="brand" aria-label="Orion home">
          <span className="brand-mark" aria-hidden="true">✳</span>
          <span>orion<span className="brand-period">.</span></span>
        </Link>
        <nav aria-label="Breadcrumb">
          <Link href="/">Home</Link>
          <span>/</span>
          <span>Eye on Earth</span>
        </nav>
        <Link href="/subjects/earth" className="header-cta">
          Earth guide <span aria-hidden="true">↗</span>
        </Link>
        <MobileMenu />
      </header>

      <section className="earth-hero">
        <Link href="/" className="back-link">← Back to Orion</Link>
        <p className="eyebrow">LIVE PLANET</p>
        <h1>
          Eye on
          <br />
          <span>Earth.</span>
        </h1>
        <p>
          Spin the planet and watch it breathe: the International Space Station crossing overhead, earthquakes lighting up the crust, and the next launches counting down.
        </p>
        <div className="earth-hero-stats">
          <div><strong>5 s</strong><span>ISS refresh</span></div>
          <div><strong>24 h</strong><span>quake window</span></div>
          <div><strong>8</strong><span>upcoming launches</span></div>
        </div>
      </section>

      <section className="earth-content">
        <div className="earth-content-heading">
          <p className="eyebrow">RIGHT NOW</p>
          <h2>One planet, several live signals.</h2>
          <p>
            Each layer loads independently, so if one public feed fails, the rest of the view keeps working.
          </p>
        </div>
        <EyeOnEarth />
        <AskUniverseChat />
      </section>

      <footer className="site-footer">
        <Link href="/" className="brand">
          <span className="brand-mark" aria-hidden="true">✳</span>
          <span>orion<span className="brand-period">.</span></span>
        </Link>
        <p>A growing atlas of everything we discover.</p>
        <Link href="/solar-system/3d" className="footer-status">ENTER THE 3D SOLAR SYSTEM ↑</Link>
        <span className="footer-copy">© {new Date().getFullYear()} ORION</span>
      </footer>
    </main>
  );
}
