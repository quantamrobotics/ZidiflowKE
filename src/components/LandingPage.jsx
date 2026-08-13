import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  ChevronRight,
  CreditCard,
  LockKeyhole,
  Menu,
  Package,
  ScanLine,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import "./LandingPage.css";
import adminOperatorImage from "../Landing_Page/Admin_Operator-removebg.png";
import heroVideo from "../Landing_Page/HERO.mp4";
import historyImage from "../Landing_Page/History.png";
import inventoryImage from "../Landing_Page/Inventory.png";
import checkoutImage from "../Landing_Page/Ipad_with_keyboard_showing_checkout-removebg.png";
import macbookImage from "../Landing_Page/Macbook Mockup.png";
import registerImage from "../Landing_Page/Register-removebg.png";
import signInImage from "../Landing_Page/SignIn-removebg.png";

const navItems = [
  { label: "Checkout", target: "zf-checkout" },
  { label: "Inventory", target: "zf-inventory" },
  { label: "Access", target: "zf-access" },
];

const operatingPoints = [
  "One admin view for stock, operators, settings, and reporting.",
  "Checkout screens shaped for fast item entry and M-Pesa payment flow.",
  "Readable transaction history for reconciliation and customer follow-up.",
];

const metrics = [
  { value: "KES", label: "local currency and payment context" },
  { value: "3", label: "clear roles: admin, operator, customer payment" },
  { value: "Live", label: "inventory and sales visibility" },
];

const workflow = [
  { title: "Set the business rules", body: "Admins configure products, operator access, and payment settings." },
  { title: "Sell from a focused screen", body: "Operators build carts, confirm totals, and send the payment request." },
  { title: "Review what happened", body: "Managers inspect history, stock movement, and collection trends." },
];

