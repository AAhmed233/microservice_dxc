import { AnimatePresence, motion } from "framer-motion";
import { useState, type ReactNode } from "react";
import { NavLink } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { useLanguage } from "../i18n/LanguageContext";
import { TopBar } from "./TopBar";
import { BankingChatbot } from "./chatbot/BankingChatbot";

const userLinks = [
  { to: "/dashboard", key: "nav.dashboard" as const },
  { to: "/accounts", key: "nav.accounts" as const },
  { to: "/beneficiaries", key: "nav.beneficiaries" as const },
  { to: "/payments", key: "nav.payments" as const },
  { to: "/cards", key: "nav.cards" as const },
  { to: "/loans", key: "nav.loans" as const },
];

const adminLinks = [
  { to: "/dashboard", key: "nav.dashboard" as const },
  { to: "/accounts", key: "nav.accounts" as const },
  { to: "/admin/account-requests", key: "nav.accountRequests" as const },
  { to: "/payments", key: "nav.payments" as const },
  { to: "/cards", key: "nav.cards" as const },
  { to: "/admin/card-requests", key: "nav.cardRequests" as const },
  { to: "/loans", key: "nav.loans" as const },
  { to: "/admin/loan-requests", key: "nav.loanRequests" as const },
];

export function Layout({ children }: { children: ReactNode }) {
  const { isAdmin } = useAuth();
  const { t } = useLanguage();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const links = isAdmin ? adminLinks : userLinks;

  return (
    <div className="app-shell">
      <AnimatePresence>
        {sidebarOpen && (
          <motion.div
            className="sidebar-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setSidebarOpen(false)}
          />
        )}
      </AnimatePresence>

      <motion.aside
        className="sidebar"
        initial={false}
        animate={{ x: sidebarOpen ? 0 : "-100%" }}
        transition={{ type: "spring", stiffness: 320, damping: 32 }}
      >
        <h1>Banking App</h1>
        <nav>
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.to === "/accounts" || link.to === "/cards" || link.to === "/loans"}
              className={({ isActive }) => (isActive ? "active" : undefined)}
              onClick={() => setSidebarOpen(false)}
            >
              {t(link.key)}
            </NavLink>
          ))}
        </nav>
      </motion.aside>

      <div className="content-area">
        <TopBar sidebarOpen={sidebarOpen} onToggleSidebar={() => setSidebarOpen((v) => !v)} />
        <main className="main-content">{children}</main>
      </div>

      {/* Assistant bancaire authentifié : disponible sur le tableau de bord et toutes les pages
          protégées par ce Layout (voir App.tsx). Lit lui-même l'état de connexion réel. */}
      <BankingChatbot context="authenticated" />
    </div>
  );
}
