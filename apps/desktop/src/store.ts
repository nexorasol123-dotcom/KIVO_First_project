import { create } from "zustand";
import { persist } from "zustand/middleware";
export const usePreferences = create(
  persist<{
    dark: boolean;
    palette: string;
    readable: boolean;
    motion: boolean;
    setAppearance: (
      values: Partial<{ palette: string; readable: boolean; motion: boolean }>,
    ) => void;
    collapsed: boolean;
    toggleTheme: () => void;
    toggleSidebar: () => void;
  }>(
    (set) => ({
      dark: false,
      palette: "violet",
      readable: true,
      motion: true,
      setAppearance: (values) => set(values),
      collapsed: false,
      toggleTheme: () => set((s) => ({ dark: !s.dark })),
      toggleSidebar: () => set((s) => ({ collapsed: !s.collapsed })),
    }),
    { name: "printflow-preferences" },
  ),
);
