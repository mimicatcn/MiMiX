import { t as translateText } from "@/i18n";
import NotificationSettingsCard from "@/components/NotificationSettingsCard";
import GoogleLoginSettingsCard from "@/components/GoogleLoginSettingsCard";
import AuthCaptchaSettingsFields from "@/components/AuthCaptchaSettingsFields";
import { normalizeAuthCaptchaProvider, type AuthCaptchaProvider } from "@shared/authCaptcha";
import { useAuth } from "@/_core/hooks/useAuth";
import DashboardLayout from "@/components/DashboardLayout";
import { EmailSettingsContent } from "./EmailSettings";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { OptimisticSwitch, Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SlidingTabsList } from "@/components/ui/sliding-tabs";
import DataSectionLoading from "@/components/DataSectionLoading";
import { trpc } from "@/lib/trpc";
import { copyTextToClipboard as copyTextToClipboardSafe } from "@/lib/clipboard";
import {
  FORWARD_PROTOCOL_LABELS,
  FORWARD_TYPES,
  TUNNEL_PROTOCOLS,
  normalizeForwardProtocolSettings,
  type ForwardProtocolSettings,
} from "@shared/forwardTypes";
import {
  SIDEBAR_MENU_KEYS,
  getSidebarMenuLabel,
  normalizeSidebarMenuSettings,
  type SidebarMenuKey,
  type SidebarMenuSettings,
} from "@shared/sidebarMenu";
import { mimixSourceUrl } from "@/lib/mimix";
import { CheckCircle2, Settings2, Github, Mail, Send, Globe, ShieldCheck, Shield, ExternalLink, AlertTriangle, FileText, Cloud, UserPlus, Wifi, Database, Lock, Loader2, Palette, Monitor, PanelLeft } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { lazy, Suspense, useMemo, useState, useEffect } from "react";
import { toast } from "@/lib/localizedToast";
import { useLocation } from "wouter";
const BackupRestoreSection = lazy(() => import("./SettingsBackup").then(m => ({ default: m.BackupRestoreSection })));
const PanelLogsSection = lazy(() => import("./SettingsIntegrations").then(m => ({ default: m.PanelLogsSection })));
const TelegramBotSettingsCard = lazy(() => import("./SettingsIntegrations").then(m => ({ default: m.TelegramBotSettingsCard })));
const DeepSeekSettingsCard = lazy(() => import("./SettingsIntegrations").then(m => ({ default: m.DeepSeekSettingsCard })));
const PersonalizationSettingsSection = lazy(() => import("./SettingsPersonalization").then(m => ({ default: m.PersonalizationSettingsSection })));

type DdnsProvider = "disabled" | "cloudflare" | "webhook" | "huaweicloud" | "aliyun" | "tencentcloud";
const ddnsProviders: DdnsProvider[] = ["disabled", "cloudflare", "webhook", "huaweicloud", "aliyun", "tencentcloud"];
const docsBaseUrl = "https://github.com/mimicatcn/MiMiX/blob/main/docs";
const ddnsProviderGuideAnchors: Record<DdnsProvider, string> = {
  disabled: "quick-setup",
  cloudflare: "cloudflare",
  webhook: "webhook",
  huaweicloud: "huaweicloud",
  aliyun: "aliyun",
  tencentcloud: "tencentcloud",
};

function normalizeConfigUrl(value: string) {
  return String(value || "").trim().replace(/\/+$/, "");
}

function isDdnsProvider(value: unknown): value is DdnsProvider {
  return ddnsProviders.includes(value as DdnsProvider);
}

function ddnsProviderGuideUrl(provider: DdnsProvider) {
  return `${docsBaseUrl}/guide/ddns.md#${ddnsProviderGuideAnchors[provider] || "quick-setup"}`;
}

const directForwardProtocolKeys = [...FORWARD_TYPES] as const;
const tunnelForwardProtocolKeys = [...TUNNEL_PROTOCOLS];

const settingsTabs = ["system", "telegram", "email", "personalization", "backup", "logs"] as const;
type SettingsTab = typeof settingsTabs[number];
const settingsTabItems = [
  { value: "system", label: translateText("系统配置"), icon: Settings2 },
  { value: "telegram", label: translateText("通知渠道"), icon: Send },
  { value: "email", label: translateText("邮箱设置"), icon: Mail },
  { value: "personalization", label: translateText("个性化配置"), icon: Palette },
  { value: "backup", label: translateText("备份恢复"), icon: Database },
  { value: "logs", label: translateText("面板日志"), icon: FileText },
] as const;

function isSettingsTab(tab: string | null): tab is SettingsTab {
  return !!tab && settingsTabs.includes(tab as SettingsTab);
}

function getSettingsTab(location: string): SettingsTab {
  const query = location.split("?")[1] || "";
  const tab = new URLSearchParams(query).get("tab");
  return isSettingsTab(tab) ? tab : "system";
}

function SettingsContent() {
  const { user } = useAuth();
  const [location, setLocation] = useLocation();
  const [activeTab, setActiveTab] = useState<SettingsTab>(() => getSettingsTab(location));

  useEffect(() => {
    if (user && user.role !== "admin") {
      setLocation("/");
    }
  }, [user, setLocation]);

  useEffect(() => {
    setActiveTab(getSettingsTab(location));
  }, [location]);

  const handleTabChange = (tab: string) => {
    if (!isSettingsTab(tab)) return;
    setActiveTab(tab);
    setLocation(tab === "system" ? "/settings" : `/settings?tab=${tab}`);
  };

  // 面板地址统一使用「系统配置」Tab 中配置的 panelPublicUrl；未配置时回退 window.location.origin
  const { data: systemSettings } = trpc.system.getSettings.useQuery();
  const panelUrl = (systemSettings?.panelPublicUrl && systemSettings.panelPublicUrl.trim())
    || (typeof window !== "undefined" ? window.location.origin : "");

  const copyToClipboard = async (text: string) => {
    if (await copyTextToClipboardSafe(text)) {
      toast.success(translateText("已复制到剪贴板"));
      return;
    }

    // 最后兑底：弹 prompt 让用户手动 Ctrl+C，避免静默失败
    try {
      window.prompt(translateText("复制失败，请手动选中并复制 (Ctrl+C / Cmd+C)："), text);
      toast.warning(translateText("未能自动写入剪贴板，已弹出手动复制窗口"));
    } catch {
      toast.error(translateText("复制未成功。请检查浏览器权限；HTTP 访问建议使用 HTTPS，也可手动复制。"));
    }
  };

  if (user?.role !== "admin") return null;

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="pearl-page-header flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{translateText("系统设置")}</h1>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={handleTabChange} className="space-y-4">
        <SlidingTabsList items={settingsTabItems} activeValue={activeTab} onValueChange={handleTabChange} ariaLabel={translateText("系统设置")} minItemWidthRem={7.5} />

        {/* System Info Tab */}
        <TabsContent value="system" className="space-y-4">
          <SystemInfoSection />
        </TabsContent>

        {/* Telegram Bot Tab */}
        <TabsContent value="telegram" className="space-y-4">
          <Suspense fallback={<Loader2 className="mx-auto my-6 animate-spin" />}>
            <NotificationSettingsCard telegram={<TelegramBotSettingsCard />} />
            <DeepSeekSettingsCard />
          </Suspense>
        </TabsContent>

        {/* Email Settings Tab */}
        <TabsContent value="email" className="space-y-4">
          <EmailSettingsContent />
        </TabsContent>

        {/* Personalization Tab */}
        <TabsContent value="personalization" className="space-y-4">
          <Suspense fallback={<Loader2 className="mx-auto my-6 animate-spin" />}>
            <PersonalizationSettingsSection />
          </Suspense>
        </TabsContent>

        {/* Backup and Restore Tab */}
        <TabsContent value="backup" className="space-y-4">
          <Suspense fallback={<Loader2 className="mx-auto my-6 animate-spin" />}>
            <BackupRestoreSection panelUrl={panelUrl} />
          </Suspense>
        </TabsContent>

        {/* Panel Logs Tab */}
        <TabsContent value="logs" className="space-y-4">
          <Suspense fallback={<Loader2 className="mx-auto my-6 animate-spin" />}>
            <PanelLogsSection />
          </Suspense>
        </TabsContent>
      </Tabs>

    </div>
  );
}
type SystemSettingsSaveKey =
  | "networkTest"
  | "panelUrl"
  | "registration"
  | "authCaptcha"
  | "twoFactor"
  | "sessionPolicy"
  | "ddns"
  | "hostMonitor"
  | "forwardProtocols"
  | "sidebarMenu"

