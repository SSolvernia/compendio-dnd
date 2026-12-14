"use client";

// Site header: brand, the compendium tools and the account menu. From `md` up the
// tools sit inline; on phones they move into a hamburger panel together with the
// account entries. Tools marked `private` only show up for a signed-in account
// (the page itself still checks the session on the server).
//
// No useEffect: a menu stores the pathname it was opened on, so navigating closes
// it by derivation, and Escape / outside taps close it from event handlers. Both
// menus stay mounted and `data-open` drives their CSS transitions (globals.css),
// so they animate on the way out as well as in.

import { useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAccount } from "@/lib/auth/hooks";
import { signOut } from "@/lib/auth/account-store";

const TOOLS = [
  { href: "/grimorio", label: "Grimorio", hint: "Biblioteca de conjuros", icon: "book" },
  { href: "/clases", label: "Clases", hint: "Guías de cada clase", icon: "shield" },
  { href: "/personaje", label: "Ficha", hint: "Crea y edita tu personaje", icon: "scroll" },
  { href: "/combate", label: "Combate", hint: "Qué puedes hacer en tu turno", icon: "swords", private: true },
];

const ACCOUNT_PATHS = ["/cuenta", "/admin", "/entrar", "/registro"];

const isActive = (pathname, href) => pathname === href || pathname.startsWith(`${href}/`);

const ICONS = {
  book: (
    <>
      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
      <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
    </>
  ),
  shield: <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />,
  scroll: (
    <>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <path d="M14 2v6h6M8 13h8M8 17h5" />
    </>
  ),
  swords: (
    <>
      <path d="M14.5 17.5 3 6V3h3l11.5 11.5M13 19l6-6M16 16l4 4M19 21l2-2" />
      <path d="M14.5 6.5 18 3h3v3l-3.5 3.5M5 14l4 4M7 17l-3 3M3 19l2 2" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c0-4 3.6-7 8-7s8 3 8 7" />
    </>
  ),
  gear: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
    </>
  ),
  logout: <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />,
  login: <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3" />,
  chevron: <path d="m6 9 6 6 6-6" />,
};

function Icon({ name, className = "h-4 w-4" }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {ICONS[name]}
    </svg>
  );
}

