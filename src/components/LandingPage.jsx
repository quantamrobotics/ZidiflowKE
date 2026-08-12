import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  ChevronRight,
  CircleDollarSign,
  Clock3,
  CreditCard,
  LayoutDashboard,
  LockKeyhole,
  Menu,
  Package,
  ScanLine,
  ShieldCheck,
  Sparkles,
  Users,
  X,
  Zap,
} from "lucide-react";
import "./LandingPage.css";
import adminOperatorImage from "../Landing_Page/Admin_Operator-removebg.png";
import devicesImage from "../Landing_Page/Devices.png";
import historyImage from "../Landing_Page/History.png";
import inventoryImage from "../Landing_Page/Inventory.png";
import checkoutImage from "../Landing_Page/Ipad_with_keyboard_showing_checkout-removebg.png";
import macbookImage from "../Landing_Page/Macbook Mockup.png";
import registerImage from "../Landing_Page/Register-removebg.png";
import signInImage from "../Landing_Page/SignIn-removebg.png";

const navItems = [
  { label: "Platform", target: "zf-platform" },
  { label: "Operations", target: "zf-operations" },
  { label: "Security", target: "zf-security" },
];

const highlights = [
  { label: "Checkout speed", value: "3x", icon: ScanLine },
  { label: "Live oversight", value: "24/7", icon: BarChart3 },
  { label: "Operator control", value: "100%", icon: Users },
];

const featureCards = [
  {
    title: "Inventory that stays current",
    body: "Track stock, spot low items early, and keep the team selling from one clean command center.",
    image: inventoryImage,
    icon: Package,
  },
  {
    title: "Every payment accounted for",
    body: "Review successful, pending, and failed transactions with the context your finance team needs.",
    image: historyImage,
    icon: Clock3,
  },
  {
    title: "Made for the devices you run",
    body: "Desktop, tablet, and mobile views are shaped for cashiers, admins, and fast-moving shops.",
    image: devicesImage,
    icon: LayoutDashboard,
  },
];

const workflow = [
  "Admin sets up operators, inventory, and business payment details.",
  "Cashier scans, adds items, and sends a checkout request in seconds.",
  "ZidiFlow records the sale, updates stock, and keeps reports ready.",
];

