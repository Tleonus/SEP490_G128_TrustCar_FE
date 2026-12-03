import { useCallback, useEffect, useRef, useState } from 'react'
import { Button, Input, Tag, Badge, Empty, message as antMessage, Segmented } from 'antd'
import {
  SendOutlined,
  SearchOutlined,
  PhoneOutlined,
  CarOutlined,
  UserOutlined,
  CheckCircleOutlined,
  ReloadOutlined,
  CustomerServiceOutlined,
} from '@ant-design/icons'
import {
  createChatSocket,
  getStaffConversationDetail,
  listStaffConversations,
  sendStaffReply,
  updateStaffConversationStatus,
} from '../../../services/liveChatService'
import { useAuthStore } from '../../../store/useAuthStore'
import styles from '../styles/AdminLiveChatPage.module.css'

function formatTime(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const now = new Date()
  const sameDay =
    d.getDate() === now.getDate() &&
    d.getMonth() === now.getMonth() &&
    d.getFullYear() === now.getFullYear()
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  if (sameDay) return `${hh}:${mm}`
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')} ${hh}:${mm}`
}

export default function AdminLiveChatPage() {
  const token = useAuthStore((state) => state.token)
  const user = useAuthStore((state) => state.user)

  const [conversations, setConversations] = useState([])
  const [loadingList, setLoadingList] = useState(true)
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [search, setSearch] = useState('')
  const [connected, setConnected] = useState(false)

  const [selectedCode, setSelectedCode] = useState(null)
  const [activeConv, setActiveConv] = useState(null)
  const [messages, setMessages] = useState([])
  const [loadingDetail, setLoadingDetail] = useState(false)
  const [customerTyping, setCustomerTyping] = useState(null)

  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [updatingStatus, setUpdatingStatus] = useState(false)

  const socketRef = useRef(null)
  const selectedCodeRef = useRef(null)
  const msgListRef = useRef(null)
  const typingTimerRef = useRef(null)

  useEffect(() => {
    selectedCodeRef.current = selectedCode
  }, [selectedCode])

  const scrollToBottom = useCallback(() => {
    const el = msgListRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [])

  useEffect(() => {
    scrollToBottom()
  }, [messages.length, customerTyping, scrollToBottom])

  const fetchList = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) setLoadingList(true)
      try {
        const res = await listStaffConversations({
          status: statusFilter,
          channel: 'LIVE',
          search: search.trim() || undefined,
          limit: 50,
        })
        setConversations(res.items)
        if (!selectedCodeRef.current && res.items.length > 0) {
          setSelectedCode(res.items[0].conversationCode)
        }
      } catch (err) {
        if (!silent) {
          antMessage.error(err?.response?.data?.message || 'Không thể tải danh sách hội thoại.')
        }
      } finally {
        if (!silent) setLoadingList(false)
      }
    },
    [statusFilter, search],
  )

  useEffect(() => {
    const timer = window.setTimeout(() => {
      fetchList()
    }, 180)
    return () => window.clearTimeout(timer)
  }, [fetchList])

  const loadConversationDetail = useCallback(async (code) => {
    if (!code) {
      setActiveConv(null)
      setMessages([])
      return
    }
    setLoadingDetail(true)
    setCustomerTyping(null)
    try {
      const res = await getStaffConversationDetail(code)
      setActiveConv(res.conversation || null)
      setMessages(Array.isArray(res.messages) ? res.messages : [])
      setConversations((prev) =>
        prev.map((c) =>
          c.conversationCode === code ? { ...c, ...(res.conversation || {}), unreadByStaff: 0 } : c,
        ),
      )
    } catch (err) {
      antMessage.error(err?.response?.data?.message || 'Không thể tải chi tiết cuộc trò chuyện.')
    } finally {
      setLoadingDetail(false)
    }
  }, [])

  useEffect(() => {
    if (selectedCode) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- tải chi tiết hội thoại từ API khi đổi lựa chọn
      loadConversationDetail(selectedCode)
    }
  }, [selectedCode, loadConversationDetail])

  // Real-time Socket.IO connection for Staff Inbox
  useEffect(() => {
    if (!token) return undefined

    const socket = createChatSocket({ token })
    socketRef.current = socket

    socket.on('connect', () => {
      setConnected(true)
      if (selectedCodeRef.current) {
        socket.emit('chat:join', { conversationCode: selectedCodeRef.current })
      }
    })
    socket.on('disconnect', () => setConnected(false))

    socket.on('chat:conversation-updated', (payload) => {
      const updated = payload?.conversation
      if (!updated?.conversationCode) return

      setConversations((prev) => {
        const exists = prev.some((c) => c.conversationCode === updated.conversationCode)
        const nextList = exists
          ? prev.map((c) => (c.conversationCode === updated.conversationCode ? updated : c))
          : [updated, ...prev]
        return [...nextList].sort(
          (a, b) => new Date(b.lastMessageAt || 0).getTime() - new Date(a.lastMessageAt || 0).getTime(),
        )
      })

      if (updated.conversationCode === selectedCodeRef.current) {
        setActiveConv(updated)
      }
    })

    socket.on('chat:message', (payload) => {
      if (!payload?.conversationCode || !payload?.message) return
      if (payload.conversationCode === selectedCodeRef.current) {
        setMessages((prev) => {
          if (prev.some((m) => m.id === payload.message.id)) return prev
          return [...prev, payload.message]
        })
        if (payload.conversation) {
          setActiveConv(payload.conversation)
        }
      }
    })

    socket.on('chat:typing', (payload) => {
      if (!payload || payload.conversationCode !== selectedCodeRef.current) return
      if (payload.senderType !== 'CUSTOMER') return
      setCustomerTyping(payload.isTyping ? payload.senderName || 'Khách hàng' : null)
    })

    return () => {
      socket.disconnect()
      socketRef.current = null
      setConnected(false)
    }
  }, [token])

  // Join / leave active conversation room when selection changes
  useEffect(() => {
    const socket = socketRef.current
    if (!socket || !selectedCode) return undefined
    socket.emit('chat:join', { conversationCode: selectedCode })
    return () => {
      socket.emit('chat:leave', { conversationCode: selectedCode })
    }
  }, [selectedCode])

  function handleDraftChange(val) {
    setDraft(val)
    if (!selectedCode || !socketRef.current?.connected) return
    socketRef.current.emit('chat:typing', {
      conversationCode: selectedCode,
      senderName: user?.fullName || 'Tư vấn viên',
      isTyping: Boolean(val.trim()),
    })
    if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current)
    typingTimerRef.current = window.setTimeout(() => {
      socketRef.current?.emit('chat:typing', {
        conversationCode: selectedCode,
        isTyping: false,
      })
    }, 1800)
  }

  async function handleSendReply(e) {
    e?.preventDefault?.()
    const content = draft.trim()
    if (!content || sending || !selectedCode) return

    setSending(true)
    try {
      const res = await sendStaffReply(selectedCode, content)
      setDraft('')
      socketRef.current?.emit('chat:typing', { conversationCode: selectedCode, isTyping: false })
      if (res?.message?.id) {
        setMessages((prev) => (prev.some((m) => m.id === res.message.id) ? prev : [...prev, res.message]))
      }
      if (res?.conversation) {
        setActiveConv(res.conversation)
        setConversations((prev) =>
          prev.map((c) => (c.conversationCode === selectedCode ? res.conversation : c)),
        )
      }
    } catch (err) {
      antMessage.error(err?.response?.data?.message || 'Gửi phản hồi thất bại.')
    } finally {
      setSending(false)
    }
  }

  async function handleToggleStatus() {
    if (!activeConv || updatingStatus) return
    const nextStatus = activeConv.status === 'CLOSED' ? 'OPEN' : 'CLOSED'
    setUpdatingStatus(true)
    try {
      const res = await updateStaffConversationStatus(activeConv.conversationCode, {
        status: nextStatus,
      })
      if (res?.conversation) {
        setActiveConv(res.conversation)
        setConversations((prev) =>
          prev.map((c) =>
            c.conversationCode === res.conversation.conversationCode ? res.conversation : c,
          ),
        )
        antMessage.success(nextStatus === 'CLOSED' ? 'Đã đóng cuộc trò chuyện.' : 'Đã mở lại cuộc trò chuyện.')
      }
    } catch (err) {
      antMessage.error(err?.response?.data?.message || 'Không thể cập nhật trạng thái.')
    } finally {
      setUpdatingStatus(false)
    }
  }

  async function handleAssignToMe() {
    if (!activeConv || updatingStatus) return
    setUpdatingStatus(true)
    try {
      const res = await updateStaffConversationStatus(activeConv.conversationCode, {
        assignToMe: true,
      })
      if (res?.conversation) {
        setActiveConv(res.conversation)
        setConversations((prev) =>
          prev.map((c) =>
            c.conversationCode === res.conversation.conversationCode ? res.conversation : c,
          ),
        )
        antMessage.success('Bạn đã tiếp nhận tư vấn cuộc trò chuyện này.')
      }
    } catch (err) {
      antMessage.error(err?.response?.data?.message || 'Không thể tiếp nhận cuộc trò chuyện.')
    } finally {
      setUpdatingStatus(false)
    }
  }

  return (
    <div className={styles.page}>
      <div className={styles.topHeader}>
        <div>
          <h1 className={styles.title}>
            <CustomerServiceOutlined /> Hộp thư tư vấn trực tuyến
          </h1>
          <p className={styles.subtitle}>
            Nhắn tin real-time với khách hàng trên website · Toàn bộ tin nhắn được lưu trữ tự động
          </p>
        </div>
        <div className={styles.headerActions}>
          <span className={`${styles.connBadge} ${connected ? styles.connOnline : styles.connOffline}`}>
            <span className={styles.connDot} />
            {connected ? 'Socket.IO Trực tuyến' : 'Đang kết nối lại...'}
          </span>
          <Button icon={<ReloadOutlined />} onClick={() => fetchList()} loading={loadingList}>
            Làm mới
          </Button>
        </div>
      </div>

      <div className={styles.inboxGrid}>
        {/* CỘT TRÁI: DANH SÁCH HỘI THOẠI */}
        <aside className={styles.sidebar}>
          <div className={styles.sidebarControls}>
            <Input
              prefix={<SearchOutlined />}
              placeholder="Tìm tên khách, SĐT, mã xe..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              allowClear
            />
            <Segmented
              block
              value={statusFilter}
              onChange={setStatusFilter}
              options={[
                { label: 'Tất cả', value: 'ALL' },
                { label: 'Đang mở', value: 'OPEN' },
                { label: 'Đã đóng', value: 'CLOSED' },
              ]}
            />
          </div>

          <div className={styles.convList}>
            {!loadingList && conversations.length === 0 ? (
              <div className={styles.emptyWrap}>
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description="Chưa có cuộc trò chuyện tư vấn nào"
                />
              </div>
            ) : (
              conversations.map((conv) => {
                const isSelected = conv.conversationCode === selectedCode
                return (
                  <button
                    key={conv.conversationCode}
                    type="button"
                    className={`${styles.convItem} ${isSelected ? styles.convItemActive : ''}`}
                    onClick={() => setSelectedCode(conv.conversationCode)}
                  >
                    <div className={styles.convItemTop}>
                      <span className={styles.convName}>{conv.contactName || 'Khách vãng lai'}</span>
                      <span className={styles.convTime}>{formatTime(conv.lastMessageAt)}</span>
                    </div>
                    <div className={styles.convItemMeta}>
                      <span>{conv.contactPhone || conv.conversationCode}</span>
                      {conv.vehicleCode && <Tag color="blue">{conv.vehicleCode}</Tag>}
                    </div>
                    <div className={styles.convItemBottom}>
                      <span className={styles.convPreview}>
                        {conv.lastMessagePreview || 'Bắt đầu cuộc trò chuyện...'}
                      </span>
                      {Number(conv.unreadByStaff || 0) > 0 && (
                        <Badge count={conv.unreadByStaff} size="small" />
                      )}
                    </div>
                  </button>
                )
              })
            )}
          </div>
        </aside>

        {/* CỘT PHẢI: KHUNG CHAT CHI TIẾT */}
        <section className={styles.chatPane}>
          {!activeConv ? (
            <div className={styles.emptyChat}>
              <Empty description="Chọn một cuộc trò chuyện bên trái để bắt đầu tư vấn" />
            </div>
          ) : (
            <>
              <header className={styles.chatHeader}>
                <div className={styles.chatCustomerInfo}>
                  <div className={styles.chatCustomerName}>
                    <UserOutlined /> <strong>{activeConv.contactName || 'Khách vãng lai'}</strong>
                    <Tag color={activeConv.status === 'OPEN' ? 'green' : 'default'}>
                      {activeConv.status === 'OPEN' ? 'Đang mở' : 'Đã đóng'}
                    </Tag>
                  </div>
                  <div className={styles.chatCustomerSub}>
                    {activeConv.contactPhone && (
                      <span>
                        <PhoneOutlined /> {activeConv.contactPhone}
                      </span>
                    )}
                    {activeConv.vehicleCode && (
                      <span>
                        <CarOutlined /> Xe quan tâm: <strong>{activeConv.vehicleCode}</strong>
                      </span>
                    )}
                    <span>
                      Phụ trách:{' '}
                      <strong>{activeConv.assignedUser?.fullName || 'Chưa phân công'}</strong>
                    </span>
                  </div>
                </div>

                <div className={styles.chatHeaderBtns}>
                  {(!activeConv.assignedUser || activeConv.assignedUser.id !== user?._id) && (
                    <Button size="small" onClick={handleAssignToMe} loading={updatingStatus}>
                      Nhận tư vấn
                    </Button>
                  )}
                  <Button
                    size="small"
                    type={activeConv.status === 'OPEN' ? 'default' : 'primary'}
                    onClick={handleToggleStatus}
                    loading={updatingStatus}
                  >
                    {activeConv.status === 'OPEN' ? 'Đóng hội thoại' : 'Mở lại'}
                  </Button>
                </div>
              </header>

              <div className={styles.messagesWrap} ref={msgListRef}>
                {loadingDetail ? (
                  <div className={styles.loadingMessages}>Đang tải lịch sử tin nhắn...</div>
                ) : (
                  messages.map((msg) => {
                    if (msg.senderType === 'SYSTEM') {
                      return (
                        <div key={msg.id} className={styles.systemNote}>
                          <CheckCircleOutlined /> <span>{msg.content}</span>
                        </div>
                      )
                    }
                    const isStaff = msg.senderType === 'STAFF'
                    return (
                      <div
                        key={msg.id}
                        className={`${styles.msgRow} ${isStaff ? styles.msgRowStaff : styles.msgRowCustomer}`}
                      >
                        <div className={styles.msgCol}>
                          <div className={`${styles.msgMeta} ${isStaff ? styles.msgMetaStaff : ''}`}>
                            <span>
                              {isStaff
                                ? msg.senderName || 'Nhân viên'
                                : activeConv.contactName || 'Khách hàng'}
                            </span>
                            <time>{formatTime(msg.sentAt)}</time>
                          </div>
                          <div
                            className={`${styles.msgBubble} ${
                              isStaff ? styles.msgBubbleStaff : styles.msgBubbleCustomer
                            }`}
                          >
                            {msg.content}
                          </div>
                        </div>
                      </div>
                    )
                  })
                )}

                {customerTyping && (
                  <div className={styles.typingIndicator}>{customerTyping} đang nhập tin nhắn...</div>
                )}
              </div>

              <form className={styles.composer} onSubmit={handleSendReply}>
                <Input.TextArea
                  value={draft}
                  onChange={(e) => handleDraftChange(e.target.value)}
                  onPressEnter={(e) => {
                    if (!e.shiftKey) {
                      e.preventDefault()
                      handleSendReply()
                    }
                  }}
                  placeholder="Nhập tin nhắn trả lời khách hàng (Enter để gửi, Shift+Enter xuống dòng)..."
                  autoSize={{ minRows: 1, maxRows: 4 }}
                  maxLength={2000}
                />
                <Button
                  type="primary"
                  icon={<SendOutlined />}
                  onClick={handleSendReply}
                  loading={sending}
                  disabled={!draft.trim()}
                >
                  Gửi
                </Button>
              </form>
            </>
          )}
        </section>
      </div>
    </div>
  )
}
