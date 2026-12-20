import { useEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useMotionEnabled } from "./MotionPolicy";
import { t } from "@/i18n";
import { loginContentMotion } from "@/lib/loginTransition";
import { useThemeDefinition } from "@/lib/themeRuntime";
import { getLanguage } from "@/i18n";
import { themeText, type ThemeText, type ThemeViews } from "@shared/themeViews";
import ThemeBlocks from "./themes/ThemeBlocks";

export function LoginLayout({ siteTitle, version, mode, subtitle, children, themeConfig }: {
  siteTitle: string;
  logo?: string | null;
  version?: string;
  mode: "login" | "register";
  subtitle: string;
  toolbar: ReactNode;
  children: ReactNode;
  themeConfig?: ThemeViews["login"];
}) {
  const managedTheme = useThemeDefinition();
  const config = themeConfig ?? managedTheme?.manifest.views?.login;
  const copy = (value: ThemeText | undefined, fallback: string) => themeText(value, getLanguage(), fallback);
  const themeValues = { "site.title": siteTitle, "site.version": version || null };
  const frameRef = useRef<HTMLDivElement>(null);
  const formPanelRef = useRef<HTMLElement>(null);
  const [frameHeight, setFrameHeight] = useState<number>();
  const reduceMotion = !useMotionEnabled();
  useEffect(() => {
    const panel = formPanelRef.current;
    const frame = frameRef.current;
    if (!panel || !frame) return;
    const measure = () => {
      const minimum = Number.parseFloat(getComputedStyle(frame).minHeight) || 0;
      setFrameHeight(Math.max(minimum, Math.ceil(panel.getBoundingClientRect().height) + 2));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(panel);
    window.addEventListener("resize", measure);
    return () => { observer.disconnect(); window.removeEventListener("resize", measure); };
  }, []);

  return (
    <div data-theme-part="login" data-theme-login-layout={config?.layout} data-theme-login-artwork={config?.showArtwork} data-theme-login-features={config?.showFeatures} className="mobile-login-screen auth-shell auth-login-shell">
      <main className="auth-login-main">
        <motion.div ref={frameRef} className="auth-login-frame" initial={false}
          animate={frameHeight === undefined ? {} : { height: frameHeight }}
          transition={{ duration: reduceMotion ? 0 : .46, ease: [.22, 1, .36, 1] }}>
          <section ref={formPanelRef} data-theme-part="login-form" className="auth-login-form-panel" aria-labelledby="auth-login-title">
            <div className="auth-login-form-heading">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.div key={mode} {...loginContentMotion(!!reduceMotion)}>
                  <h1 id="auth-login-title">{copy(mode === "login" ? config?.loginTitle : config?.registerTitle, t(mode === "login" ? "欢迎回来" : "创建账号"))}</h1>
                  <p>{copy(mode === "login" ? config?.loginSubtitle : config?.registerSubtitle, subtitle)}</p>
                </motion.div>
              </AnimatePresence>
            </div>
            <div className="auth-login-form-content">
              {config?.beforeForm && <div className="mb-4" data-theme-part="login-before"><ThemeBlocks node={config.beforeForm} values={themeValues} /></div>}
              {children}
              {config?.afterForm && <div className="mt-4" data-theme-part="login-after"><ThemeBlocks node={config.afterForm} values={themeValues} /></div>}
            </div>
          </section>
        </motion.div>
      </main>

    </div>
  );
}
