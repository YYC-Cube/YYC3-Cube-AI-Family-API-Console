/*
 * ============================================================
 * YYC3 AI Family — 人从众曌众从人
 * @Module : components/console/ClientGate — 客户端门禁
 * @Family : 🛡️ 智云·守护
 * ============================================================
 * 「门不开则万法不侵，钥不实则寸步难行」
 * 无 Key → 守护请你回到首页出示密钥；有 Key → 放行。
 */
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export function ClientGate({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  // null = 检查中（SSR 水合前不闪烁）
  const [authed, setAuthed] = useState<boolean | null>(null);

  useEffect(() => {
    const key =
      sessionStorage.getItem("yyc3_api_key") ??
      localStorage.getItem("yyc3_api_key");
    if (!key) {
      router.replace("/zh-CN");
    } else {
      setAuthed(true);
    }
  }, [router]);

  if (authed !== true) return null;
  return <>{children}</>;
}
