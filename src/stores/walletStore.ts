import { EMPTY_WALLET_INFO, type WalletInfo, WalletInfoSchema } from "@/domain/schemas";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { persistOptions } from "./persist";

interface WalletState {
  info: WalletInfo;
  setInfo: (patch: Partial<WalletInfo>) => void;
  reset: () => void;
}

/** Optional wallet-card details. Printed only; never sent to an AI model. */
export const useWalletStore = create<WalletState>()(
  persist(
    (set) => ({
      info: EMPTY_WALLET_INFO,
      setInfo: (patch) => set((s) => ({ info: WalletInfoSchema.parse({ ...s.info, ...patch }) })),
      reset: () => set({ info: EMPTY_WALLET_INFO }),
    }),
    {
      ...persistOptions<WalletState, Pick<WalletState, "info">>("wallet", 1, (s) => ({
        info: s.info,
      })),
      merge: (persisted, current) => {
        const parsed = WalletInfoSchema.safeParse(
          (persisted as { info?: unknown } | undefined)?.info,
        );
        return { ...current, info: parsed.success ? parsed.data : EMPTY_WALLET_INFO };
      },
    },
  ),
);
