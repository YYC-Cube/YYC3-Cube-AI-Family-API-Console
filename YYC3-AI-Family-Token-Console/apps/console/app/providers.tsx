/*
 * @Module : app/providers — 全局 Provider（含 MSW 启动）
 */
"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState } from "react";

// StrictMode 下 effect 双调用，需保证 worker.start() 幂等
let workerStartPromise: Promise<void> | null = null;

function startMockWorker() {
  workerStartPromise ??= import("@/mocks/browser").then(({ worker }) =>
    worker.start({ onUnhandledRequest: "bypass", quiet: true }),
  );
  return workerStartPromise;
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [qc] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: false },
        },
      }),
  );

  useEffect(() => {
    if (process.env.NEXT_PUBLIC_USE_MOCK === "true") {
      void startMockWorker();
    }
  }, []);

  return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
}
