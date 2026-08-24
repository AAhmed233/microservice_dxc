import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { useLanguage } from "../i18n/LanguageContext";
import { BankingChatbot } from "../components/chatbot/BankingChatbot";

const featureKeys = [
  { icon: "🏦", key: "accounts" as const },
  { icon: "💸", key: "payments" as const },
  { icon: "💳", key: "cards" as const },
  { icon: "📈", key: "loans" as const },
];

const easeOutExpo = [0.16, 1, 0.3, 1] as const;

const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { delay: i * 0.08, duration: 0.6, ease: easeOutExpo },
  }),
};

export function LandingPage() {
  const { isAuthenticated } = useAuth();
  const { t } = useLanguage();

  return (
    <div className="public-page">
      <div className="blob blob-1" />
      <div className="blob blob-2" />
      <div className="blob blob-3" />

      <nav className="public-nav">
        <div className="brand">Banking App</div>
        <div className="actions">
          {isAuthenticated ? (
            <Link to="/dashboard" className="btn">
              {t("landing.myDashboard")}
            </Link>
          ) : (
            <>
              <Link to="/login" className="btn secondary">
                {t("landing.login")}
              </Link>
              <Link to="/register" className="btn">
                {t("landing.openAccount")}
              </Link>
            </>
          )}
        </div>
      </nav>

      <motion.section
        className="hero"
        initial="hidden"
        animate="visible"
        variants={{ visible: { transition: { staggerChildren: 0.08 } } }}
      >
        <motion.h1 custom={0} variants={fadeUp}>
          {t("landing.heroTitle1")} <span className="highlight">{t("landing.heroHighlight")}</span>
          {t("landing.heroTitle2")}
        </motion.h1>
        <motion.p custom={1} variants={fadeUp}>
          {t("landing.heroSubtitle")}
        </motion.p>
        <motion.div className="actions" custom={2} variants={fadeUp}>
          <motion.div whileTap={{ scale: 0.95 }} whileHover={{ scale: 1.03 }}>
            <Link to="/register" className="btn large">
              {t("landing.ctaOpenAccount")}
            </Link>
          </motion.div>
          <motion.div whileTap={{ scale: 0.95 }} whileHover={{ scale: 1.03 }}>
            <Link to="/login" className="btn secondary large">
              {t("landing.ctaHaveAccount")}
            </Link>
          </motion.div>
        </motion.div>
      </motion.section>

      <div className="features-grid">
        {featureKeys.map((f, i) => (
          <motion.div
            key={f.key}
            className="feature-card"
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-60px" }}
            transition={{ delay: i * 0.1, duration: 0.5, ease: easeOutExpo }}
          >
            <div className="icon">{f.icon}</div>
            <h3>{t(`landing.feature.${f.key}.title`)}</h3>
            <p>{t(`landing.feature.${f.key}.text`)}</p>
          </motion.div>
        ))}
      </div>

      <footer className="public-footer">{t("landing.footer")}</footer>

      {/* Assistant bancaire public : page d'accueil, avant authentification, aucune donnée personnelle. */}
      <BankingChatbot context="landing" />
    </div>
  );
}
