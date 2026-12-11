import { useCallback, useEffect, useRef, useState } from 'react'
import {
  SendOutlined,
  CustomerServiceOutlined,
  PhoneOutlined,
  UserOutlined,
  PlusOutlined,
  CheckCircleOutlined,
} from '@ant-design/icons'
import {
  createChatSocket,
  getPublicLiveConversation,
  getSavedLiveConversationCode,
  listMyLiveConversations,
  markCustomerLiveRead,
  saveLiveConversationCode,
  sendCustomerLiveMessage,
  startOrResumeLiveConversation,
} from '../../services/liveChatService'
import { useAuthStore } from '../../store/useAuthStore'
import styles from './LiveConsultPanel.module.css'

function formatClock(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

export default function LiveConsultPanel({
  active = false,
  initialVehicleCode = null,
  requestedConversationCode = null,
  onUnreadChange,
}) {
  const user = useAuthStore((state) => state.user)
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated)

  const [conversation, setConversation] = useState(null)
  const [messages, setMessages] = useState([])
  const [loadingInit, setLoadingInit] = useState(false)
  const [connected, setConnected] = useState(false)
  const [staffTyping, setStaffTyping] = useState(null)

  // Intake form state when no conversation exists yet
  const [customerName, setCustomerName] = useState(() => user?.fullName || '')
  const [customerPhone, setCustomerPhone] = useState(() => user?.phone || '')
  const [firstMessage, setFirstMessage] = useState(() =>
    initialVehicleCode ? `Tôi cần tư vấn thêm về xe mã ${initialVehicleCode}.` : '',
  )
  const [formError, setFormError] = useState('')
  const [starting, setStarting] = useState(false)

  // Chat composer state
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState('')

  const listRef = useRef(null)
  const socketRef = useRef(null)
  const typingTimerRef = useRef(null)
  const conversationCode = conversation?.conversationCode || ''

  // Điền sẵn tên/SĐT khi tài khoản đổi (vd. vừa đăng nhập lúc khung chat đang mở), chỉ vào ô còn trống.
  // Điều chỉnh state ngay khi render thay vì trong effect, để khách xoá ô thì không bị điền lại.
  const [prefillUserId, setPrefillUserId] = useState(user?.id ?? null)
  if ((user?.id ?? null) !== prefillUserId) {
    setPrefillUserId(user?.id ?? null)
    if (user?.fullName && !customerName) setCustomerName(user.fullName)
    if (user?.phone && !customerPhone) setCustomerPhone(user.phone)
  }

  // Mở chat từ một xe khác: gợi ý câu hỏi về xe đó nếu chưa có hội thoại và ô tin nhắn còn trống.
  const [prefillVehicle, setPrefillVehicle] = useState(initialVehicleCode)
  if (initialVehicleCode !== prefillVehicle) {
    setPrefillVehicle(initialVehicleCode)
    if (initialVehicleCode && !conversation && !firstMessage) {
      setFirstMessage(`Tôi cần tư vấn thêm về xe mã ${initialVehicleCode}.`)
    }
  }

  const scrollToBottom = useCallback(() => {
    const el = listRef.current
    if (!el) return
    el.scrollTop = el.scrollHeight
  }, [])

  useEffect(() => {
    scrollToBottom()
  }, [messages.length, staffTyping, scrollToBottom])

  // Load strictly the signed-in user's conversation (never leak another account's localStorage)
  useEffect(() => {
    if (!isAuthenticated || !user?._id) {
      setConversation(null)
      setMessages([])
      onUnreadChange?.(0)
      return undefined
    }

    let cancelled = false

    async function loadInitial() {
      setLoadingInit(true)
      try {
        if (requestedConversationCode) {
          try {
            const res = await getPublicLiveConversation(requestedConversationCode)
            if (cancelled) return
            if (res?.conversation?.conversationCode) {
              saveLiveConversationCode(res.conversation.conversationCode)
              setConversation(res.conversation)
              setMessages(Array.isArray(res.messages) ? res.messages : [])
              onUnreadChange?.(Number(res.conversation.unreadByCustomer || 0))
              return
            }
          } catch {
            // Fall through to fetching user's own conversations
          }
        }

        const listRes = await listMyLiveConversations()
        const latest = listRes?.items?.[0]
        if (!cancelled && latest?.conversationCode) {
          const detail = await getPublicLiveConversation(latest.conversationCode)
          if (cancelled) return
          saveLiveConversationCode(latest.conversationCode)
          setConversation(detail.conversation || latest)
          setMessages(Array.isArray(detail.messages) ? detail.messages : [])
          onUnreadChange?.(Number(detail.conversation?.unreadByCustomer || 0))
        } else if (!cancelled) {
          setConversation(null)
          setMessages([])
          onUnreadChange?.(0)
        }
      } catch {
        if (!cancelled) {
          setConversation(null)
          setMessages([])
        }
      } finally {
        if (!cancelled) setLoadingInit(false)
      }
    }

    loadInitial()
    return () => {
      cancelled = true
    }
  }, [requestedConversationCode, isAuthenticated, user?._id, onUnreadChange])

  // Clear unread counter when user opens the Live Consult tab
  useEffect(() => {
    if (!active || !conversationCode) return
    if (Number(conversation?.unreadByCustomer || 0) > 0) {
      markCustomerLiveRead(conversationCode)
        .then(() => {
          setConversation((prev) => (prev ? { ...prev, unreadByCustomer: 0 } : prev))
          onUnreadChange?.(0)
        })
        .catch(() => {})
    }
  }, [active, conversationCode, conversation?.unreadByCustomer, onUnreadChange])

  // Connect Socket.IO whenever we have an active conversationCode
  useEffect(() => {
    if (!conversationCode) return undefined

    const socket = createChatSocket()
    socketRef.current = socket

    const joinRoom = () => {
      setConnected(true)
      socket.emit('chat:join', { conversationCode })
    }

    socket.on('connect', joinRoom)
    socket.on('disconnect', () => setConnected(false))

    socket.on('chat:message', (payload) => {
      if (!payload || payload.conversationCode !== conversationCode) return
      const incoming = payload.message
      if (incoming?.id) {
        setMessages((prev) => {
          if (prev.some((m) => m.id === incoming.id)) return prev
          return [...prev, incoming]
        })
      }
      if (payload.conversation) {
        setConversation(payload.conversation)
        if (incoming?.senderType === 'STAFF') {
          if (active) {
            markCustomerLiveRead(conversationCode).catch(() => {})
            onUnreadChange?.(0)
          } else {
            onUnreadChange?.(Number(payload.conversation.unreadByCustomer || 1))
          }
        }
      }
    })

    socket.on('chat:conversation-updated', (payload) => {
      if (payload?.conversation?.conversationCode === conversationCode) {
        setConversation(payload.conversation)
      }
    })

    socket.on('chat:typing', (payload) => {
      if (!payload || payload.conversationCode !== conversationCode) return
      if (payload.senderType !== 'STAFF') return
      setStaffTyping(payload.isTyping ? payload.senderName || 'Tư vấn viên' : null)
    })

    if (socket.connected) joinRoom()

    return () => {
      socket.emit('chat:leave', { conversationCode })
      socket.disconnect()
      socketRef.current = null
      setConnected(false)
      setStaffTyping(null)
    }
  }, [conversationCode, active, onUnreadChange])

  async function handleStartConversation(e) {
    e.preventDefault()
    setFormError('')
    const name = customerName.trim()
    const phone = customerPhone.trim()
    if (!name) {
      setFormError('Vui lòng nhập họ tên để nhân viên tiện xưng hô.')
      return
    }
    if (phone && !/^(?:\+84|0)\d{9}$/.test(phone.replace(/[\s.-]/g, ''))) {
      setFormError('Số điện thoại chưa đúng định dạng (ví dụ: 0912345678).')
      return
    }

    setStarting(true)
    try {
      const res = await startOrResumeLiveConversation({
        customerName: name,
        customerPhone: phone || undefined,
        vehicleCode: initialVehicleCode || undefined,
        initialMessage: firstMessage.trim() || undefined,
      })
      if (res?.conversation?.conversationCode) {
        saveLiveConversationCode(res.conversation.conversationCode)
        setConversation(res.conversation)
        setMessages(Array.isArray(res.messages) ? res.messages : [])
        setFirstMessage('')
        onUnreadChange?.(0)
      }
    } catch (err) {
      setFormError(
        err?.response?.data?.message || 'Không thể kết nối tư vấn viên lúc này. Vui lòng thử lại.',
      )
    } finally {
      setStarting(false)
    }
  }

  function handleDraftChange(val) {
    setDraft(val)
    setSendError('')
    if (!conversationCode || !socketRef.current?.connected) return
    socketRef.current.emit('chat:typing', {
      conversationCode,
      senderName: conversation?.contactName || customerName || 'Khách hàng',
      isTyping: Boolean(val.trim()),
    })
    if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current)
    typingTimerRef.current = window.setTimeout(() => {
      socketRef.current?.emit('chat:typing', {
        conversationCode,
        isTyping: false,
      })
    }, 1800)
  }

  async function handleSendMessage(e) {
    e.preventDefault()
    const content = draft.trim()
    if (!content || sending || !conversationCode) return

    setSending(true)
    setSendError('')
    try {
      const res = await sendCustomerLiveMessage(conversationCode, content)
      setDraft('')
      socketRef.current?.emit('chat:typing', { conversationCode, isTyping: false })
      if (res?.message?.id) {
        setMessages((prev) => (prev.some((m) => m.id === res.message.id) ? prev : [...prev, res.message]))
      }
      if (res?.conversation) {
        setConversation(res.conversation)
      }
    } catch (err) {
      setSendError(err?.response?.data?.message || 'Gửi tin nhắn thất bại. Vui lòng thử lại.')
    } finally {
      setSending(false)
    }
  }

  function handleStartNewConversation() {
    saveLiveConversationCode('')
    setConversation(null)
    setMessages([])
    setDraft('')
    setSendError('')
    onUnreadChange?.(0)
  }

  if (loadingInit) {
    return (
      <div className={styles.centeredState}>
        <p>Đang tải lại cuộc trò chuyện của bạn...</p>
      </div>
    )
  }

  if (!conversation) {
    return (
      <div className={styles.intakeWrap}>
        <div className={styles.intakeHero}>
          <div className={styles.intakeIcon}>
            <CustomerServiceOutlined />
          </div>
          <h4>Chat trực tiếp với Tư vấn viên TrustCar</h4>
          <p>
            Nhắn tin qua lại ngay trên web với nhân viên showroom. Toàn bộ lịch sử trao đổi được lưu lại để bạn tiện theo dõi.
          </p>
        </div>

        <form className={styles.intakeForm} onSubmit={handleStartConversation}>
          <label className={styles.field}>
            <span>
              <UserOutlined /> Họ và tên <strong>*</strong>
            </span>
            <input
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Ví dụ: Nguyễn Văn A"
              maxLength={120}
              required
            />
          </label>

          <label className={styles.field}>
            <span>
              <PhoneOutlined /> Số điện thoại (khuyến nghị)
            </span>
            <input
              type="tel"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              placeholder="09xxxxxxxx"
              maxLength={20}
            />
          </label>

          <label className={styles.field}>
            <span>Nội dung cần tư vấn</span>
            <textarea
              rows={3}
              value={firstMessage}
              onChange={(e) => setFirstMessage(e.target.value)}
              placeholder="Ví dụ: Mình muốn hỏi giá lăn bánh và tình trạng xe Mazda CX-5..."
              maxLength={1000}
            />
          </label>

          {formError && <p className={styles.errorText}>{formError}</p>}

          <button type="submit" className={styles.startBtn} disabled={starting}>
            {starting ? 'Đang kết nối...' : 'Bắt đầu trò chuyện ngay'}
          </button>
        </form>
      </div>
    )
  }

  return (
    <div className={styles.chatShell}>
      <div className={styles.statusStrip}>
        <div className={styles.statusLeft}>
          <span className={`${styles.liveDot} ${connected ? styles.liveDotOn : ''}`} />
          <span>
            {conversation.assignedUser?.fullName
              ? `Đang chat với ${conversation.assignedUser.fullName}`
              : 'Đang kết nối tư vấn viên showroom'}
          </span>
        </div>
        <button
          type="button"
          className={styles.newConvBtn}
          onClick={handleStartNewConversation}
          title="Tạo cuộc trò chuyện mới"
        >
          <PlusOutlined /> Phiên mới
        </button>
      </div>

      <div className={styles.messageList} ref={listRef} aria-live="polite">
        {messages.map((msg) => {
          if (msg.senderType === 'SYSTEM') {
            return (
              <div key={msg.id} className={styles.systemNote}>
                <CheckCircleOutlined /> <span>{msg.content}</span>
              </div>
            )
          }

          const isCustomer = msg.senderType === 'CUSTOMER'
          return (
            <div
              key={msg.id}
              className={`${styles.msgRow} ${isCustomer ? styles.msgRowCustomer : styles.msgRowStaff}`}
            >
              <div className={styles.msgCol}>
                <div className={`${styles.msgMeta} ${isCustomer ? styles.msgMetaCustomer : ''}`}>
                  <span>{isCustomer ? conversation.contactName || 'Bạn' : msg.senderName || 'Tư vấn viên'}</span>
                  <time>{formatClock(msg.sentAt)}</time>
                </div>
                <div
                  className={`${styles.msgBubble} ${
                    isCustomer ? styles.msgBubbleCustomer : styles.msgBubbleStaff
                  }`}
                >
                  {msg.content}
                </div>
              </div>
            </div>
          )
        })}

        {staffTyping && (
          <div className={styles.typingIndicator}>
            {staffTyping} đang soạn tin nhắn...
          </div>
        )}
      </div>

      {sendError && <div className={styles.sendError}>{sendError}</div>}

      <form className={styles.composer} onSubmit={handleSendMessage}>
        <input
          type="text"
          className={styles.composerInput}
          value={draft}
          onChange={(e) => handleDraftChange(e.target.value)}
          placeholder="Nhập tin nhắn gửi tư vấn viên..."
          maxLength={2000}
        />
        <button
          type="submit"
          className={styles.composerSend}
          disabled={!draft.trim() || sending}
          aria-label="Gửi tin nhắn"
        >
          <SendOutlined />
        </button>
      </form>
    </div>
  )
}
