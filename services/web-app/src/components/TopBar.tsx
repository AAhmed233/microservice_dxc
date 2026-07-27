import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { useLanguage } from "../i18n/LanguageContext";

interface TopBarProps {
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
}

export function TopBar({ sidebarOpen, onToggleSidebar }: TopBarProps) {
  const { username, isAdmin, logout } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  function handleLogout() {
    logout();
    navigate("/login");
  }

  const initials = (username ?? "?").slice(0, 2).toUpperCase();

  return (
    <header className="topbar">
      <button
        className={`hamburger-btn ${sidebarOpen ? "open" : ""}`}
        onClick={onToggleSidebar}
        aria-label="Menu"
      >
        <span />
        <span />
        <span />
      </button>

      <div className="topbar-brand">Banking App</div>

      <div className="topbar-right" ref={menuRef}>
        <motion.button
          className="avatar-btn"
          whileTap={{ scale: 0.92 }}
          whileHover={{ scale: 1.05 }}
          onClick={() => setMenuOpen((v) => !v)}
        >
          {initials}
        </motion.button>

        <AnimatePresence>
          {menuOpen && (
            <motion.div
              className="profile-menu"
              initial={{ opacity: 0, y: -8, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.96 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            >
              <div className="profile-header">
                <div className="name">{username}</div>
                <div className="role">{isAdmin ? t("topbar.admin") : t("nav.accounts")}</div>
              </div>
              <Link to="/settings" onClick={() => setMenuOpen(false)}>
                ⚙️ {t("topbar.settings")}
              </Link>
              <button onClick={handleLogout}>🚪 {t("topbar.logout")}</button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </header>
  );
}
