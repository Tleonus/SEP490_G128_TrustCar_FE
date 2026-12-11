import { useCallback, useEffect, useRef, useState } from 'react'
import { Button, Input, Tag, Badge, Empty, Modal, Form, message as antMessage } from 'antd'
import {
  SendOutlined,
  CustomerServiceOutlined,
  PlusOutlined,
  CheckCircleOutlined,
  CarOutlined,
  ReloadOutlined,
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
} from '../../../services/liveChatService'
import { useAuthStore } from '../../../store/useAuthStore'
import { useLiveChatStore } from '../../../store/useLiveChatStore'
import styles from '../styles/MyLiveChatPage.module.css'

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

export default function MyLiveChatPage() {
  const user = useAuthStore((state) => state.user)
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated)
  const setGlobalUnread = useLiveChatStore((state) => state.setUnreadCount)

  const [conversations, setConversations] = useState([])
  const [loadingList, setLoadingList] = useState(true)
  const [selectedCode, setSelectedCode] = useState(null)
  const [activeConv, setActiveConv] = useState(null)
  const [messages, setMessages] = useState([])
  const [loadingDetail, setLoadingDetail] = useState(false)
  const [connected, setConnected] = useState(false)
  const [staffTyping, setStaffTyping] = useState(null)

  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)

  const [newModalOpen, setNewModalOpen] = useState(false)
  const [creating, setCreating] = useState(false)
  const [form] = Form.useForm()

  const socketRef = useRef(null)
  const selectedCodeRef = useRef(selectedCode)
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
  }, [messages.length, staffTyping, scrollToBottom])

  const loadList = useCallback(async ({ silent = false } = {}) => {
    if (!isAuthenticated || !user?._id) {
      setConversations([])
      setSelectedCode(null)
      setActiveConv(null)
      setMessages([])
      setGlobalUnread(0)
      return
    }
    if (!silent) setLoadingList(true)
    try {
      const res = await listMyLiveConversations()
      const items = Array.isArray(res?.items) ? res.items : []
      setConversations(items)
      setGlobalUnread(Number(res?.totalUnread || 0))
      if (items.length === 0) {
        setSelectedCode(null)
        setActiveConv(null)
        setMessages([])
      } else if (!selectedCodeRef.current || !items.some((c) => c.conversationCode === selectedCodeRef.current)) {
        setSelectedCode(items[0].conversationCode)
      }
    } catch {
      if (!silent) antMessage.error('Không thể tải danh sách cuộc trò chuyện của bạn.')
    } finally {
      if (!silent) setLoadingList(false)
    }
  }, [isAuthenticated, user?._id, setGlobalUnread])

  useEffect(() => {
    setConversations([])
    setSelectedCode(null)
    setActiveConv(null)
    setMessages([])
    loadList()
  }, [loadList, user?._id])

  const loadDetail = useCallback(async (code) => {
    if (!code) {
      setActiveConv(null)
      setMessages([])
      return
    }
    setLoadingDetail(true)
    setStaffTyping(null)
    try {
      const res = await getPublicLiveConversation(code)
      saveLiveConversationCode(code)
      setActiveConv(res.conversation || null)
      setMessages(Array.isArray(res.messages) ? res.messages : [])
      if (Number(res.conversation?.unreadByCustomer || 0) > 0) {
        markCustomerLiveRead(code).catch(() => {})
        setGlobalUnread(0)
        setConversations((prev) =>
          prev.map((c) => (c.conversationCode === code ? { ...c, unreadByCustomer: 0 } : c)),
        )
      }
    } catch {
      antMessage.error('Không thể tải nội dung cuộc trò chuyện.')
    } finally {
      setLoadingDetail(false)
    }
  }, [])

  useEffect(() => {
    if (selectedCode) {
      loadDetail(selectedCode)
    }
  }, [selectedCode, loadDetail])

  // Real-time Socket.IO connection
  useEffect(() => {
    if (!selectedCode) return undefined

    const socket = createChatSocket()
    socketRef.current = socket

    const join = () => {
      setConnected(true)
      socket.emit('chat:join', { conversationCode: selectedCode })
    }

    socket.on('connect', join)
    socket.on('disconnect', () => setConnected(false))

    socket.on('chat:message', (payload) => {
      if (!payload || payload.conversationCode !== selectedCodeRef.current) return
      if (payload.message?.id) {
        setMessages((prev) =>
          prev.some((m) => m.id === payload.message.id) ? prev : [...prev, payload.message],
        )
      }
      if (payload.conversation) {
        setActiveConv(payload.conversation)
        setConversations((prev) => {
          const exists = prev.some((c) => c.conversationCode === payload.conversation.conversationCode)
          const updated = exists
            ? prev.map((c) =>
                c.conversationCode === payload.conversation.conversationCode
                  ? { ...payload.conversation, unreadByCustomer: 0 }
                  : c,
              )
            : [{ ...payload.conversation, unreadByCustomer: 0 }, ...prev]
          return updated
        })
        if (payload.message?.senderType === 'STAFF') {
          markCustomerLiveRead(selectedCodeRef.current).catch(() => {})
        }
      }
    })

    socket.on('chat:conversation-updated', (payload) => {
      if (payload?.conversation?.conversationCode === selectedCodeRef.current) {
        setActiveConv(payload.conversation)
      }
    })

    socket.on('chat:typing', (payload) => {
      if (!payload || payload.conversationCode !== selectedCodeRef.current) return
      if (payload.senderType !== 'STAFF') return
      setStaffTyping(payload.isTyping ? payload.senderName || 'Tư vấn viên' : null)
    })

    if (socket.connected) join()

    return () => {
      socket.emit('chat:leave', { conversationCode: selectedCode })
      socket.disconnect()
      socketRef.current = null
      setConnected(false)
      setStaffTyping(null)
    }
  }, [selectedCode])

  function handleDraftChange(val) {
    setDraft(val)
    if (!selectedCode || !socketRef.current?.connected) return
    socketRef.current.emit('chat:typing', {
      conversationCode: selectedCode,
      senderName: activeConv?.contactName || user?.fullName || 'Khách hàng',
      isTyping: Boolean(val.trim()),
    })
    if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current)
    typingTimerRef.current = window.setTimeout(() => {
      socketRef.current?.emit('chat:typing', { conversationCode: selectedCode, isTyping: false })
    }, 1800)
  }

  async function handleSend(e) {
    e?.preventDefault?.()
    const content = draft.trim()
    if (!content || sending || !selectedCode) return

    setSending(true)
    try {
      const res = await sendCustomerLiveMessage(selectedCode, content)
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
      antMessage.error(err?.response?.data?.message || 'Gửi tin nhắn thất bại.')
    } finally {
      setSending(false)
    }
  }

  async function handleCreateNew(values) {
    setCreating(true)
    try {
      const res = await startOrResumeLiveConversation({
        customerName: values.customerName,
        customerPhone: values.customerPhone || undefined,
        initialMessage: values.initialMessage || undefined,
      })
      if (res?.conversation?.conversationCode) {
        saveLiveConversationCode(res.conversation.conversationCode)
        setConversations((prev) => [
          res.conversation,
          ...prev.filter((c) => c.conversationCode !== res.conversation.conversationCode),
        ])
        setSelectedCode(res.conversation.conversationCode)
        setActiveConv(res.conversation)
        setMessages(Array.isArray(res.messages) ? res.messages : [])
        setNewModalOpen(false)
        form.resetFields()
        antMessage.success('Đã mở phiên chat trực tiếp với tư vấn viên TrustCar.')
      }
    } catch (err) {
      antMessage.error(err?.response?.data?.message || 'Không thể tạo cuộc trò chuyện mới.')
    } finally {
      setCreating(false)
    }
  }

  return (
    <div className="container">
      <div className={styles.page}>
        <div className={styles.header}>
          <div>
            <h1 className={styles.title}>
              <CustomerServiceOutlined /> Tin nhắn tư vấn trực tuyến
            </h1>
            <p className={styles.subtitle}>
              Trao đổi trực tiếp real-time với nhân viên showroom TrustCar · Mọi yêu cầu từ trang Liên hệ đều xuất hiện tại đây
            </p>
          </div>
          <div className={styles.headerActions}>
            <span className={`${styles.connBadge} ${connected ? styles.connOn : styles.connOff}`}>
              <span className={styles.connDot} />
              {connected ? 'Đang kết nối trực tuyến' : 'Sẵn sàng kết nối'}
            </span>
            <Button icon={<ReloadOutlined />} onClick={() => loadList()} loading={loadingList}>
              Tải lại
            </Button>
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => {
                form.setFieldsValue({
                  customerName: user?.fullName || '',
                  customerPhone: user?.phone || '',
                })
                setNewModalOpen(true)
              }}
            >
              Chat mới
            </Button>
          </div>
        </div>

        <div className={styles.shell}>
          <aside className={styles.sidebar}>
            <div className={styles.sidebarTitle}>Cuộc trò chuyện của bạn ({conversations.length})</div>
            <div className={styles.convList}>
              {!loadingList && conversations.length === 0 ? (
                <div className={styles.emptyBox}>
                  <Empty
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                    description="Bạn chưa có cuộc trò chuyện tư vấn nào"
                  >
                    <Button
                      type="primary"
                      icon={<PlusOutlined />}
                      onClick={() => {
                        form.setFieldsValue({
                          customerName: user?.fullName || '',
                          customerPhone: user?.phone || '',
                        })
                        setNewModalOpen(true)
                      }}
                    >
                      Bắt đầu chat với cửa hàng
                    </Button>
                  </Empty>
                </div>
              ) : (
                conversations.map((conv) => {
                  const isActive = conv.conversationCode === selectedCode
                  return (
                    <button
                      key={conv.conversationCode}
                      type="button"
                      className={`${styles.convItem} ${isActive ? styles.convItemActive : ''}`}
                      onClick={() => setSelectedCode(conv.conversationCode)}
                    >
                      <div className={styles.convTop}>
                        <span className={styles.convName}>
                          {conv.assignedUser?.fullName
                            ? `TVV: ${conv.assignedUser.fullName}`
                            : 'Showroom TrustCar'}
                        </span>
                        <span className={styles.convTime}>{formatTime(conv.lastMessageAt)}</span>
                      </div>
                      <div className={styles.convSub}>
                        <span>{conv.conversationCode}</span>
                        {conv.vehicleCode && <Tag color="blue">{conv.vehicleCode}</Tag>}
                      </div>
                      <div className={styles.convBottom}>
                        <span className={styles.convPreview}>
                          {conv.lastMessagePreview || 'Bắt đầu trò chuyện...'}
                        </span>
                        {Number(conv.unreadByCustomer || 0) > 0 && (
                          <Badge count={conv.unreadByCustomer} size="small" />
                        )}
                      </div>
                    </button>
                  )
                })
              )}
            </div>
          </aside>

          <section className={styles.chatPane}>
            {!activeConv ? (
              <div className={styles.emptyChat}>
                <Empty description="Chọn cuộc trò chuyện bên trái hoặc bấm 'Chat mới' để nhắn tin với tư vấn viên" />
              </div>
            ) : (
              <>
                <header className={styles.chatHeader}>
                  <div>
                    <div className={styles.chatTitle}>
                      <strong>
                        {activeConv.assignedUser?.fullName
                          ? `Tư vấn viên: ${activeConv.assignedUser.fullName}`
                          : 'Tư vấn viên Showroom TrustCar'}
                      </strong>
                      <Tag color={activeConv.status === 'OPEN' ? 'green' : 'default'}>
                        {activeConv.status === 'OPEN' ? 'Đang hỗ trợ' : 'Đã đóng'}
                      </Tag>
                    </div>
                    <div className={styles.chatMeta}>
                      <span>Mã phiên: {activeConv.conversationCode}</span>
                      {activeConv.vehicleCode && (
                        <span>
                          <CarOutlined /> Xe quan tâm: <strong>{activeConv.vehicleCode}</strong>
                        </span>
                      )}
                    </div>
                  </div>
                </header>

                <div className={styles.messagesWrap} ref={msgListRef}>
                  {loadingDetail ? (
                    <div className={styles.loadingText}>Đang tải tin nhắn...</div>
                  ) : (
                    messages.map((msg) => {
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
                              <span>
                                {isCustomer ? activeConv.contactName || 'Bạn' : msg.senderName || 'Tư vấn viên'}
                              </span>
                              <time>{formatTime(msg.sentAt)}</time>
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
                    })
                  )}

                  {staffTyping && (
                    <div className={styles.typingIndicator}>{staffTyping} đang soạn tin nhắn...</div>
                  )}
                </div>

                <form className={styles.composer} onSubmit={handleSend}>
                  <Input.TextArea
                    value={draft}
                    onChange={(e) => handleDraftChange(e.target.value)}
                    onPressEnter={(e) => {
                      if (!e.shiftKey) {
                        e.preventDefault()
                        handleSend()
                      }
                    }}
                    placeholder="Nhập tin nhắn gửi cửa hàng (Enter để gửi, Shift+Enter xuống dòng)..."
                    autoSize={{ minRows: 1, maxRows: 4 }}
                    maxLength={2000}
                  />
                  <Button
                    type="primary"
                    icon={<SendOutlined />}
                    onClick={handleSend}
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

      <Modal
        title="Bắt đầu trò chuyện mới với tư vấn viên"
        open={newModalOpen}
        onCancel={() => setNewModalOpen(false)}
        footer={null}
        destroyOnHidden
      >
        <Form form={form} layout="vertical" onFinish={handleCreateNew}>
          <Form.Item
            name="customerName"
            label="Họ và tên"
            rules={[{ required: true, message: 'Vui lòng nhập họ tên' }]}
          >
            <Input placeholder="Nguyễn Văn A" maxLength={120} />
          </Form.Item>
          <Form.Item
            name="customerPhone"
            label="Số điện thoại (khuyến nghị)"
            rules={[
              {
                pattern: /^(0[3-9]\d{8}|\+84[3-9]\d{8})$/,
                message: 'Số điện thoại Việt Nam gồm 10 chữ số',
              },
            ]}
          >
            <Input placeholder="09xxxxxxxx" maxLength={12} />
          </Form.Item>
          <Form.Item name="initialMessage" label="Nội dung cần tư vấn">
            <Input.TextArea rows={3} placeholder="Nhập câu hỏi của bạn..." maxLength={1000} />
          </Form.Item>
          <Button type="primary" htmlType="submit" loading={creating} block>
            Bắt đầu trò chuyện
          </Button>
        </Form>
      </Modal>
    </div>
  )
}