function Avatar({ user, className = "h-8 w-8 text-sm" }) {
  const initial = (user?.displayUsername || "?").slice(0, 1).toUpperCase();
  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center rounded-full border border-gold/50 bg-gradient-to-b from-gold/25 to-gold/5 font-display font-semibold text-gold-soft ${className}`}
    >
      {initial}
    </span>
  );
}

export default function SiteNav() {
  const pathname = usePathname() || "/";
  const router = useRouter();
  const account = useAccount();
  const authed = account.status === "authed";
  const user = account.user;

  // { kind: "mobile" | "account", at: pathname } — open only on the page it was opened on.
  const [menu, setMenu] = useState(null);
  const openKind = menu && menu.at === pathname ? menu.kind : null;
  const mobileToggle = useRef(null);
  const accountToggle = useRef(null);

  const toggle = (kind) => setMenu(openKind === kind ? null : { kind, at: pathname });
  const close = () => setMenu(null);

  const onKeyDown = (e) => {
    if (e.key !== "Escape" || !openKind) return;
    (openKind === "mobile" ? mobileToggle : accountToggle).current?.focus();
    close();
  };

  const [signingOut, setSigningOut] = useState(false);
  const onSignOut = async () => {
    setSigningOut(true);
    await signOut();
    setSigningOut(false);
    close();
    router.replace("/");
    router.refresh();
  };

  const tools = TOOLS.filter((t) => !t.private || authed);
  const accountActive = ACCOUNT_PATHS.some((p) => isActive(pathname, p));

  return (
    <>
      {/* Outside taps close a menu. Outside the header: its backdrop-filter would
          otherwise turn it into the containing block of these fixed layers. */}
      <div
        aria-hidden="true"
        onClick={close}
        data-open={openKind === "mobile" ? "" : undefined}
        className="scrim fixed inset-0 z-[35] bg-black/60 md:hidden print:hidden"
      />
      {openKind === "account" ? (
        <div aria-hidden="true" onClick={close} className="fixed inset-0 z-[35] print:hidden" />
      ) : null}

      <header
        onKeyDown={onKeyDown}
        className="sticky top-0 z-40 border-b border-line/80 bg-ink/85 backdrop-blur-md print:hidden"
      >
        <nav
          aria-label="Principal"
          className="mx-auto flex h-[var(--nav-h)] max-w-6xl items-center gap-2 px-3 sm:px-6"
        >
          <Link href="/" className="group flex min-w-0 items-center gap-2 rounded-lg py-1 pr-2" onClick={close}>
            <span className="shrink-0 text-lg text-gold transition group-hover:rotate-12">✦</span>
            <span className="truncate font-display text-base font-semibold tracking-wide text-parch sm:text-lg">
              Compendio
              <span className="ml-1.5 text-xs font-normal text-parch-dim md:hidden lg:inline">D&amp;D 2024</span>
            </span>
          </Link>

          {/* Desktop: inline tools */}
          <ul className="ml-4 hidden items-center gap-0.5 md:flex lg:ml-8">
            {tools.map((t) => {
              const active = isActive(pathname, t.href);
              return (
                <li key={t.href}>
                  <Link
                    href={t.href}
                    aria-current={active ? "page" : undefined}
                    className={`relative flex items-center gap-2 rounded-lg px-3 py-2 font-display text-sm tracking-wide transition ${
                      active ? "text-gold-soft" : "text-parch-dim hover:bg-panel hover:text-parch"
                    }`}
                  >
                    <Icon name={t.icon} className={`hidden h-4 w-4 lg:block ${active ? "text-gold" : "text-gold-dim"}`} />
                    {t.label}
                    {active ? (
                      <span className="absolute inset-x-3 -bottom-[0.6rem] h-0.5 rounded-full bg-gold" />
                    ) : null}
                  </Link>
                </li>
              );
            })}
          </ul>

          <div className="ml-auto flex items-center gap-1.5">
            {/* Desktop: account menu */}
            <div className="relative hidden md:block">
              {account.status === "loading" ? (
                <span className="block h-9 w-24" aria-hidden="true" />
              ) : authed ? (
                <>
                  <button
                    ref={accountToggle}
                    type="button"
                    onClick={() => toggle("account")}
                    aria-expanded={openKind === "account"}
                    aria-controls="menu-cuenta"
                    aria-haspopup="true"
                    title={user.displayUsername}
                    className={`flex h-9 items-center gap-2 rounded-full border py-0.5 pr-2.5 pl-0.5 text-sm transition ${
                      accountActive || openKind === "account"
                        ? "border-gold/50 bg-gold/10 text-gold-soft"
                        : "border-line text-parch-dim hover:border-gold/40 hover:text-parch"
                    }`}
                  >
                    <Avatar user={user} />
                    <span className="hidden max-w-32 truncate lg:inline">{user.displayUsername}</span>
                    <Icon
                      name="chevron"
                      className={`h-3.5 w-3.5 transition ${openKind === "account" ? "rotate-180" : ""}`}
                    />
                  </button>
                  <div
                    id="menu-cuenta"
                    data-open={openKind === "account" ? "" : undefined}
                    inert={openKind !== "account"}
                    className="menu-pop absolute top-full right-0 mt-2 w-60 overflow-hidden rounded-xl border border-line bg-panel shadow-2xl shadow-black/60"
                  >
                    <AccountEntries
                      user={user}
                      pathname={pathname}
                      onNavigate={close}
                      onSignOut={onSignOut}
                      signingOut={signingOut}
                    />
                  </div>
                </>
              ) : (
                <Link
                  href="/entrar"
                  className={`flex h-9 items-center gap-2 rounded-full border px-4 text-sm transition ${
                    accountActive
                      ? "border-gold/60 bg-gold/15 text-gold-soft"
                      : "border-gold/40 text-gold-soft hover:bg-gold/10"
                  }`}
                >
                  <Icon name="login" />
                  Entrar
                </Link>
              )}
            </div>

            {/* Phones: hamburger */}
            <button
              ref={mobileToggle}
              type="button"
              onClick={() => toggle("mobile")}
              aria-expanded={openKind === "mobile"}
              aria-controls="menu-movil"
              aria-label={openKind === "mobile" ? "Cerrar menú" : "Abrir menú"}
              className={`grid h-11 w-11 place-items-center rounded-lg border transition md:hidden ${
                openKind === "mobile"
                  ? "border-gold/50 bg-gold/10 text-gold-soft"
                  : "border-line text-parch-dim hover:text-parch"
              }`}
            >
              <MenuGlyph open={openKind === "mobile"} />
            </button>
          </div>
        </nav>

        <div
          id="menu-movil"
          data-open={openKind === "mobile" ? "" : undefined}
          inert={openKind !== "mobile"}
          className="menu-drawer absolute inset-x-0 top-full max-h-[calc(100dvh-var(--nav-h))] overflow-y-auto border-b border-line bg-ink shadow-2xl shadow-black/70 md:hidden"
        >
          <ul className="space-y-1 px-3 pt-3 pb-2">
            {tools.map((t) => {
              const active = isActive(pathname, t.href);
              return (
                <li key={t.href}>
                  <Link
                    href={t.href}
                    onClick={close}
                    aria-current={active ? "page" : undefined}
                    className={`flex min-h-14 items-center gap-3 rounded-xl border px-3 py-2 transition ${
                      active
                        ? "border-gold/40 bg-gold/10"
                        : "border-transparent hover:border-line hover:bg-panel"
                    }`}
                  >
                    <span
                      className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg border ${
                        active ? "border-gold/50 text-gold" : "border-line text-gold-dim"
                      }`}
                    >
                      <Icon name={t.icon} className="h-[1.1rem] w-[1.1rem]" />
                    </span>
                    <span className="min-w-0">
                      <span
                        className={`block font-display text-base tracking-wide ${
                          active ? "text-gold-soft" : "text-parch"
                        }`}
                      >
                        {t.label}
                      </span>
                      <span className="block truncate text-sm text-parch-dim">{t.hint}</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>

          <div className="mx-3 mb-3 border-t border-line/80 pt-2">
            {account.status === "loading" ? null : authed ? (
              <AccountEntries
                user={user}
                pathname={pathname}
                onNavigate={close}
                onSignOut={onSignOut}
                signingOut={signingOut}
                large
              />
            ) : (
              <Link
                href="/entrar"
                onClick={close}
                className="mt-1 flex min-h-12 items-center justify-center gap-2 rounded-xl border border-gold/50 bg-gold/15 px-4 font-semibold text-gold-soft"
              >
                <Icon name="login" />
                Entrar a tu cuenta
              </Link>
            )}
          </div>
        </div>
      </header>
    </>
  );
}

