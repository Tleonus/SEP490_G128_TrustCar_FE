import { create } from 'zustand'

export const useLiveChatStore = create((set) => ({
  unreadCount: 0,
  setUnreadCount: (count) => set({ unreadCount: Math.max(0, Number(count) || 0) }),
}))
