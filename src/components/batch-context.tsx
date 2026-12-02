"use client";
import { createContext, useContext } from "react";
import type { BatchOption } from "@/lib/queries";

const Ctx = createContext<BatchOption[]>([]);

/** Cấp danh sách lô hàng cho mọi form bán trong ứng dụng */
export function BatchProvider({ options, children }: { options: BatchOption[]; children: React.ReactNode }) {
  return <Ctx.Provider value={options}>{children}</Ctx.Provider>;
}

export const useBatches = () => useContext(Ctx);
