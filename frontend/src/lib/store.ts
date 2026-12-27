import { create } from 'zustand'

export interface AppState {
  sidebarCollapsed: boolean
  notifications: string[]
  setSidebarCollapsed: (v: boolean) => void
  toggleSidebar: () => void
  addNotification: (msg: string) => void
  clearNotifications: () => void
}

export const useAppStore = create<AppState>((set) => ({
  sidebarCollapsed: false,
  notifications: [],
  setSidebarCollapsed: (v) => set({ sidebarCollapsed: v }),
  toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
  addNotification: (msg) =>
    set((s) => ({ notifications: [...s.notifications.slice(-9), msg] })),
  clearNotifications: () => set({ notifications: [] }),
}))