function isValidWebPort(value: string | number) {
  const port = Math.floor(Number(value));
  return Number.isFinite(port) && port >= 1 && port <= 65535;
}

function normalizeTtl(value: string, fallback: number) {
  const ttl = Math.floor(Number(value));
  if (!Number.isFinite(ttl)) return fallback;
  return Math.min(86400, Math.max(60, ttl));
}

function normalizePublicHostMonitorPathInput(value: string) {
  return String(value || "dev")
    .trim()
    .replace(/^\/+|\/+$/g, "")
    .toLowerCase();
}

function SystemInfoSection() {
  const utils = trpc.useUtils();
  const { data: settings, isLoading } = trpc.system.getSettings.useQuery();
  const [panelUrlInput, setPanelUrlInput] = useState("");
  const [webPortInput, setWebPortInput] = useState("");
  const [panelSslEnabled, setPanelSslEnabled] = useState(false);
  const [panelSslMode, setPanelSslMode] = useState<"path" | "pem">("path");
  const [panelSslCertPath, setPanelSslCertPath] = useState("");
  const [panelSslKeyPath, setPanelSslKeyPath] = useState("");
  const [panelSslCertPem, setPanelSslCertPem] = useState("");
  const [panelSslKeyPem, setPanelSslKeyPem] = useState("");
  const [showWebPortConfirm, setShowWebPortConfirm] = useState(false);
  const [webPortCountdown, setWebPortCountdown] = useState(5);
  const [showPanelSslConfirm, setShowPanelSslConfirm] = useState(false);
  const [panelSslCountdown, setPanelSslCountdown] = useState(5);
  const [registrationEnabled, setRegistrationEnabled] = useState(true);
  const [authCaptchaEnabled, setAuthCaptchaEnabled] = useState(true);
  const [authCaptchaProvider, setAuthCaptchaProvider] = useState<AuthCaptchaProvider>("cap");
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(false);
  const [lookingGlassUserEnabled, setLookingGlassUserEnabled] = useState(true);
  const [forwardProtocols, setForwardProtocols] = useState<ForwardProtocolSettings>(() => normalizeForwardProtocolSettings());
  const [sidebarMenu, setSidebarMenu] = useState<SidebarMenuSettings>(() => normalizeSidebarMenuSettings());
  const [ddnsEnabled, setDdnsEnabled] = useState(false);
  const [ddnsProvider, setDdnsProvider] = useState<DdnsProvider>("disabled");
  const [ddnsTtl, setDdnsTtl] = useState("600");
  const [ddnsCloudflareApiToken, setDdnsCloudflareApiToken] = useState("");
  const [ddnsHuaweiCloudAccessKeyId, setDdnsHuaweiCloudAccessKeyId] = useState("");
  const [ddnsHuaweiCloudSecretKey, setDdnsHuaweiCloudSecretKey] = useState("");
  const [ddnsHuaweiCloudRegion, setDdnsHuaweiCloudRegion] = useState("cn-north-4");
  const [ddnsHuaweiCloudEndpoint, setDdnsHuaweiCloudEndpoint] = useState("");
  const [ddnsHuaweiCloudZoneId, setDdnsHuaweiCloudZoneId] = useState("");
  const [ddnsHuaweiCloudLine, setDdnsHuaweiCloudLine] = useState("default_view");
  const [ddnsAliyunAccessKeyId, setDdnsAliyunAccessKeyId] = useState("");
  const [ddnsAliyunAccessKeySecret, setDdnsAliyunAccessKeySecret] = useState("");
  const [ddnsAliyunDomainName, setDdnsAliyunDomainName] = useState("");
  const [ddnsAliyunEndpoint, setDdnsAliyunEndpoint] = useState("https://alidns.aliyuncs.com");
  const [ddnsAliyunLine, setDdnsAliyunLine] = useState("default");
  const [ddnsTencentCloudSecretId, setDdnsTencentCloudSecretId] = useState("");
  const [ddnsTencentCloudSecretKey, setDdnsTencentCloudSecretKey] = useState("");
  const [ddnsTencentCloudDomainName, setDdnsTencentCloudDomainName] = useState("");
  const [ddnsTencentCloudRecordLine, setDdnsTencentCloudRecordLine] = useState("默认");
  const [ddnsTencentCloudRecordLineId, setDdnsTencentCloudRecordLineId] = useState("");
  const [ddnsWebhookUrl, setDdnsWebhookUrl] = useState("");
  const [ddnsWebhookMethod, setDdnsWebhookMethod] = useState<"POST" | "PUT" | "GET">("POST");
  const [ddnsWebhookHeaders, setDdnsWebhookHeaders] = useState("");
  const [publicHostMonitorEnabled, setPublicHostMonitorEnabled] = useState(false);
  const [publicHostMonitorPath, setPublicHostMonitorPath] = useState("dev");
  const [publicHostMonitorTitle, setPublicHostMonitorTitle] = useState("");
  const [allowMultiDeviceLogin, setAllowMultiDeviceLogin] = useState(false);
  const [showForwardProtocolDialog, setShowForwardProtocolDialog] = useState(false);
  const [showSidebarMenuDialog, setShowSidebarMenuDialog] = useState(false);
  const [savingSetting, setSavingSetting] = useState<SystemSettingsSaveKey | null>(null);
  useEffect(() => {
    if (settings) {
      setPanelUrlInput(settings.panelPublicUrl || "");
      setWebPortInput(String(settings.webPort || 3000));
      setPanelSslEnabled(!!settings.panelSsl?.enabled);
      setPanelSslMode(settings.panelSsl?.mode === "pem" ? "pem" : "path");
      setPanelSslCertPath(settings.panelSsl?.certPath || "");
      setPanelSslKeyPath(settings.panelSsl?.keyPath || "");
      setPanelSslCertPem(settings.panelSsl?.certPem || "");
      setPanelSslKeyPem(settings.panelSsl?.keyPem || "");
      setRegistrationEnabled(settings.registrationEnabled ?? true);
      setAuthCaptchaEnabled(settings.authCaptchaEnabled ?? true);
      setAuthCaptchaProvider(normalizeAuthCaptchaProvider(settings.authCaptchaProvider));
      setTwoFactorEnabled(!!settings.twoFactorEnabled);
      setLookingGlassUserEnabled(settings.lookingGlassUserEnabled ?? true);
      setAllowMultiDeviceLogin(!!settings.allowMultiDeviceLogin);
      setForwardProtocols(normalizeForwardProtocolSettings(settings.forwardProtocols));
      setSidebarMenu(normalizeSidebarMenuSettings({
        ...settings.sidebarMenu,
        plugins: settings.pluginsEnabled === true || settings.sidebarMenu?.plugins === true,
      }));
      setDdnsEnabled(!!settings.ddns?.enabled);
      setDdnsProvider(isDdnsProvider(settings.ddns?.provider) ? settings.ddns.provider : "disabled");
      const ddnsUnifiedTtl = String(settings.ddns?.ttl || settings.ddns?.huaweicloudTtl || settings.ddns?.aliyunTtl || settings.ddns?.tencentcloudTtl || 600);
      setDdnsTtl(ddnsUnifiedTtl);
      setDdnsHuaweiCloudAccessKeyId(settings.ddns?.huaweicloudAccessKeyId || "");
      setDdnsHuaweiCloudRegion(settings.ddns?.huaweicloudRegion || "cn-north-4");
      setDdnsHuaweiCloudEndpoint(settings.ddns?.huaweicloudEndpoint || "");
      setDdnsHuaweiCloudZoneId(settings.ddns?.huaweicloudZoneId || "");
      setDdnsHuaweiCloudLine(settings.ddns?.huaweicloudLine || "default_view");
      setDdnsAliyunAccessKeyId(settings.ddns?.aliyunAccessKeyId || "");
      setDdnsAliyunDomainName(settings.ddns?.aliyunDomainName || "");
      setDdnsAliyunEndpoint(settings.ddns?.aliyunEndpoint || "https://alidns.aliyuncs.com");
      setDdnsAliyunLine(settings.ddns?.aliyunLine || "default");
      setDdnsTencentCloudSecretId(settings.ddns?.tencentcloudSecretId || "");
      setDdnsTencentCloudDomainName(settings.ddns?.tencentcloudDomainName || "");
      setDdnsTencentCloudRecordLine(settings.ddns?.tencentcloudRecordLine || "默认");
      setDdnsTencentCloudRecordLineId(settings.ddns?.tencentcloudRecordLineId || "");
      setDdnsWebhookUrl(settings.ddns?.webhookUrl || "");
      setDdnsWebhookMethod((settings.ddns?.webhookMethod === "PUT" || settings.ddns?.webhookMethod === "GET") ? settings.ddns.webhookMethod : "POST");
      setDdnsWebhookHeaders(settings.ddns?.webhookHeaders || "");
      if (settings.publicHostMonitor) {
        setPublicHostMonitorEnabled(!!settings.publicHostMonitor.enabled);
        setPublicHostMonitorPath(settings.publicHostMonitor.path || "dev");
        setPublicHostMonitorTitle(settings.publicHostMonitor.title || "");
      }
    }
  }, [settings]);

  useEffect(() => {
    if (!showWebPortConfirm) return;
    setWebPortCountdown(5);
    const timer = window.setInterval(() => {
      setWebPortCountdown((value) => {
        if (value <= 1) {
          window.clearInterval(timer);
          return 0;
        }
        return value - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [showWebPortConfirm]);

  useEffect(() => {
    if (!showPanelSslConfirm) return;
    setPanelSslCountdown(5);
    const timer = window.setInterval(() => {
      setPanelSslCountdown((value) => {
        if (value <= 1) {
          window.clearInterval(timer);
          return 0;
        }
        return value - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [showPanelSslConfirm]);

  const updateSettingsMutation = trpc.system.updateSettings.useMutation({
    onSuccess: () => {
      utils.system.getSettings.invalidate();
      toast.success(translateText("面板设置已保存"));
      void utils.system.publicInfo.invalidate();
      void utils.supportTickets.invalidate();
      void utils.affiliates.invalidate();
    },
    onError: (err) => toast.error(err.message || translateText("保存失败")),
    onSettled: () => setSavingSetting(null),
  });


  const updateWebPortMutation = trpc.system.updateWebPort.useMutation({
    onSuccess: (result) => {
      utils.system.getSettings.invalidate();
      if (result.restartScheduled) {
        toast.success(translateText("Web 端口已修改为 {0}，服务正在重启", [result.port]));
      } else {
        toast.info(translateText("Web 端口未变化"));
      }
      setShowWebPortConfirm(false);
    },
    onError: (err) => toast.error(err.message || translateText("修改 Web 端口失败")),
  });

  const updatePanelSslMutation = trpc.system.updatePanelSsl.useMutation({
    onSuccess: (result) => {
      utils.system.getSettings.invalidate();
      if (result.restartScheduled) {
        toast.success(result.enabled ? translateText("面板 SSL 已开启，服务正在重启") : translateText("面板 SSL 已关闭，服务正在重启"));
      } else {
        toast.info(translateText("面板 SSL 配置未变化"));
      }
      setShowPanelSslConfirm(false);
    },
    onError: (err) => toast.error(err.message || translateText("保存面板 SSL 配置失败")),
  });

  const generatePanelSelfSignedMutation = trpc.system.generatePanelSelfSignedCertificate.useMutation({
    onSuccess: (result) => {
      setPanelSslMode("path");
      setPanelSslCertPath(result.certPath);
      setPanelSslKeyPath(result.keyPath);
      utils.system.getSettings.invalidate();
      toast.success(translateText("自签证书已生成并填入路径"));
    },
    onError: (err) => toast.error(err.message || translateText("生成自签证书失败")),
  });

  const saveSystemSettings = (
    key: SystemSettingsSaveKey,
    payload: Parameters<typeof updateSettingsMutation.mutate>[0],
    options?: Parameters<typeof updateSettingsMutation.mutate>[1],
  ) => {
    setSavingSetting(key);
    updateSettingsMutation.mutate(payload, options);
  };

  const isSavingSetting = (key: SystemSettingsSaveKey) => (
    savingSetting === key && updateSettingsMutation.isPending
  );
  const webPortManagement = settings?.webPortManagement;
  const webPortDisplay = Number(settings?.webPort || webPortManagement?.publicPort || 3000);
  const webContainerPort = Number(webPortManagement?.containerPort || webPortDisplay);
  const isDockerWebPort = !!webPortManagement?.docker;
  const webPortChangeDisabled = !settings?.webPortManagement?.enabled || updateWebPortMutation.isPending;
  const publicHostMonitorNormalizedPath = normalizePublicHostMonitorPathInput(publicHostMonitorPath) || "dev";
  const publicHostMonitorUrl = useMemo(() => {
    const base = (settings?.panelPublicUrl || (typeof window !== "undefined" ? window.location.origin : "")).replace(/\/+$/, "");
    return base ? `${base}/${publicHostMonitorNormalizedPath}` : `/${publicHostMonitorNormalizedPath}`;
  }, [publicHostMonitorNormalizedPath, settings?.panelPublicUrl]);

  const handleSavePanelUrl = () => {
    const v = panelUrlInput.trim();
    if (v && !/^https?:\/\//i.test(v)) {
      toast.error(translateText("面板公开地址必须以 http:// 或 https:// 开头"));
      return;
    }
    saveSystemSettings("panelUrl", { panelPublicUrl: v });
  };

  const handleSaveLookingGlass = () => {
    saveSystemSettings("networkTest", { lookingGlassUserEnabled }, {
      onSuccess: () => utils.system.publicInfo.invalidate(),
    });
  };

  const openWebPortConfirm = () => {
    if (!settings?.webPortManagement?.enabled) {
      toast.info(isDockerWebPort ? translateText("Docker 部署的访问端口由宿主机端口映射管理，请在部署配置中修改。") : translateText("当前环境不支持在后台修改 Web 端口。"));
      return;
    }
    const port = Math.floor(Number(webPortInput));
    if (!isValidWebPort(webPortInput)) {
      toast.error(translateText("端口必须是 1-65535 的数字"));
      return;
    }
    if (port === webPortDisplay) {
      toast.info(translateText("端口未变化"));
      return;
    }
    setShowWebPortConfirm(true);
  };

  const confirmWebPortChange = () => {
    if (!isValidWebPort(webPortInput)) {
      toast.error(translateText("端口必须是 1-65535 的数字"));
      return;
    }
    updateWebPortMutation.mutate({ port: Math.floor(Number(webPortInput)), confirmed: true });
  };

  const openPanelSslConfirm = () => {
    if (panelSslEnabled && (!panelSslCertPath.trim() || !panelSslKeyPath.trim())) {
      toast.error(translateText("开启面板 SSL 需要填写证书文件和私钥文件路径"));
      return;
    }
    setShowPanelSslConfirm(true);
  };

  const confirmPanelSslChange = () => {
    if (panelSslEnabled && (!panelSslCertPath.trim() || !panelSslKeyPath.trim())) {
      toast.error(translateText("开启面板 SSL 需要填写证书文件和私钥文件路径"));
      return;
    }
    updatePanelSslMutation.mutate({
      enabled: panelSslEnabled,
      certPath: panelSslCertPath.trim(),
      keyPath: panelSslKeyPath.trim(),
      confirmed: true,
    });
  };

  const validatePanelSslDraft = () => {
    if (!panelSslEnabled) return true;
    if (panelSslMode === "path") {
      if (!panelSslCertPath.trim() || !panelSslKeyPath.trim()) {
        toast.error(translateText("开启面板 SSL 需要填写证书文件和私钥文件路径"));
        return false;
      }
      return true;
    }
    if (!/-----BEGIN CERTIFICATE-----[\s\S]+-----END CERTIFICATE-----/.test(panelSslCertPem.trim())) {
      toast.error(translateText("证书内容不是有效的 PEM 证书"));
      return false;
    }
    if (!/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]+-----END [A-Z ]*PRIVATE KEY-----/.test(panelSslKeyPem.trim())) {
      toast.error(translateText("私钥内容不是有效的 PEM 私钥"));
      return false;
    }
    return true;
  };

  const openPanelSslConfirmV2 = () => {
    if (!validatePanelSslDraft()) return;
    setShowPanelSslConfirm(true);
  };

  const confirmPanelSslChangeV2 = () => {
    if (!validatePanelSslDraft()) return;
    updatePanelSslMutation.mutate({
      enabled: panelSslEnabled,
      mode: panelSslMode,
      certPath: panelSslCertPath.trim(),
      keyPath: panelSslKeyPath.trim(),
      certPem: panelSslCertPem.trim(),
      keyPem: panelSslKeyPem.trim(),
      confirmed: true,
    });
  };

  const handleGeneratePanelSelfSigned = () => {
    const hosts = [panelUrlInput].filter(Boolean);
    generatePanelSelfSignedMutation.mutate({ hosts, days: 825 });
  };

  const handleSaveRegistration = () => {
    saveSystemSettings("registration", { registrationEnabled });
  };

  const handleSaveAuthCaptcha = () => {
    saveSystemSettings("authCaptcha", { authCaptchaEnabled, authCaptchaProvider }, {
      onSuccess: () => {
        void utils.auth.emailConfig.invalidate();
        void utils.auth.needsCaptcha.invalidate();
        void utils.system.publicInfo.invalidate();
      },
    });
  };

  const handleSaveTwoFactor = () => {
    saveSystemSettings("twoFactor", { twoFactorEnabled });
  };

  const handleSaveDdns = () => {
    const huaweicloudEndpoint = normalizeConfigUrl(ddnsHuaweiCloudEndpoint);
    const aliyunEndpoint = normalizeConfigUrl(ddnsAliyunEndpoint);
    if (huaweicloudEndpoint && !/^https?:\/\//i.test(huaweicloudEndpoint)) {
      toast.error(translateText("华为云 Endpoint 需要以 http:// 或 https:// 开头"));
      return;
    }
    if (aliyunEndpoint && !/^https?:\/\//i.test(aliyunEndpoint)) {
      toast.error(translateText("阿里云 Endpoint 需要以 http:// 或 https:// 开头"));
      return;
    }
    const ttl = normalizeTtl(ddnsTtl, Number(settings?.ddns?.ttl || 600));
    saveSystemSettings("ddns", {
      ddns: {
        enabled: ddnsEnabled,
        provider: ddnsProvider,
        ttl,
        cloudflareZoneId: "",
        cloudflareApiToken: ddnsCloudflareApiToken.trim() || undefined,
        huaweicloudAccessKeyId: ddnsHuaweiCloudAccessKeyId,
        huaweicloudSecretKey: ddnsHuaweiCloudSecretKey.trim() || undefined,
        huaweicloudRegion: ddnsHuaweiCloudRegion,
        huaweicloudEndpoint,
        huaweicloudZoneId: ddnsHuaweiCloudZoneId,
        huaweicloudTtl: ttl,
        huaweicloudLine: ddnsHuaweiCloudLine,
        aliyunAccessKeyId: ddnsAliyunAccessKeyId,
        aliyunAccessKeySecret: ddnsAliyunAccessKeySecret.trim() || undefined,
        aliyunDomainName: ddnsAliyunDomainName,
        aliyunEndpoint,
        aliyunTtl: ttl,
        aliyunLine: ddnsAliyunLine,
        tencentcloudSecretId: ddnsTencentCloudSecretId,
        tencentcloudSecretKey: ddnsTencentCloudSecretKey.trim() || undefined,
        tencentcloudDomainName: ddnsTencentCloudDomainName,
        tencentcloudTtl: ttl,
        tencentcloudRecordLine: ddnsTencentCloudRecordLine,
        tencentcloudRecordLineId: ddnsTencentCloudRecordLineId,
        webhookUrl: ddnsWebhookUrl,
        webhookMethod: ddnsWebhookMethod,
        webhookHeaders: ddnsWebhookHeaders,
      },
    }, {
      onSuccess: () => {
        setDdnsCloudflareApiToken("");
        setDdnsHuaweiCloudSecretKey("");
        setDdnsAliyunAccessKeySecret("");
        setDdnsTencentCloudSecretKey("");
      },
    });
  };

  const handleSavePublicHostMonitor = () => {
    const path = normalizePublicHostMonitorPathInput(publicHostMonitorPath) || "dev";
    if (!/^[a-z0-9][a-z0-9_-]{0,63}$/.test(path)) {
      toast.error(translateText("主机监控面板路径只能包含小写字母、数字、短横线或下划线，且不能超过 64 个字符"));
      return;
    }
    saveSystemSettings("hostMonitor", {
      publicHostMonitor: {
        enabled: publicHostMonitorEnabled,
        path,
        title: publicHostMonitorTitle.trim(),
      },
    }, {
      onSuccess: () => {
        setPublicHostMonitorPath(path);
        setPublicHostMonitorTitle(publicHostMonitorTitle.trim());
        utils.system.getSettings.invalidate();
        utils.system.publicInfo.invalidate();
      },
    });
  };

  const handleSaveSessionPolicy = () => {
    saveSystemSettings("sessionPolicy", { allowMultiDeviceLogin });
  };

  const resetForwardProtocolDraft = () => {
    setForwardProtocols(normalizeForwardProtocolSettings(settings?.forwardProtocols));
  };

  const openForwardProtocolDialog = () => {
    resetForwardProtocolDraft();
    setShowForwardProtocolDialog(true);
  };

  const closeForwardProtocolDialog = () => {
    resetForwardProtocolDraft();
    setShowForwardProtocolDialog(false);
  };

  const handleSaveForwardProtocols = () => {
    saveSystemSettings(
      "forwardProtocols",
      { forwardProtocols },
      { onSuccess: () => setShowForwardProtocolDialog(false) },
    );
  };

  const resetSidebarMenuDraft = () => {
    setSidebarMenu(normalizeSidebarMenuSettings({
      ...settings?.sidebarMenu,
      plugins: settings?.pluginsEnabled === true,
    }));
  };

  const openSidebarMenuDialog = () => {
    resetSidebarMenuDraft();
    setShowSidebarMenuDialog(true);
  };

  const closeSidebarMenuDialog = () => {
    resetSidebarMenuDraft();
    setShowSidebarMenuDialog(false);
  };

  const handleSaveSidebarMenu = () => {
    const nextSidebarMenu = normalizeSidebarMenuSettings(sidebarMenu);
    saveSystemSettings(
      "sidebarMenu",
      { sidebarMenu: nextSidebarMenu, pluginsEnabled: nextSidebarMenu.plugins },
      {
        onSuccess: () => {
          setShowSidebarMenuDialog(false);
          utils.system.getSettings.invalidate();
          utils.system.publicInfo.invalidate();
        },
      },
    );
  };

  const setForwardProtocolEnabled = (key: keyof ForwardProtocolSettings, enabled: boolean) => {
    setForwardProtocols((prev) => ({ ...prev, [key]: enabled }));
  };

  const setSidebarMenuEnabled = (key: SidebarMenuKey, enabled: boolean) => {
    setSidebarMenu((prev) => ({ ...prev, [key]: enabled }));
  };

  const directProtocolEnabledCount = directForwardProtocolKeys.filter((key) => forwardProtocols[key]).length;
  const tunnelProtocolEnabledCount = tunnelForwardProtocolKeys.filter((key) => forwardProtocols[key]).length;
  const totalProtocolEnabledCount = directProtocolEnabledCount + tunnelProtocolEnabledCount;
  const totalProtocolCount = directForwardProtocolKeys.length + tunnelForwardProtocolKeys.length;
  const sidebarMenuEnabledCount = SIDEBAR_MENU_KEYS.filter((key) => sidebarMenu[key]).length;
  const panelSslSourceLabel = panelSslMode === "pem" ? translateText("粘贴 PEM 内容") : translateText("服务器文件路径");
  const panelSslPathActive = panelSslMode === "path";
  const panelSslPemActive = panelSslMode === "pem";
  const panelSslPathConfigured = !!panelSslCertPath.trim() && !!panelSslKeyPath.trim();
  const panelSslPemConfigured = !!panelSslCertPem.trim() && !!panelSslKeyPem.trim();

  if (isLoading) {
    return (
      <DataSectionLoading label={translateText("正在加载系统设置")} minHeight="min-h-[220px]" />
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="border-border/40 bg-card/60 backdrop-blur-md">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Wifi className="h-4 w-4 text-primary" />{translateText("网络测试")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-medium">{translateText("普通用户可见网络测试")}</p>
                <p className="text-xs text-muted-foreground">{translateText("关闭后侧边栏入口和接口都会对普通用户禁用。")}</p>
              </div>
              <Switch className="shrink-0" checked={lookingGlassUserEnabled} onCheckedChange={setLookingGlassUserEnabled} />
            </div>
            <Button onClick={handleSaveLookingGlass} disabled={isSavingSetting("networkTest")}>{translateText("保存")}</Button>
          </CardContent>
        </Card>
        <Card className="border-border/40 bg-card/60 backdrop-blur-md">
          <CardHeader className="responsive-actions space-y-0 gap-3 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between">
            <div className="min-w-0 space-y-1.5 sm:flex-1 sm:basis-40">
              <CardTitle className="flex items-center gap-2 text-base">
                <ShieldCheck className="h-4 w-4 text-primary" />{translateText("转发协议总开关")}</CardTitle>
            </div>
            <Button variant="outline" className="w-full gap-2 sm:w-auto" onClick={openForwardProtocolDialog}>
              <Settings2 className="h-4 w-4" />{translateText("管理协议开关")}</Button>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-lg border border-border/40 bg-muted/20 p-3">
                <p className="text-xs text-muted-foreground">{translateText("全部协议")}</p>
                <p className="mt-1 text-lg font-semibold">{totalProtocolEnabledCount} / {totalProtocolCount}</p>
              </div>
              <div className="rounded-lg border border-border/40 bg-muted/20 p-3">
                <p className="text-xs text-muted-foreground">{translateText("端口转发")}</p>
                <p className="mt-1 text-lg font-semibold">{directProtocolEnabledCount} / {directForwardProtocolKeys.length}</p>
              </div>
              <div className="rounded-lg border border-border/40 bg-muted/20 p-3">
                <p className="text-xs text-muted-foreground">{translateText("隧道协议")}</p>
                <p className="mt-1 text-lg font-semibold">{tunnelProtocolEnabledCount} / {tunnelForwardProtocolKeys.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        {/* 面板公开访问地址 */}
        <Card className="border-border/40 bg-card/60 backdrop-blur-md">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Globe className="h-4 w-4 text-primary" />{translateText("面板公开访问地址")}</CardTitle>
            <CardDescription>{translateText("Agent 安装和回调使用此地址。")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input
                placeholder={translateText("例如：https://panel.example.com 或 http://1.2.3.4:3000")}
                value={panelUrlInput}
                onChange={(e) => setPanelUrlInput(e.target.value)}
                className="flex-1"
              />
              <Button
                onClick={handleSavePanelUrl}
                disabled={isSavingSetting("panelUrl")}
              >{translateText("保存")}</Button>
            </div>
            <p className="text-xs text-muted-foreground">{translateText("留空使用当前访问地址。需以 http:// 或 https:// 开头。")}</p>
            <p className="text-xs leading-relaxed text-amber-600 dark:text-amber-300">{translateText("反向代理或 Docker 部署请填写外部可访问的面板地址，否则 Agent 可能无法回连。")}</p>
          </CardContent>
        </Card>

        <Card className="border-border/40 bg-card/60 backdrop-blur-md">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Wifi className="h-4 w-4 text-primary" />{translateText("Web 服务监听端口")}</CardTitle>
            <CardDescription>
              {isDockerWebPort ? translateText("Docker 部署的宿主机访问端口由端口映射管理，容器内固定监听 3000。") : translateText("修改本地部署面板的 Web 访问端口。")}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input
                type="number"
                inputMode="numeric"
                min={1}
                max={65535}
                value={webPortInput}
                onChange={(e) => setWebPortInput(e.target.value.replace(/\D/g, "").slice(0, 5))}
                disabled={!settings?.webPortManagement?.enabled}
                className="flex-1"
              />
              <Button
                onClick={openWebPortConfirm}
                disabled={webPortChangeDisabled}
                variant={isDockerWebPort ? "outline" : "default"}
              >
                {isDockerWebPort ? translateText("不可修改") : translateText("修改端口")}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              {isDockerWebPort
                ? translateText("宿主机端口：{0} → 容器端口：{1}。", [webPortDisplay, webContainerPort])
                : translateText("当前监听端口：{0}。修改后服务会重启，请使用新端口访问后台。", [webPortDisplay])}
            </p>
            {!settings?.webPortManagement?.enabled && (
              <Alert>
                <AlertTriangle className="h-4 w-4" />
                <AlertTitle>{isDockerWebPort ? translateText("Docker 部署端口由映射管理") : translateText("当前环境不支持后台修改端口")}</AlertTitle>
                <AlertDescription>
                  {isDockerWebPort
                    ? translateText("请在部署配置中修改宿主机端口映射。")
                    : translateText("请在服务环境变量或启动脚本中修改监听端口。")}
                </AlertDescription>
              </Alert>
            )}
          </CardContent>
        </Card>

        <Card className="border-border/40 bg-card/60 backdrop-blur-md xl:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Lock className="h-4 w-4 text-primary" />{translateText("面板 SSL 访问")}</CardTitle>
            <CardDescription>{translateText("在当前端口启用 HTTPS。")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between gap-3 rounded-lg border border-border/40 bg-muted/20 p-3">
              <div className="min-w-0">
                <p className="text-sm font-medium">{translateText("启用 HTTPS")}</p>
                <p className="text-xs text-muted-foreground">{translateText("当前协议：")}{settings?.panelSsl?.activeProtocol === "https" ? "HTTPS" : "HTTP"}{translateText("，端口：")}{webPortDisplay}
                </p>
              </div>
              <Switch className="shrink-0" checked={panelSslEnabled} onCheckedChange={setPanelSslEnabled} />
            </div>
            <div className="flex flex-col gap-2 rounded-lg border border-primary/20 bg-primary/5 p-3 text-sm sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <div className="min-w-0">
                  <p className="font-medium">{translateText("当前证书来源：")}{panelSslSourceLabel}</p>
                  <p className="text-xs text-muted-foreground">{translateText("仅使用当前选中的证书来源。")}</p>
                </div>
              </div>
              <Badge variant="outline" className="w-fit shrink-0 border-primary/30 bg-background/70 text-primary">
                {panelSslEnabled ? translateText("HTTPS 将按此来源启动") : translateText("启用后按此来源启动")}
              </Badge>
            </div>
            <div className="grid gap-4 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
              <div className={`space-y-3 rounded-lg border p-3 transition-colors ${panelSslPathActive ? "border-primary/40 bg-primary/5 shadow-sm" : "border-border/40 bg-muted/10 opacity-80"}`}>
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-medium">{translateText("服务器文件路径")}</p>
                      <Badge variant={panelSslPathActive ? "default" : "outline"} className="text-[11px]">
                        {panelSslPathActive ? translateText("当前使用") : panelSslPathConfigured ? translateText("已保存备用") : translateText("未配置")}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">{translateText("读取服务器上的证书和私钥文件。")}</p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant={panelSslPathActive ? "default" : "outline"}
                    onClick={() => setPanelSslMode("path")}
                    disabled={panelSslPathActive}
                  >
                    {panelSslPathActive ? translateText("正在使用") : translateText("使用此来源")}
                  </Button>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="panel-ssl-cert-path">{translateText("证书文件路径")}</Label>
                <Input
                  id="panel-ssl-cert-path"
                  value={panelSslCertPath}
                  onChange={(e) => setPanelSslCertPath(e.target.value)}
                  placeholder="/data/certs/fullchain.pem"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="panel-ssl-key-path">{translateText("私钥文件路径")}</Label>
                <Input
                  id="panel-ssl-key-path"
                  value={panelSslKeyPath}
                  onChange={(e) => setPanelSslKeyPath(e.target.value)}
                  placeholder="/data/certs/privkey.pem"
                />
              </div>
                </div>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setPanelSslMode("path");
                  handleGeneratePanelSelfSigned();
                }}
                disabled={generatePanelSelfSignedMutation.isPending}
              >
                {generatePanelSelfSignedMutation.isPending ? translateText("生成中...") : translateText("生成自签证书")}
              </Button>
              </div>

              <div className={`space-y-3 rounded-lg border p-3 transition-colors ${panelSslPemActive ? "border-primary/40 bg-primary/5 shadow-sm" : "border-border/40 bg-muted/10 opacity-80"}`}>
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-medium">{translateText("粘贴 PEM 内容")}</p>
                      <Badge variant={panelSslPemActive ? "default" : "outline"} className="text-[11px]">
                        {panelSslPemActive ? translateText("当前使用") : panelSslPemConfigured ? translateText("已保存备用") : translateText("未配置")}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">{translateText("直接保存证书和私钥 PEM 内容。")}</p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant={panelSslPemActive ? "default" : "outline"}
                    onClick={() => setPanelSslMode("pem")}
                    disabled={panelSslPemActive}
                  >
                    {panelSslPemActive ? translateText("正在使用") : translateText("使用此来源")}
                  </Button>
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="panel-ssl-cert-pem">{translateText("证书 PEM")}</Label>
                  <Textarea
                    id="panel-ssl-cert-pem"
                    value={panelSslCertPem}
                    onChange={(e) => setPanelSslCertPem(e.target.value)}
                    placeholder="-----BEGIN CERTIFICATE-----"
                    className="min-h-44 resize-y font-mono text-xs leading-5"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="panel-ssl-key-pem">{translateText("私钥 PEM")}</Label>
                  <Textarea
                    id="panel-ssl-key-pem"
                    value={panelSslKeyPem}
                    onChange={(e) => setPanelSslKeyPem(e.target.value)}
                    placeholder="-----BEGIN PRIVATE KEY-----"
                    className="min-h-44 resize-y font-mono text-xs leading-5"
                  />
                </div>
                </div>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">{translateText("默认关闭。保存时会校验证书和私钥，配置生效需要重启面板；端口不变。")}</p>
            <div className="flex justify-end">
              <Button onClick={openPanelSslConfirmV2} disabled={updatePanelSslMutation.isPending || generatePanelSelfSignedMutation.isPending}>{translateText("保存 SSL 配置")}</Button>
            </div>
          </CardContent>
        </Card>
      </div>

      <Dialog open={showWebPortConfirm} onOpenChange={setShowWebPortConfirm}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-500" />{translateText("确认修改 Web 端口")}</DialogTitle>
            <DialogDescription>{translateText("即将把 Web 服务监听端口修改为 ")}{webPortInput || "-"}{translateText("，确认后服务会重启。")}</DialogDescription>
          </DialogHeader>
          <Alert>
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle>{translateText("请先确认安全组和防火墙已放行新端口")}</AlertTitle>
            <AlertDescription>{translateText("如果新端口未放行，服务重启后可能无法通过浏览器访问后台。")}</AlertDescription>
          </Alert>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowWebPortConfirm(false)} disabled={updateWebPortMutation.isPending}>{translateText("取消")}</Button>
            <Button onClick={confirmWebPortChange} disabled={webPortCountdown > 0 || updateWebPortMutation.isPending}>
              {webPortCountdown > 0 ? translateText("确认修改（{0}s）", [webPortCountdown]) : translateText("确认并重启")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showPanelSslConfirm} onOpenChange={setShowPanelSslConfirm}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-500" />{translateText("确认修改面板 SSL")}</DialogTitle>
            <DialogDescription>{translateText("确认后面板会重启，当前端口 ")}{webPortDisplay}{translateText(" 将切换为 ")}{panelSslEnabled ? "HTTPS" : "HTTP"}{translateText(" 访问。")}</DialogDescription>
          </DialogHeader>
          <Alert>
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle>{translateText("请确认访问地址和证书文件已准备好")}</AlertTitle>
            <AlertDescription>{translateText("开启 SSL 后请使用 https:// 访问当前端口；关闭后请改回 http:// 访问当前端口。")}</AlertDescription>
          </Alert>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowPanelSslConfirm(false)} disabled={updatePanelSslMutation.isPending}>{translateText("取消")}</Button>
            <Button onClick={confirmPanelSslChangeV2} disabled={panelSslCountdown > 0 || updatePanelSslMutation.isPending}>
              {panelSslCountdown > 0 ? translateText("确认修改（{0}s）", [panelSslCountdown]) : translateText("确认并重启")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Card className="border-border/40 bg-card/60 backdrop-blur-md">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Shield className="h-4 w-4 shrink-0 text-primary" />{translateText("登录/注册人机验证")}
          </CardTitle>
          <CardDescription>{translateText("默认开启，由管理员统一选择验证方式。")}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <AuthCaptchaSettingsFields enabled={authCaptchaEnabled} provider={authCaptchaProvider} onEnabledChange={setAuthCaptchaEnabled} onProviderChange={setAuthCaptchaProvider} />
          <div className="flex justify-end">
            <Button onClick={handleSaveAuthCaptcha} disabled={isSavingSetting("authCaptcha")}>{translateText("保存人机验证设置")}</Button>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card className="border-border/40 bg-card/60 backdrop-blur-md">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <UserPlus className="h-4 w-4 text-primary" />{translateText("用户注册")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between gap-3 rounded-lg border border-border/40 bg-muted/20 p-3">
              <div>
                <p className="text-sm font-medium">{translateText("开放注册")}</p>
                <p className="text-xs text-muted-foreground">{translateText("关闭后仅管理员可添加用户。")}</p>
              </div>
              <Switch checked={registrationEnabled} onCheckedChange={setRegistrationEnabled} />
            </div>
            <div className="flex justify-end">
              <Button onClick={handleSaveRegistration} disabled={isSavingSetting("registration")}>{translateText("保存注册设置")}</Button>
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/40 bg-card/60 backdrop-blur-md">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Shield className="h-4 w-4 text-primary" />{translateText("双重验证")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between gap-3 rounded-lg border border-border/40 bg-muted/20 p-3">
              <div>
                <p className="text-sm font-medium">{translateText("启用 2FA 软件支持")}</p>
                <p className="text-xs text-muted-foreground">{translateText("关闭后隐藏绑定入口。")}</p>
              </div>
              <Switch checked={twoFactorEnabled} onCheckedChange={setTwoFactorEnabled} />
            </div>
            <div className="flex justify-end">
              <Button onClick={handleSaveTwoFactor} disabled={isSavingSetting("twoFactor")}>{translateText("保存双重验证设置")}</Button>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="border-border/40 bg-card/60 backdrop-blur-md">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Cloud className="h-4 w-4 text-primary" />{translateText("DDNS 服务商")}</CardTitle>
          <CardDescription>{translateText("转发组切换时同步更新域名。")}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 lg:grid-cols-2">
            <div className="flex items-center justify-between gap-3 rounded-lg border border-border/40 bg-muted/20 p-3">
              <div className="min-w-0">
                <p className="text-sm font-medium">{translateText("启用 DDNS")}</p>
                <p className="text-xs text-muted-foreground">{translateText("关闭后不更新域名。")}</p>
              </div>
              <Switch className="shrink-0" checked={ddnsEnabled} onCheckedChange={setDdnsEnabled} />
            </div>
            <div className="flex flex-col gap-3 rounded-lg border border-border/40 bg-muted/20 p-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="text-sm font-medium">{translateText("服务商")}</p>
                <p className="text-xs text-muted-foreground">{translateText("选择用于同步域名的 DDNS 服务。")}</p>
              </div>
              <div className="flex w-full flex-col gap-2 sm:w-auto sm:min-w-56">
                <Select value={ddnsProvider} onValueChange={(v) => setDdnsProvider(v as any)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="disabled">{translateText("不使用")}</SelectItem>
                    <SelectItem value="cloudflare">Cloudflare</SelectItem>
                    <SelectItem value="huaweicloud">{translateText("华为云 DNS")}</SelectItem>
                    <SelectItem value="aliyun">{translateText("阿里云 DNS")}</SelectItem>
                    <SelectItem value="tencentcloud">{translateText("腾讯云 DNSPod")}</SelectItem>
                    <SelectItem value="webhook">{translateText("自定义 Webhook")}</SelectItem>
                  </SelectContent>
                </Select>
                <Button type="button" variant="outline" size="sm" className="justify-center gap-2" asChild>
                  <a href={ddnsProviderGuideUrl(ddnsProvider)} target="_blank" rel="noreferrer">
                    <ExternalLink className="h-3.5 w-3.5" />{translateText("查看配置教程")}</a>
                </Button>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <Label>TTL</Label>
            <Input
              value={ddnsTtl}
              onChange={(e) => setDdnsTtl(e.target.value.replace(/\D/g, "").slice(0, 5))}
              placeholder="600"
              inputMode="numeric"
            />
            <p className="text-xs text-muted-foreground">{translateText("TTL 范围为 60–86400 秒。Cloudflare 代理记录使用自动 TTL，其他记录以服务商允许的最小值为准。已有缓存可能在原 TTL 到期后才更新。")}</p>
          </div>

          {ddnsProvider === "cloudflare" && (
            <div className="space-y-2">
              <div className="space-y-2">
                <Label>API Token</Label>
                <Input
                  value={ddnsCloudflareApiToken}
                  onChange={(e) => setDdnsCloudflareApiToken(e.target.value)}
                  placeholder={settings?.ddns?.cloudflareTokenMasked || translateText("需要 Zone:Read + DNS:Edit 权限")}
                  type="password"
                />
                <p className="text-xs text-muted-foreground">{translateText("自动识别 Zone；Token 留空时保留原值。")}</p>
              </div>
            </div>
          )}

          {ddnsProvider === "huaweicloud" && (
            <div className="space-y-3">
              <div className="grid gap-3 lg:grid-cols-2">
                <div className="space-y-2">
                  <Label>Access Key ID</Label>
                  <Input value={ddnsHuaweiCloudAccessKeyId} onChange={(e) => setDdnsHuaweiCloudAccessKeyId(e.target.value)} placeholder={translateText("华为云 AK")} />
                </div>
                <div className="space-y-2">
                  <Label>Secret Access Key</Label>
                  <Input
                    value={ddnsHuaweiCloudSecretKey}
                    onChange={(e) => setDdnsHuaweiCloudSecretKey(e.target.value)}
                    placeholder={settings?.ddns?.huaweicloudSecretKeyMasked || translateText("留空保留已保存密钥")}
                    type="password"
                  />
                </div>
              </div>
              <div className="grid gap-3 lg:grid-cols-2">
                <div className="space-y-2">
                  <Label>{translateText("公网 Zone ID")}</Label>
                  <Input value={ddnsHuaweiCloudZoneId} onChange={(e) => setDdnsHuaweiCloudZoneId(e.target.value)} placeholder={translateText("公网域名 Zone ID")} />
                </div>
                <div className="space-y-2">
                  <Label>{translateText("区域")}</Label>
                  <Input value={ddnsHuaweiCloudRegion} onChange={(e) => setDdnsHuaweiCloudRegion(e.target.value)} placeholder="cn-north-4" />
                </div>
              </div>
              <div className="grid gap-3 lg:grid-cols-2">
                <div className="space-y-2">
                  <Label>{translateText("默认线路")}</Label>
                  <Input value={ddnsHuaweiCloudLine} onChange={(e) => setDdnsHuaweiCloudLine(e.target.value)} placeholder="default_view" />
                </div>
                <div className="space-y-2">
                  <Label>Endpoint</Label>
                  <Input value={ddnsHuaweiCloudEndpoint} onChange={(e) => setDdnsHuaweiCloudEndpoint(e.target.value)} placeholder={translateText("留空使用区域默认 Endpoint")} />
                </div>
              </div>
            </div>
          )}

          {ddnsProvider === "aliyun" && (
            <div className="space-y-3">
              <div className="grid gap-3 lg:grid-cols-2">
                <div className="space-y-2">
                  <Label>AccessKey ID</Label>
                  <Input value={ddnsAliyunAccessKeyId} onChange={(e) => setDdnsAliyunAccessKeyId(e.target.value)} placeholder={translateText("阿里云 AccessKey ID")} />
                </div>
                <div className="space-y-2">
                  <Label>AccessKey Secret</Label>
                  <Input
                    value={ddnsAliyunAccessKeySecret}
                    onChange={(e) => setDdnsAliyunAccessKeySecret(e.target.value)}
                    placeholder={settings?.ddns?.aliyunAccessKeySecretMasked || translateText("留空保留已保存密钥")}
                    type="password"
                  />
                </div>
              </div>
              <div className="grid gap-3 lg:grid-cols-2">
                <div className="space-y-2">
                  <Label>{translateText("主域名")}</Label>
                  <Input value={ddnsAliyunDomainName} onChange={(e) => setDdnsAliyunDomainName(e.target.value)} placeholder="example.com" />
                </div>
                <div className="space-y-2">
                  <Label>Endpoint</Label>
                  <Input value={ddnsAliyunEndpoint} onChange={(e) => setDdnsAliyunEndpoint(e.target.value)} placeholder="https://alidns.aliyuncs.com" />
                </div>
              </div>
              <div className="grid gap-3 lg:grid-cols-2">
                <div className="space-y-2">
                  <Label>{translateText("默认线路")}</Label>
                  <Input value={ddnsAliyunLine} onChange={(e) => setDdnsAliyunLine(e.target.value)} placeholder="default" />
                </div>
              </div>
            </div>
          )}

          {ddnsProvider === "tencentcloud" && (
            <div className="space-y-3">
              <div className="grid gap-3 lg:grid-cols-2">
                <div className="space-y-2">
                  <Label>SecretId</Label>
                  <Input value={ddnsTencentCloudSecretId} onChange={(e) => setDdnsTencentCloudSecretId(e.target.value)} placeholder={translateText("腾讯云 SecretId")} />
                </div>
                <div className="space-y-2">
                  <Label>SecretKey</Label>
                  <Input
                    value={ddnsTencentCloudSecretKey}
                    onChange={(e) => setDdnsTencentCloudSecretKey(e.target.value)}
                    placeholder={settings?.ddns?.tencentcloudSecretKeyMasked || translateText("留空保留已保存密钥")}
                    type="password"
                  />
                </div>
              </div>
              <div className="grid gap-3 lg:grid-cols-2">
                <div className="space-y-2">
                  <Label>{translateText("主域名")}</Label>
                  <Input value={ddnsTencentCloudDomainName} onChange={(e) => setDdnsTencentCloudDomainName(e.target.value)} placeholder="example.com" />
                </div>
              </div>
              <div className="grid gap-3 lg:grid-cols-2">
                <div className="space-y-2">
                  <Label>{translateText("默认线路名称")}</Label>
                  <Input value={ddnsTencentCloudRecordLine} onChange={(e) => setDdnsTencentCloudRecordLine(e.target.value)} placeholder={translateText("默认")} />
                </div>
                <div className="space-y-2">
                  <Label>{translateText("默认线路 ID")}</Label>
                  <Input value={ddnsTencentCloudRecordLineId} onChange={(e) => setDdnsTencentCloudRecordLineId(e.target.value)} placeholder={translateText("可留空")} />
                </div>
              </div>
            </div>
          )}

          {ddnsProvider === "webhook" && (
            <div className="space-y-3">
              <div className="grid gap-3 lg:grid-cols-[160px_minmax(0,1fr)]">
                <div className="space-y-2">
                  <Label>{translateText("请求方法")}</Label>
                  <Select value={ddnsWebhookMethod} onValueChange={(v) => setDdnsWebhookMethod(v as any)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="POST">POST</SelectItem>
                      <SelectItem value="PUT">PUT</SelectItem>
                      <SelectItem value="GET">GET</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Webhook URL</Label>
                  <Input
                    value={ddnsWebhookUrl}
                    onChange={(e) => setDdnsWebhookUrl(e.target.value)}
                    placeholder="https://ddns.example.com/update?domain={{domain}}&value={{value}}"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label>{translateText("请求头")}</Label>
                <Textarea
                  value={ddnsWebhookHeaders}
                  onChange={(e) => setDdnsWebhookHeaders(e.target.value)}
                  placeholder='{"Authorization":"Bearer xxx"}'
                  className="min-h-20 font-mono text-xs"
                />
                <p className="text-xs text-muted-foreground">{translateText("支持 JSON 或每行一个 Header。")}</p>
              </div>
            </div>
          )}

          <div className="flex justify-end">
            <Button onClick={handleSaveDdns} disabled={isSavingSetting("ddns")}>
              {isSavingSetting("ddns") && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {isSavingSetting("ddns") ? translateText("保存中...") : translateText("保存 DDNS 配置")}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card className="border-border/40 bg-card/60 backdrop-blur-md">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Monitor className="h-4 w-4 text-primary" />{translateText("主机监控配置")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between gap-3 rounded-lg border border-border/40 bg-muted/20 p-3">
            <div className="min-w-0 space-y-1">
              <Label htmlFor="public-host-monitor-enabled" className="text-sm font-medium">{translateText("启用公开主机监控")}</Label>
              <p id="public-host-monitor-hint" className="text-xs text-muted-foreground">{translateText("开启后，访客可通过下方地址免登录访问监控页。")}</p>
            </div>
            <Switch id="public-host-monitor-enabled" aria-describedby="public-host-monitor-hint" className="shrink-0" checked={publicHostMonitorEnabled} onCheckedChange={setPublicHostMonitorEnabled} />
          </div>

          <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(260px,0.8fr)]">
            <div className="space-y-2 lg:col-span-2">
              <Label>{translateText("展示标题")}</Label>
              <Input
                value={publicHostMonitorTitle}
                onChange={(e) => setPublicHostMonitorTitle(e.target.value.slice(0, 80))}
                placeholder={translateText("留空默认使用站点标题 + 主机监控")}
                maxLength={80}
              />
            </div>
            <div className="space-y-2">
              <Label>{translateText("主机监控面板路径")}</Label>
              <Input
                value={publicHostMonitorPath}
                onChange={(e) => setPublicHostMonitorPath(e.target.value)}
                placeholder="dev"
              />
              <p className="text-xs text-muted-foreground">{translateText("支持字母、数字、短横线和下划线。")}</p>
            </div>
            <div className="space-y-2">
              <Label>{translateText("访问地址")}</Label>
              <div className="flex min-w-0 gap-2">
                <Input value={publicHostMonitorUrl} readOnly className="font-mono text-xs" />
                <Button type="button" variant="outline" size="icon" title={translateText("打开主机监控面板")} asChild>
                  <a href={publicHostMonitorUrl} target="_blank" rel="noreferrer">
                    <ExternalLink className="h-4 w-4" />
                  </a>
                </Button>
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <Button onClick={handleSavePublicHostMonitor} disabled={isSavingSetting("hostMonitor")}>
              {isSavingSetting("hostMonitor") && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {isSavingSetting("hostMonitor") ? translateText("保存中...") : translateText("保存主机监控配置")}
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card className="border-border/40 bg-card/60 backdrop-blur-md">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldCheck className="h-4 w-4 text-primary" />{translateText("登录会话配置")}</CardTitle>
            <CardDescription>{translateText("控制同一账户在多台设备上的后台访问策略。")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between gap-3 rounded-lg border border-border/40 bg-muted/20 p-3">
              <div className="min-w-0">
                <p className="text-sm font-medium">{translateText("允许多设备在线")}</p>
                <p className="text-xs text-muted-foreground">{translateText("关闭时后登录的设备会立即接管，正在使用的旧会话将退出；仅保留 Cookie 但未在使用的设备不会阻止新登录。")}</p>
              </div>
              <Switch className="shrink-0" checked={allowMultiDeviceLogin} onCheckedChange={setAllowMultiDeviceLogin} />
            </div>
            <div className="flex justify-end">
              <Button onClick={handleSaveSessionPolicy} disabled={isSavingSetting("sessionPolicy")}>
                {isSavingSetting("sessionPolicy") && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {isSavingSetting("sessionPolicy") ? translateText("保存中...") : translateText("保存登录会话配置")}
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/40 bg-card/60 backdrop-blur-md">
          <CardHeader className="responsive-actions space-y-0 gap-3 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between">
            <div className="min-w-0 space-y-1.5 sm:flex-1 sm:basis-40">
              <CardTitle className="flex items-center gap-2 text-base">
                <PanelLeft className="h-4 w-4 text-primary" />{translateText("左侧导航栏菜单展示设置")}</CardTitle>
            </div>
            <Button variant="outline" className="w-full gap-2 sm:w-auto" onClick={openSidebarMenuDialog}>
              <Settings2 className="h-4 w-4" />{translateText("管理菜单开关")}</Button>
          </CardHeader>
          <CardContent>
            <div className="rounded-lg border border-border/40 bg-muted/20 p-3">
              <p className="text-xs text-muted-foreground">{translateText("已开启菜单")}</p>
              <p className="mt-1 text-lg font-semibold">{sidebarMenuEnabledCount} / {SIDEBAR_MENU_KEYS.length}</p>
            </div>
          </CardContent>
        </Card>
      </div>


      <Dialog
        open={showForwardProtocolDialog}
        onOpenChange={(open) => {
          if (open) {
            openForwardProtocolDialog();
          } else {
            closeForwardProtocolDialog();
          }
        }}
      >
        <DialogContent className="flex max-h-[calc(100svh-1.5rem)] w-[calc(100vw-0.75rem)] max-w-[42rem] flex-col gap-3 overflow-hidden p-3 sm:max-h-[92svh] sm:w-full sm:max-w-3xl sm:p-6">
          <DialogHeader className="shrink-0 pr-8">
            <DialogTitle className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-primary" />{translateText("转发协议总开关")}</DialogTitle>
            <DialogDescription>{translateText("开启或关闭可用协议。")}</DialogDescription>
          </DialogHeader>
          <div className="-mx-1 min-h-0 overflow-y-auto overscroll-contain px-1 pb-1">
            <div className="grid gap-3 min-[360px]:grid-cols-2">
              <div className="space-y-2 rounded-lg border border-border/40 bg-muted/20 p-3">
                <div>
                  <p className="text-sm font-medium">{translateText("端口转发")}</p>
                  <p className="text-xs text-muted-foreground">{translateText("端口转发工具开关。")}</p>
                </div>
                <div className="flex flex-col gap-2">
                  {directForwardProtocolKeys.map((key) => (
                    <div
                      key={key}
                      className="flex min-h-10 items-center justify-between gap-2 rounded-md border border-border/40 bg-background/60 px-3 py-2"
                    >
                      <span className="min-w-0 truncate text-sm">{FORWARD_PROTOCOL_LABELS[key]}</span>
                      <Switch className="shrink-0" checked={forwardProtocols[key]} onCheckedChange={(checked) => setForwardProtocolEnabled(key, checked)} />
                    </div>
                  ))}
                </div>
              </div>
              <div className="space-y-2 rounded-lg border border-border/40 bg-muted/20 p-3">
                <div>
                  <p className="text-sm font-medium">{translateText("隧道协议")}</p>
                  <p className="text-xs text-muted-foreground">{translateText("隧道模式开关。")}</p>
                </div>
                <div className="flex flex-col gap-2">
                  {tunnelForwardProtocolKeys.map((key) => (
                    <div
                      key={key}
                      className="flex min-h-10 items-center justify-between gap-2 rounded-md border border-border/40 bg-background/60 px-3 py-2"
                    >
                      <span className="min-w-0 truncate text-sm">{FORWARD_PROTOCOL_LABELS[key]}</span>
                      <Switch className="shrink-0" checked={forwardProtocols[key]} onCheckedChange={(checked) => setForwardProtocolEnabled(key, checked)} />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
          <DialogFooter className="shrink-0 gap-2 border-t border-border/40 pt-3 sm:border-0 sm:pt-0">
            <Button variant="outline" onClick={closeForwardProtocolDialog}>{translateText("取消")}</Button>
            <Button onClick={handleSaveForwardProtocols} disabled={isSavingSetting("forwardProtocols")}>{translateText("保存协议开关")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={showSidebarMenuDialog}
        onOpenChange={(open) => {
          if (open) {
            openSidebarMenuDialog();
          } else {
            closeSidebarMenuDialog();
          }
        }}
      >
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <PanelLeft className="h-5 w-5 text-primary" />{translateText("左侧导航栏菜单展示设置")}</DialogTitle>
            <DialogDescription>{translateText("关闭后对应入口不再显示在左侧导航栏中，插件入口也在这里统一控制。")}</DialogDescription>
          </DialogHeader>
          <div className="grid min-w-0 grid-cols-2 gap-2 [&>*]:min-w-0">
            {SIDEBAR_MENU_KEYS.map((key) => (
              <div
                key={key}
                className="flex items-center justify-between gap-3 rounded-md border border-border/40 bg-background/60 px-3 py-2"
              >
                <div className="min-w-0">
                  <span className="text-sm">{translateText(getSidebarMenuLabel(key, true))}</span>
                </div>
                <Switch className="shrink-0" aria-label={translateText(getSidebarMenuLabel(key, true))} checked={sidebarMenu[key]} onCheckedChange={(checked) => setSidebarMenuEnabled(key, checked)} />
              </div>
            ))}
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={closeSidebarMenuDialog}>{translateText("取消")}</Button>
            <Button onClick={handleSaveSidebarMenu} disabled={isSavingSetting("sidebarMenu")}>
              {isSavingSetting("sidebarMenu") && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {isSavingSetting("sidebarMenu") ? translateText("保存中...") : translateText("保存菜单开关")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <GoogleLoginSettingsCard />

      <Card className="border-border/40 bg-card/60 backdrop-blur-md">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Settings2 className="h-4 w-4 text-primary" />MiMiX
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <a
            href={mimixSourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-w-0 items-center gap-3 rounded-lg border border-border/40 p-3 transition-colors hover:bg-accent/40"
          >
            <Github className="h-4 w-4 shrink-0 text-primary" />
            <span className="text-sm font-medium">{translateText("MiMiX 源码与许可")}</span>
            <ExternalLink className="ml-auto h-4 w-4 shrink-0 text-muted-foreground" />
          </a>
          <div className="flex items-center justify-between text-xs text-muted-foreground pt-2">
            <span>{translateText("当前版本")}</span>
            <code className="font-mono">MiMiX v{settings?.version}</code>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default function Settings() {
  return (
    <DashboardLayout>
      <SettingsContent />
    </DashboardLayout>
  );
}
