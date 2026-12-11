import { io } from 'socket.io-client'
import api from './api'
import { API_BASE_URL } from '../config/apiConfig'

export const LIVE_CHAT_CODE_STORAGE_KEY = 'trustcar_live_chat_code_v1'

export function getSocketBaseUrl() {
  return String(API_BASE_URL || 'http://localhost:5000/api/v1')
    .replace(/\/api\/v1\/?$/i, '')
    .replace(/\/+$/, '')
}

export function getSavedLiveConversationCode() {
  try {
    return globalThis.localStorage?.getItem(LIVE_CHAT_CODE_STORAGE_KEY) || ''
  } catch {
    return ''
  }
}

export function saveLiveConversationCode(code) {
  try {
    if (code) {
      globalThis.localStorage?.setItem(LIVE_CHAT_CODE_STORAGE_KEY, code)
    } else {
      globalThis.localStorage?.removeItem(LIVE_CHAT_CODE_STORAGE_KEY)
    }
  } catch {
    // Ignore storage errors
  }
}

export function createChatSocket({ token = null } = {}) {
  const url = getSocketBaseUrl()
  return io(url, {
    transports: ['websocket', 'polling'],
    autoConnect: true,
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
    auth: token ? { token } : undefined,
  })
}

export function openLiveChatWidget(detail = {}) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('trustcar:open-live-chat', { detail }))
  }
}

// ── Public Customer REST Endpoints ───────────────────────────────────────────

export async function startOrResumeLiveConversation(payload) {
  const { data } = await api.post('/public/live-chat/conversations', payload)
  return data?.data ?? data
}

export async function listMyLiveConversations(conversationCode = null) {
  const params = conversationCode ? { conversationCode } : undefined
  const { data } = await api.get('/public/live-chat/my-conversations', { params })
  return data?.data ?? { items: [], totalUnread: 0 }
}

export async function getPublicLiveConversation(conversationCode) {
  const { data } = await api.get(`/public/live-chat/conversations/${encodeURIComponent(conversationCode)}`)
  return data?.data ?? data
}

export async function sendCustomerLiveMessage(conversationCode, content) {
  const { data } = await api.post(
    `/public/live-chat/conversations/${encodeURIComponent(conversationCode)}/messages`,
    { content },
  )
  return data?.data ?? data
}

export async function markCustomerLiveRead(conversationCode) {
  const { data } = await api.post(
    `/public/live-chat/conversations/${encodeURIComponent(conversationCode)}/read`,
  )
  return data?.data ?? data
}

// ── Staff / Admin REST Endpoints ─────────────────────────────────────────────

export async function listStaffConversations(params = {}) {
  const { data } = await api.get('/manage/chat/conversations', { params })
  return {
    items: Array.isArray(data?.data) ? data.data : [],
    meta: data?.meta || {},
  }
}

export async function getStaffConversationDetail(idOrCode) {
  const { data } = await api.get(`/manage/chat/conversations/${encodeURIComponent(idOrCode)}`)
  return data?.data ?? data
}

export async function sendStaffReply(idOrCode, content) {
  const { data } = await api.post(
    `/manage/chat/conversations/${encodeURIComponent(idOrCode)}/messages`,
    { content },
  )
  return data?.data ?? data
}

export async function updateStaffConversationStatus(idOrCode, payload) {
  const { data } = await api.patch(
    `/manage/chat/conversations/${encodeURIComponent(idOrCode)}/status`,
    payload,
  )
  return data?.data ?? data
}
