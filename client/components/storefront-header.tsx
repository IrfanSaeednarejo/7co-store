"use client";

import Link from "next/link";
import { AppearanceControl } from "./appearance";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useCart } from "./cart/cart-context";
import { useNavbarData } from "./navbar-data";
import styles from "./storefront-navbar.module.css";
import footerStyles from "./storefront-footer.module.css";

// Lucide/Feather paths; licenses retained in public/icons/navbar/LICENSE.txt.
function Icon({ name }: { name: "search" | "cart" | "menu" | "close" | "chevron" | "arrow" }) {
  const paths = {
    search: (
      <>
        <circle cx="11" cy="11" r="8" />
        <path d="m21 21-4.3-4.3" />
      </>
    ),
    cart: (
      <>
        <path d="m3 3 2 2h2l3 12h9l3-10H7" />
        <circle cx="11" cy="21" r="1" />
        <circle cx="19" cy="21" r="1" />
      </>
    ),
    menu: <path d="M4 6h16M4 12h16M4 18h16" />,
    close: <path d="m6 6 12 12M6 18 18 6" />,
    chevron: <path d="m6 9 6 6 6-6" />,
    arrow: <path d="M4 12h16m-6-6 6 6-6 6" />,
  };
  return (
    <svg
      className={styles.icon}
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[name]}
    </svg>
  );
}

export function StorefrontHeader() {
  const pathname = usePathname();
  if (pathname === "/admin" || pathname.startsWith("/admin/")) return null;
  return <Navbar key={pathname} pathname={pathname} />;
}