export default function LandingPage({ onEnterApp }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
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
    const onScroll = () => setScrolled(window.scrollY > 20);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const heroSection = document.querySelector(".zf-hero");
    const video = heroSection?.querySelector("video");
    if (!heroSection || !video) return undefined;

    let hasPlayedThisView = false;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;

        if (!entry.isIntersecting) {
          hasPlayedThisView = false;
          video.pause();
          return;
        }

        if (hasPlayedThisView) return;

        hasPlayedThisView = true;
        video.currentTime = 0;
        const playPromise = video.play();
        if (playPromise && typeof playPromise.catch === "function") {
          playPromise.catch(() => {
            hasPlayedThisView = false;
          });
        }
      },
      { threshold: 0.35 },
    );

    observer.observe(heroSection);
    return () => observer.disconnect();
  }, []);

  const jumpTo = (target) => {
    setMenuOpen(false);
    document.getElementById(target)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <main className="zf-landing">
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
          <button className="zf-text-button" type="button" onClick={onEnterApp}>
            Sign in
          </button>
          <button className="zf-button zf-button-primary" type="button" onClick={onEnterApp}>
            Open POS
            <ArrowRight size={17} />
          </button>
          <button
            className="zf-menu-button"
            type="button"
            onClick={() => setMenuOpen((value) => !value)}
            aria-label="Toggle navigation"
            aria-expanded={menuOpen}
          >
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </header>

      {menuOpen && (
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
        <video
          className="zf-hero-media"
          src={heroVideo}
          aria-hidden="true"
          muted
          playsInline
          preload="auto"
        />
        <div className="zf-hero-overlay" aria-hidden="true" />

        <div className="zf-hero-inner">
          <p className="zf-eyebrow" data-zf-reveal>Retail operations, payment flow, and stock control</p>
          <h1 id="zf-hero-title" data-zf-reveal>ZidiFlow POS</h1>
          <p className="zf-hero-copy" data-zf-reveal>
            A point-of-sale workspace for teams that need quick checkout, cleaner inventory control,
            operator accountability, and payment history that is easy to reconcile.
          </p>

          <div className="zf-hero-actions" data-zf-reveal>
            <button className="zf-button zf-button-primary" type="button" onClick={onEnterApp}>
              Enter POS
              <ArrowRight size={18} />
            </button>
            <button className="zf-button zf-button-secondary" type="button" onClick={() => jumpTo("zf-checkout")}>
              See workflow
              <ChevronRight size={18} />
            </button>
          </div>

          <dl className="zf-metric-row" data-zf-reveal>
            {metrics.map((metric) => (
              <div key={metric.label}>
                <dt>{metric.value}</dt>
                <dd>{metric.label}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="zf-intro-band">
        <div className="zf-section-inner zf-intro-grid">
          <div data-zf-reveal>
            <p className="zf-section-label">Product direction</p>
            <h2>Less noise at the counter. More control in the office.</h2>
          </div>
          <div className="zf-intro-copy" data-zf-reveal>
            <p>
              ZidiFlow should feel like operational software, not a decorative demo. The interface puts
              the real POS screens forward and keeps the path from sale to reporting short.
            </p>
            <ul>
              {operatingPoints.map((point) => (
                <li key={point}>
                  <CheckCircle2 size={17} />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="zf-product-section" id="zf-checkout">
        <div className="zf-section-inner zf-product-grid">
          <div className="zf-product-copy" data-zf-reveal>
            <p className="zf-section-label">Checkout</p>
            <h2>Built around the moment money changes hands.</h2>
            <p>
              Product selection, cart review, totals, and payment status stay visible on one working
              surface. That keeps the cashier focused and reduces small checkout mistakes.
            </p>
            <div className="zf-inline-points">
              <span><ScanLine size={17} /> Fast cart entry</span>
              <span><CreditCard size={17} /> Payment-ready flow</span>
            </div>
          </div>
          <div className="zf-device-frame" data-zf-reveal>
            <img src={checkoutImage} alt="ZidiFlow checkout on iPad with keyboard" />
          </div>
        </div>
      </section>

      <section className="zf-inventory-section" id="zf-inventory">
        <div className="zf-section-inner">
          <div className="zf-section-heading" data-zf-reveal>
            <p className="zf-section-label">Inventory and reporting</p>
            <h2>Use the actual product screens as the selling point.</h2>
            <p>
              The landing page now treats ZidiFlow as a serious retail tool: concrete screens,
              specific workflows, and restrained motion that supports the product.
            </p>
          </div>

          <div className="zf-screen-grid">
            <article className="zf-screen-card zf-screen-card-large" data-zf-reveal>
              <img src={macbookImage} alt="ZidiFlow dashboard overview on a laptop" />
              <div>
                <BarChart3 size={18} />
                <h3>Dashboard overview</h3>
                <p>Revenue trends and business performance stay easy to read.</p>
              </div>
            </article>

            <article className="zf-screen-card" data-zf-reveal>
              <img src={inventoryImage} alt="ZidiFlow inventory management screen" />
              <div>
                <Package size={18} />
                <h3>Inventory</h3>
                <p>Stock status, products, and availability without hunting through menus.</p>
              </div>
            </article>

            <article className="zf-screen-card" data-zf-reveal>
              <img src={historyImage} alt="ZidiFlow transaction history screen" />
              <div>
                <ShieldCheck size={18} />
                <h3>History</h3>
                <p>Payment records and status trails for daily reconciliation.</p>
              </div>
            </article>
          </div>
        </div>
      </section>

      <section className="zf-access-section" id="zf-access">
        <div className="zf-section-inner zf-access-grid">
          <div className="zf-auth-art" data-zf-reveal>
            <img className="zf-auth-primary" src={signInImage} alt="ZidiFlow sign in screen" />
            <img className="zf-auth-secondary" src={registerImage} alt="ZidiFlow register screen" />
            <img className="zf-auth-tertiary" src={adminOperatorImage} alt="ZidiFlow admin and operator selection screen" />
          </div>

          <div className="zf-access-copy" data-zf-reveal>
            <p className="zf-section-label">Access</p>
            <h2>Different roles should not share the same doorway.</h2>
            <p>
              Admin and operator entry points stay separate, which makes the first product decision
              clear before anyone reaches the POS.
            </p>
            <div className="zf-access-list">
              <span><Users size={17} /> Admin and operator paths</span>
              <span><LockKeyhole size={17} /> Protected account access</span>
              <span><ShieldCheck size={17} /> Cleaner permissions story</span>
            </div>
          </div>
        </div>
      </section>

      <section className="zf-workflow-section">
        <div className="zf-section-inner">
          <div className="zf-section-heading" data-zf-reveal>
            <p className="zf-section-label">Operating model</p>
            <h2>A short path from setup to sale.</h2>
          </div>
          <div className="zf-workflow-grid">
            {workflow.map((item, index) => (
              <article className="zf-workflow-item" key={item.title} data-zf-reveal>
                <span>{String(index + 1).padStart(2, "0")}</span>
                <h3>{item.title}</h3>
                <p>{item.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="zf-final-section">
        <div className="zf-section-inner zf-final-grid" data-zf-reveal>
          <div>
            <p className="zf-section-label">ZidiFlow POS</p>
            <h2>Open the product experience.</h2>
          </div>
          <button className="zf-button zf-button-primary" type="button" onClick={onEnterApp}>
            Continue to POS
            <ArrowRight size={18} />
          </button>
        </div>
      </section>

      <footer className="zf-footer">
        <span>ZidiFlow POS</span>
        <span>Retail operations software</span>
        <span>{year}</span>
      </footer>
    </main>
  );
}
