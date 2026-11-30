import { useState } from 'react'
import { Button, Form, Input, Modal } from 'antd'
import { SearchOutlined } from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'
import { inspectionPath, isInspectionId } from '../data/inspectionForm'

export default function InspectionLookup({ open, onClose }) {
  const navigate = useNavigate()
  const [error, setError] = useState(null)
  function lookup({ reference }) {
    const id = (reference || '').trim().split(/[?#]/)[0].split('/').filter(Boolean).at(-1)
    if (!isInspectionId(id)) {
      setError('Nhập mã biên bản gồm 24 ký tự hoặc dán đường dẫn đã nhận.')
      return
    }
    onClose()
    navigate(inspectionPath(id))
  }
  return (
    <Modal title="Mở biên bản theo mã" open={open} onCancel={onClose} footer={null} destroyOnHidden centered
      afterOpenChange={(visible) => { if (!visible) setError(null) }}>
      <Form name="inspection-record" layout="vertical" onFinish={lookup}>
        <Form.Item name="reference" label="Mã hoặc đường dẫn biên bản"
          validateStatus={error ? 'error' : ''} help={error}>
          <Input autoComplete="off" autoFocus onChange={() => setError(null)} />
        </Form.Item>
        <Button icon={<SearchOutlined />} htmlType="submit" type="primary">Mở biên bản</Button>
      </Form>
    </Modal>
  )
}
