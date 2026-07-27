import { useLanguage } from "../i18n/LanguageContext";
import { useTheme, type ThemeAccent, type ThemeMode } from "../theme/ThemeContext";
import type { Lang } from "../i18n/translations";

const accentGradients: Record<ThemeAccent, string> = {
  violet: "linear-gradient(135deg, #7c6bf7 0%, #4f7cf6 60%, #3fd0e8 100%)",
  emerald: "linear-gradient(135deg, #10b981 0%, #34d399 55%, #a7f3d0 100%)",
  sunset: "linear-gradient(135deg, #f97316 0%, #ec4899 60%, #f43f5e 100%)",
  ocean: "linear-gradient(135deg, #0ea5e9 0%, #06b6d4 55%, #22d3ee 100%)",
};

const accents: ThemeAccent[] = ["violet", "emerald", "sunset", "ocean"];
const modes: ThemeMode[] = ["light", "dark"];
const langs: Lang[] = ["fr", "en"];

export function SettingsPage() {
  const { lang, setLang, t } = useLanguage();
  const { mode, accent, setMode, setAccent } = useTheme();

  return (
    <div>
      <div className="page-header">
        <h2>{t("settings.title")}</h2>
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>{t("settings.language")}</h3>
        <p style={{ color: "var(--color-text-muted)", fontSize: "0.9rem", marginTop: 0 }}>
          {t("settings.language.text")}
        </p>
        <div style={{ display: "flex", gap: "0.75rem" }}>
          {langs.map((l) => (
            <div
              key={l}
              className={`mode-option ${lang === l ? "selected" : ""}`}
              onClick={() => setLang(l)}
              style={{ cursor: "pointer" }}
            >
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: "1.6rem",
                  height: "1.6rem",
                  borderRadius: "50%",
                  background: "var(--gradient-primary)",
                  color: "#fff",
                  fontSize: "0.65rem",
                  fontWeight: 700,
                }}
              >
                {l.toUpperCase()}
              </span>
              {l === "fr" ? "Français" : "English"}
            </div>
          ))}
        </div>
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>{t("settings.theme")}</h3>
        <p style={{ color: "var(--color-text-muted)", fontSize: "0.9rem", marginTop: 0 }}>
          {t("settings.theme.text")}
        </p>

        <div style={{ display: "flex", gap: "0.75rem", marginBottom: "1.25rem" }}>
          {modes.map((m) => (
            <div
              key={m}
              className={`mode-option ${mode === m ? "selected" : ""}`}
              onClick={() => setMode(m)}
              style={{ cursor: "pointer" }}
            >
              <span style={{ fontSize: "1.2rem" }}>{m === "light" ? "☀️" : "🌙"}</span>
              {t(m === "light" ? "settings.mode.light" : "settings.mode.dark")}
            </div>
          ))}
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))", gap: "1rem" }}>
          {accents.map((a) => (
            <div key={a} style={{ textAlign: "center" }}>
              <div
                className={`theme-swatch ${accent === a ? "selected" : ""}`}
                style={{ backgroundImage: accentGradients[a] }}
                onClick={() => setAccent(a)}
              />
              <div style={{ marginTop: "0.5rem", fontSize: "0.85rem" }}>
                {t(`settings.accent.${a}` as `settings.accent.${ThemeAccent}`)}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