export default function LandingPage({ onEnterApp }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [progress, setProgress] = useState(0);
  const [pointer, setPointer] = useState({ x: 0, y: 0 });

  const year = useMemo(() => new Date().getFullYear(), []);

  useEffect(() => {
    const revealItems = Array.from(document.querySelectorAll("[data-zf-reveal]"));
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("zf-reveal-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.18 },
    );

    revealItems.forEach((item) => observer.observe(item));
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const handleScroll = () => {
      const scrollTop = window.scrollY || document.documentElement.scrollTop;
      const pageHeight =
        document.documentElement.scrollHeight - document.documentElement.clientHeight;
      setScrolled(scrollTop > 18);
      setProgress(pageHeight > 0 ? Math.min(scrollTop / pageHeight, 1) : 0);
    };

    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    const handlePointerMove = (event) => {
      const x = (event.clientX / window.innerWidth - 0.5) * 22;
      const y = (event.clientY / window.innerHeight - 0.5) * 18;
      setPointer({ x, y });
    };

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    return () => window.removeEventListener("pointermove", handlePointerMove);
  }, []);

  const jumpTo = (target) => {
    setMobileOpen(false);
    document.getElementById(target)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <main
      className="zf-landing"
      style={{
        "--zf-scroll": progress,
        "--zf-pointer-x": pointer.x + "px",
        "--zf-pointer-y": pointer.y + "px",
      }}
    >
      <div className="zf-scrollbar" aria-hidden="true" />

      <header className={scrolled ? "zf-nav zf-nav-scrolled" : "zf-nav"}>
        <button className="zf-brand" type="button" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}>
          <span className="zf-brand-mark" aria-hidden="true">
            <span />
            <span />
            <span />
            <span />
          </span>
          <span>
            <strong>ZidiFlow</strong>
            <small>POS</small>
          </span>
        </button>

        <nav className="zf-nav-links" aria-label="Landing page sections">
          {navItems.map((item) => (
            <button key={item.target} type="button" onClick={() => jumpTo(item.target)}>
              {item.label}
            </button>
          ))}
        </nav>

        <div className="zf-nav-actions">
          <button className="zf-nav-ghost" type="button" onClick={onEnterApp}>
            Sign in
          </button>
          <button className="zf-nav-cta" type="button" onClick={onEnterApp}>
            Open POS
            <ArrowRight size={17} />
          </button>
          <button
            className="zf-menu-button"
            type="button"
            onClick={() => setMobileOpen((value) => !value)}
            aria-label="Toggle menu"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </header>

      {mobileOpen && (
        <div className="zf-mobile-menu">
          {navItems.map((item) => (
            <button key={item.target} type="button" onClick={() => jumpTo(item.target)}>
              {item.label}
              <ChevronRight size={16} />
            </button>
          ))}
          <button type="button" onClick={onEnterApp}>
            Open POS
            <ArrowRight size={16} />
          </button>
        </div>
      )}

      <section className="zf-hero" aria-labelledby="zf-hero-title">
        <img className="zf-hero-backdrop" src={devicesImage} alt="" aria-hidden="true" />
        <div className="zf-hero-shade" aria-hidden="true" />
        <div className="zf-grid-sheen" aria-hidden="true" />

        <div className="zf-hero-content">
          <p className="zf-kicker" data-zf-reveal>
            <Sparkles size={16} />
            Premium POS for modern retail teams
          </p>
          <h1 id="zf-hero-title" data-zf-reveal>
            ZidiFlow POS
          </h1>
          <p className="zf-hero-copy" data-zf-reveal>
            A fast, elegant point-of-sale system for inventory, operators, M-Pesa checkout,
            transaction history, and real-time business control.
          </p>
          <div className="zf-hero-actions" data-zf-reveal>
            <button className="zf-primary-button" type="button" onClick={onEnterApp}>
              Launch experience
              <ArrowRight size={18} />
            </button>
            <button className="zf-secondary-button" type="button" onClick={() => jumpTo("zf-platform")}>
              Explore platform
              <ChevronRight size={18} />
            </button>
          </div>

          <div className="zf-highlight-strip" data-zf-reveal>
            {highlights.map((item) => {
              const Icon = item.icon;
              return (
                <div className="zf-highlight" key={item.label}>
                  <Icon size={18} />
                  <strong>{item.value}</strong>
                  <span>{item.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="zf-hero-stage" aria-hidden="true">
          <img className="zf-hero-macbook" src={macbookImage} alt="" />
          <div className="zf-float-panel zf-panel-one">
            <CreditCard size={18} />
            <span>STK push ready</span>
          </div>
          <div className="zf-float-panel zf-panel-two">
            <Zap size={18} />
            <span>Stock updated</span>
          </div>
        </div>
      </section>

      <section className="zf-proof-band" id="zf-platform">
        <div className="zf-section-inner">
          <div className="zf-proof-copy" data-zf-reveal>
            <p className="zf-section-eyebrow">Built for speed</p>
            <h2>Checkout, inventory, and reporting in one working rhythm.</h2>
          </div>
          <div className="zf-proof-metrics" data-zf-reveal>
            <div>
              <strong>1,740.6</strong>
              <span>sample basket total</span>
            </div>
            <div>
              <strong>KES</strong>
              <span>local commerce ready</span>
            </div>
            <div>
              <strong>Live</strong>
              <span>admin oversight</span>
            </div>
          </div>
        </div>
      </section>

      <section className="zf-device-section">
        <div className="zf-section-inner zf-device-layout">
          <div className="zf-device-copy" data-zf-reveal>
            <p className="zf-section-eyebrow">Operator first</p>
            <h2>Give cashiers a checkout surface that feels calm under pressure.</h2>
            <p>
              The POS flow keeps products, quantities, totals, and payment status visible, so
              the team can move quickly without losing accuracy.
            </p>
            <div className="zf-check-list">
              <span><CheckCircle2 size={18} /> Fast order building</span>
              <span><CheckCircle2 size={18} /> Clear payment status</span>
              <span><CheckCircle2 size={18} /> Clean receipt trail</span>
            </div>
          </div>
          <div className="zf-device-art" data-zf-reveal>
            <img src={checkoutImage} alt="ZidiFlow checkout screen on an iPad with keyboard" />
          </div>
        </div>
      </section>

      <section className="zf-feature-band" id="zf-operations">
        <div className="zf-section-inner">
          <div className="zf-section-heading" data-zf-reveal>
            <p className="zf-section-eyebrow">Business command center</p>
            <h2>Everything important stays visible.</h2>
            <p>
              A premium POS should feel powerful without becoming noisy. These views keep the
              busiest retail workflows easy to scan.
            </p>
          </div>

          <div className="zf-feature-grid">
            {featureCards.map((feature, index) => {
              const Icon = feature.icon;
              return (
                <article className="zf-feature-card" key={feature.title} data-zf-reveal style={{ "--zf-delay": index }}>
                  <div className="zf-feature-media">
                    <img src={feature.image} alt={feature.title} />
                  </div>
                  <div className="zf-feature-body">
                    <span className="zf-icon-pill"><Icon size={18} /></span>
                    <h3>{feature.title}</h3>
                    <p>{feature.body}</p>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <section className="zf-security-band" id="zf-security">
        <div className="zf-section-inner zf-security-layout">
          <div className="zf-auth-stack" data-zf-reveal>
            <img className="zf-auth-signin" src={signInImage} alt="ZidiFlow sign in screen" />
            <img className="zf-auth-register" src={registerImage} alt="ZidiFlow registration screen" />
            <img className="zf-auth-operator" src={adminOperatorImage} alt="ZidiFlow admin and operator access screen" />
          </div>

          <div className="zf-security-copy" data-zf-reveal>
            <p className="zf-section-eyebrow">Access control</p>
            <h2>Admin power, operator focus, and a cleaner way into the system.</h2>
            <p>
              Separate entry paths make it natural for admins and operators to do their work
              without exposing more than each role needs.
            </p>
            <div className="zf-security-points">
              <span><ShieldCheck size={18} /> Role-aware access</span>
              <span><LockKeyhole size={18} /> Protected business settings</span>
              <span><CircleDollarSign size={18} /> Payment configuration control</span>
            </div>
          </div>
        </div>
      </section>

      <section className="zf-workflow-band">
        <div className="zf-section-inner">
          <div className="zf-section-heading" data-zf-reveal>
            <p className="zf-section-eyebrow">The flow</p>
            <h2>From setup to sale, the path stays short.</h2>
          </div>
          <div className="zf-workflow">
            {workflow.map((step, index) => (
              <div className="zf-workflow-step" key={step} data-zf-reveal style={{ "--zf-delay": index }}>
                <span>{String(index + 1).padStart(2, "0")}</span>
                <p>{step}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="zf-final-cta">
        <div className="zf-section-inner zf-final-layout" data-zf-reveal>
          <div>
            <p className="zf-section-eyebrow">Ready when the doors open</p>
            <h2>Bring the premium ZidiFlow experience into the POS.</h2>
          </div>
          <button className="zf-primary-button" type="button" onClick={onEnterApp}>
            Enter ZidiFlow POS
            <ArrowRight size={18} />
          </button>
        </div>
      </section>

      <footer className="zf-footer">
        <span>ZidiFlow POS</span>
        <span>Designed for modern retail operations</span>
        <span>{year}</span>
      </footer>
    </main>
  );
}
