"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { ApiError } from "@/client/api";
import { Notes } from "@/components/ui";

const isWorthRetrying = (error: unknown) => !(error instanceof ApiError) || error.code === "OFFLINE" || error.code === "INTERNAL";

export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { staleTime: 10_000, retry: (n, error) => n < 2 && isWorthRetrying(error) }, mutations: { retry: false } } }));
  return <QueryClientProvider client={client}><Notes>{children}</Notes></QueryClientProvider>;
}
