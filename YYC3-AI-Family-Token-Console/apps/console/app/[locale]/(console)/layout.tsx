/*
 * ============================================================
 * YYC3 AI Family — 人从众曌众从人
 * @Module : app/[locale]/(console)/layout — 控制台门禁 + 全局壳
 * @Family : 🛡️ 智云·守护 · 🧠 元启·天枢
 * ============================================================
 * (console) 路由组不改 URL。此布局承担两件事：
 * 1. 门禁：无 API Key（sessionStorage/localStorage）→ 重定向回首页接入
 * 2. 壳：挂载 AppShell（侧边栏导航）
 */
import { AppShell } from "@/components/console/AppShell";
import { ClientGate } from "@/components/console/ClientGate";

export default function ConsoleLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // RSC 读不到 sessionStorage —— 门禁由 ClientGate 客户端执行；
  // 服务端仅渲染壳层，避免水合后整页白屏。
  return (
    <AppShell>
      <ClientGate>{children}</ClientGate>
    </AppShell>
  );
}
