import { create } from "zustand";
import { persist } from "zustand/middleware";
export const usePreferences = create(
  persist<{
    dark: boolean;
    collapsed: boolean;
    toggleTheme: () => void;
    toggleSidebar: () => void;
  }>(
    (set) => ({
      dark: false,
      collapsed: false,
      toggleTheme: () => set((s) => ({ dark: !s.dark })),
      toggleSidebar: () => set((s) => ({ collapsed: !s.collapsed })),
    }),
    { name: "printflow-preferences" },
  ),
);