function Navbar({ pathname }: { pathname: string }) {
  const [panel, setPanel] = useState<"browse" | "search" | null>(null);
  const [draft, setDraft] = useState("");
  const header = useRef<HTMLElement>(null);
  const browseButton = useRef<HTMLButtonElement>(null);
  const searchButton = useRef<HTMLButtonElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const status = useRef<HTMLParagraphElement>(null);
  const browseDialog = useRef<HTMLDialogElement>(null);
  const data = useNavbarData();
  const { lines, openDrawer } = useCart();
  const count = lines.reduce((total, line) => total + BigInt(line.quantity), BigInt(0));
  const subscribe = useCallback((notify: () => void) => {
    const media = window.matchMedia("(min-width: 50rem)");
    const change = () => {
      const active = document.activeElement;
      const fromSearch = active instanceof HTMLElement && active.closest("#store-search");
      const restore =
        active instanceof HTMLElement &&
        (active.closest("[data-nav-panel]") ||
          active === browseButton.current ||
          active.closest("[data-desktop-links]"));
      setPanel(null);
      notify();
      if (restore)
        requestAnimationFrame(() => (fromSearch ? searchButton : browseButton).current?.focus());
    };
    media.addEventListener("change", change);
    return () => media.removeEventListener("change", change);
  }, []);
  useSyncExternalStore(
    subscribe,
    () => window.matchMedia("(min-width: 50rem)").matches,
    () => false,
  );
  const search = useSyncExternalStore(
    useCallback((notify: () => void) => {
      window.addEventListener("popstate", notify);
      return () => window.removeEventListener("popstate", notify);
    }, []),
    () => window.location.search,
    () => "",
  );
  const selected = new URLSearchParams(search);

  useEffect(() => {
    const element = header.current;
    if (!element) return;
    const resize = new ResizeObserver(() =>
      element.style.setProperty("--navbar-height", `${element.getBoundingClientRect().height}px`),
    );
    resize.observe(element);
    const outside = (event: PointerEvent) => {
      if (!element.contains(event.target as Node)) setPanel(null);
    };
    const history = () => {
      setPanel(null);
      setDraft("");
    };
    document.addEventListener("pointerdown", outside);
    window.addEventListener("popstate", history);
    return () => {
      resize.disconnect();
      document.removeEventListener("pointerdown", outside);
      window.removeEventListener("popstate", history);
    };
  }, []);
  useEffect(() => {
    if (panel === "search") searchInput.current?.focus();
    if (panel !== "browse") return;
    const dialog = browseDialog.current;
    if (!dialog) return;
    const previousOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    dialog.showModal();
    return () => {
      document.documentElement.style.overflow = previousOverflow;
      if (dialog.open) dialog.close();
    };
  }, [panel]);

  function close(restore = true) {
    if (panel === "browse" && browseDialog.current?.open) browseDialog.current.close();
    if (restore) (panel === "search" ? searchButton : browseButton).current?.focus();
    setPanel(null);
  }
  const hasErrors = data.failed.length > 0 || data.entries.some((entry) => entry.state === "error");
  const hasMore = data.entries.some((entry) => entry.state === "unchecked");
  const hasLinks = data.entries.some((entry) => entry.state === "ready");
  async function loadFromButton(button: HTMLButtonElement, retry: boolean) {
    const wasFocused = document.activeElement === button;
    await data.load(retry);
    requestAnimationFrame(() => {
      if (wasFocused && !button.isConnected && document.activeElement === document.body)
        status.current?.focus();
    });
  }
  const utilityLinks = (
    <>
      <Link
        href="/track-order"
        className={styles.control}
        aria-current={pathname === "/track-order" ? "page" : undefined}
        onClick={() => close(false)}
      >
        Track order
      </Link>
    </>
  );
  const browse = (
    <div>
      <button
        ref={browseButton}
        type="button"
        className={styles.control}
        aria-label={panel === "browse" ? "Close menu" : "Open menu"}
        aria-expanded={panel === "browse"}
        aria-controls="store-browse"
        onClick={() => {
          setPanel(panel === "browse" ? null : "browse");
          if (!data.started) void data.load();
        }}
      >
        <Icon name="menu" />
      </button>
      {panel === "browse" && (
        <dialog
          ref={browseDialog}
          id="store-browse"
          data-nav-panel
          className={styles.browseDialog}
          aria-label="Browse watches"
          onCancel={(event) => { event.preventDefault(); close(); }}
          onKeyDown={(event) => {
            if (event.key !== "Tab") return;
            const controls = Array.from(event.currentTarget.querySelectorAll<HTMLElement>(
              'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), [tabindex]:not([tabindex="-1"])'
            )).filter((element) => element.getClientRects().length > 0);
            const first = controls[0];
            const last = controls[controls.length - 1];
            if (!first || !last) return;
            if (event.shiftKey && document.activeElement === first) {
              event.preventDefault();
              last.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
              event.preventDefault();
              first.focus();
            }
          }}
        >
          <nav aria-label="Browse watches" className={styles.panelInner}>
            <div className={styles.panelTop}>
              <span className={styles.drawerWordmark}>Sevenco Store</span>
              <button
                type="button"
                className={styles.control}
                aria-label="Close browsing"
                onClick={() => close()}
              >
                <Icon name="close" />
              </button>
            </div>
            <Link href="/catalog" className={styles.all} onClick={() => close(false)}>
              All watches <Icon name="arrow" />
            </Link>
            <div className={styles.groups}>
              {(["categories", "brands"] as const).map((kind) => {
                const entries = data.entries.filter(
                  (entry) => entry.kind === kind && entry.state === "ready",
                );
                const pending =
                  (data.busy && data.entries.length === 0) ||
                  data.entries.some((entry) => entry.kind === kind && entry.state === "unchecked");
                return entries.length > 0 || pending ? (
                  <section key={kind} className={styles.group} aria-labelledby={`nav-${kind}`}>
                    <h2 id={`nav-${kind}`}>{kind === "categories" ? "Categories" : "Brands"}</h2>
                    {entries.length === 0 && pending && (
                      <div aria-hidden="true" className={styles.placeholder}>
                        <span />
                        <span />
                      </div>
                    )}
                    <ul className={styles.list}>
                      {entries.map((entry) => (
                        <li key={entry.slug}>
                          <Link
                            href={`/catalog?${kind === "categories" ? "category" : "brand"}=${encodeURIComponent(entry.slug)}`}
                            aria-current={
                              pathname === "/catalog" &&
                              selected.get(kind === "categories" ? "category" : "brand") ===
                                entry.slug
                                ? "page"
                                : undefined
                            }
                            onClick={() => close(false)}
                          >
                            {entry.name}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </section>
                ) : null;
              })}
            </div>
            <p
              ref={status}
              tabIndex={-1}
              role="status"
              className={`${styles.status} ${hasErrors ? styles.error : ""}`}
            >
              {data.busy
                ? "Loading browsing links…"
                : hasErrors
                  ? hasLinks
                    ? "Some browsing links couldn't load."
                    : "Browsing links couldn't load."
                  : hasMore
                    ? "More browsing links are available."
                    : !hasLinks
                      ? "No collections to browse yet."
                      : "Browsing links loaded."}
            </p>
            <div className={styles.actions}>
              {hasErrors && (
                <button
                  className={`${styles.control} ${styles.outline}`}
                  aria-disabled={data.busy}
                  onClick={(event) => {
                    if (!data.busy) void loadFromButton(event.currentTarget, true);
                  }}
                >
                  Retry
                </button>
              )}
              {hasMore && (
                <button
                  className={`${styles.control} ${styles.outline}`}
                  aria-disabled={data.busy}
                  onClick={(event) => {
                    if (!data.busy) void loadFromButton(event.currentTarget, false);
                  }}
                >
                  Load more
                </button>
              )}
            </div>
            <div className={styles.mobileLinks}>{utilityLinks}</div>
            <AppearanceControl id="nav-appearance" />
          </nav>
        </dialog>
      )}
    </div>
  );
  return (
    <header
      ref={header}
      className={styles.header}
      onKeyDown={(event) => {
        if (event.key === "Escape" && panel) {
          event.preventDefault();
          close();
        }
      }}
      onBlur={(event) => {
        if (panel !== "browse" && event.relatedTarget && !event.currentTarget.contains(event.relatedTarget as Node))
          setPanel(null);
      }}
    >
      <a
        className={styles.skip}
        href="#main-content"
        onClick={(event) => {
          const main = document.querySelector("main");
          if (main) {
            event.preventDefault();
            close(false);
            main.tabIndex = -1;
            main.focus({ preventScroll: true });
            main.scrollIntoView();
            window.scrollBy(0, -(header.current?.offsetHeight ?? 0));
          }
        }}
      >
        Skip to content
      </a>
      <div className={styles.row}>
        {browse}
        <Link
          href="/"
          aria-label="Sevenco Store home"
          className={styles.wordmark}
          onClick={() => close(false)}
        >
          Sevenco Store
        </Link>
        <div className={styles.utilities}>
          <div>
            <button
              type="button"
              ref={searchButton}
              aria-label="Search watches"
              aria-expanded={panel === "search"}
              aria-controls="store-search"
              className={styles.control}
              onClick={() => setPanel(panel === "search" ? null : "search")}
            >
              <Icon name="search" />
            </button>
            {panel === "search" && (
              <div id="store-search" data-nav-panel className={styles.panel}>
                <div className={styles.panelInner}>
                  <form
                    role="search"
                    action="/catalog"
                    method="get"
                    className={styles.searchForm}
                    onSubmit={(event) => {
                      event.preventDefault();
                      const query = draft.trim();
                      window.location.assign(
                        query ? `/catalog?q=${encodeURIComponent(query)}` : "/catalog",
                      );
                    }}
                  >
                    <label className={styles.searchLabel} htmlFor="navbar-search">
                      Search watches
                    </label>
                    <div className={styles.searchRow}>
                      <input
                        ref={searchInput}
                        id="navbar-search"
                        className={styles.searchInput}
                        type="search"
                        name="q"
                        value={draft}
                        onChange={(event) => setDraft(event.target.value)}
                        maxLength={100}
                        autoComplete="off"
                        placeholder="Search by name or reference"
                      />
                      <button type="submit" className={`${styles.control} ${styles.submit}`}>
                        Go
                      </button>
                    </div>
                    <div className={styles.searchClose}>
                      <button
                        type="button"
                        className={styles.control}
                        aria-label="Close search"
                        onClick={() => close()}
                      >
                        <Icon name="close" />
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}
          </div>
          <button
            type="button"
            className={`${styles.control} ${styles.cart}`}
            aria-label={count > BigInt(0) ? `Open cart, ${count} items` : "Open cart"}
            aria-haspopup="dialog"
            onClick={(event) => {
              close(false);
              openDrawer(event.currentTarget);
            }}
          >
            <Icon name="cart" />
            {count > BigInt(0) && (
              <span className={styles.count} aria-hidden="true">
                {count > BigInt(99) ? "99+" : count.toString()}
              </span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}

export function StorefrontFooter() {
  const pathname = usePathname();
  if (pathname === "/admin" || pathname.startsWith("/admin/")) return null;
  return (
    <footer
      className={footerStyles.footer}
      onPointerMove={(event) => {
        if (event.pointerType === "touch") return;
        const bounds = event.currentTarget.getBoundingClientRect();
        event.currentTarget.style.setProperty("--spotlight-x", `${event.clientX - bounds.left}px`);
        event.currentTarget.style.setProperty("--spotlight-y", `${event.clientY - bounds.top}px`);
      }}
    >
      <div className={footerStyles.inner}>
        <section className={footerStyles.intro} aria-labelledby="footer-newsletter-heading">
          <div className={footerStyles.introCopy}>
            <h2 id="footer-newsletter-heading">Stay in the loop</h2>
            <p>For the moments that matter. Discover new watches, fresh arrivals, and stories from Sevenco Store.</p>
          </div>
          <div className={footerStyles.newsletter}>
            <fieldset disabled aria-describedby="newsletter-unavailable">
              <label htmlFor="footer-email">Your email <span aria-hidden="true">*</span></label>
              <input id="footer-email" type="email" name="email" autoComplete="email" required />
              <label className={footerStyles.consent}>
                <input type="checkbox" name="consent" required />
                <span>I agree to receive updates and accept the privacy policy.</span>
              </label>
              <button type="button">Register</button>
            </fieldset>
            <p id="newsletter-unavailable" className={footerStyles.notice}>Newsletter registration is coming soon.</p>
          </div>
        </section>
        <section className={footerStyles.information} aria-label="Store information">
          <div className={footerStyles.group}>
            <Link href="/" className={footerStyles.brand}>Sevenco Store</Link>
            <p className={footerStyles.placeholder}>Example address</p>
            <address>Sevenco Store<br />123 Watch Street<br />Lahore, Pakistan</address>
          </div>
          <div className={footerStyles.group}>
            <h2>Email</h2>
            <p className={footerStyles.placeholder}>Example details</p>
            <p>Monday &ndash; Friday<br />9:00 am &ndash; 6:00 pm</p>
            <p>Support and questions<br /><span className={footerStyles.exampleEmail}>hello@example.com</span></p>
          </div>
          <div className={footerStyles.group}>
            <h2>Phone</h2>
            <p className={footerStyles.placeholder}>Example details</p>
            <p>Monday &ndash; Friday<br />9:00 am &ndash; 6:00 pm</p>
            <p>Customer support<br />+92 000 000 0000</p>
          </div>
          <div className={footerStyles.group}>
            <h2>Follow us</h2>
            <p>Instagram<br />YouTube<br />Facebook</p>
            <p className={footerStyles.notice}>Social links coming soon.</p>
          </div>
        </section>
        <div className={footerStyles.bottom}>
          <div className={footerStyles.legal}>
            <p>Copyright &copy; {new Date().getFullYear()} Sevenco Store. All rights reserved.</p>
            <p>Privacy Policy &nbsp;&middot;&nbsp; Terms &nbsp;&middot;&nbsp; Returns and Warranty &nbsp;&middot;&nbsp; Legal Notice <span className={footerStyles.notice}>(coming soon)</span></p>
          </div>
          <div className={footerStyles.utilities}>
            <nav aria-label="Footer navigation" className={footerStyles.navigation}>
              <Link href="/catalog">Watches</Link>
              <Link href="/cart">Cart</Link>
              <Link href="/track-order">Track order</Link>
            </nav>
            <AppearanceControl id="store-appearance" />
          </div>
        </div>
      </div>
    </footer>
  );
}