// Hamburger whose three bars fold into a cross while the phone menu is open.
function MenuGlyph({ open }) {
  const bar = "absolute left-0 h-0.5 w-5 rounded-full bg-current transition duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none";
  return (
    <span aria-hidden="true" className="relative block h-4 w-5">
      <span className={`${bar} top-0 ${open ? "translate-y-[7px] rotate-45" : ""}`} />
      <span className={`${bar} top-[7px] ${open ? "scale-x-0 opacity-0" : ""}`} />
      <span className={`${bar} top-[14px] ${open ? "-translate-y-[7px] -rotate-45" : ""}`} />
    </span>
  );
}

// Shared by the desktop dropdown and the phone panel.
function AccountEntries({ user, pathname, onNavigate, onSignOut, signingOut, large = false }) {
  const row = `flex w-full items-center gap-3 rounded-lg px-3 text-left transition ${
    large ? "min-h-12 text-base" : "min-h-10 text-sm"
  }`;
  const entries = [
    { href: "/cuenta", label: "Mi cuenta", icon: "user" },
    ...(user.isAdmin ? [{ href: "/admin", label: "Administración", icon: "gear" }] : []),
  ];

  return (
    <div className={large ? "" : "p-1.5"}>
      <div className={`flex items-center gap-3 px-3 ${large ? "py-2" : "border-b border-line/80 pt-2 pb-3 mb-1.5"}`}>
        <Avatar user={user} className="h-9 w-9 text-base" />
        <span className="min-w-0">
          <span className="block font-display text-[0.6rem] uppercase tracking-[0.2em] text-gold-dim">
            Sesión iniciada
          </span>
          <span className="block truncate text-parch">{user.displayUsername}</span>
        </span>
      </div>
      <ul>
        {entries.map((e) => {
          const active = isActive(pathname, e.href);
          return (
            <li key={e.href}>
              <Link
                href={e.href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={`${row} ${
                  active ? "bg-gold/10 text-gold-soft" : "text-parch-dim hover:bg-panel-2 hover:text-parch"
                }`}
              >
                <Icon name={e.icon} className="h-4 w-4 text-gold-dim" />
                {e.label}
              </Link>
            </li>
          );
        })}
        <li>
          <button
            type="button"
            onClick={onSignOut}
            disabled={signingOut}
            className={`${row} text-parch-dim hover:bg-red-500/10 hover:text-red-300 disabled:cursor-wait disabled:opacity-60`}
          >
            <Icon name="logout" className="h-4 w-4" />
            {signingOut ? "Saliendo…" : "Cerrar sesión"}
          </button>
        </li>
      </ul>
    </div>
  );
}
