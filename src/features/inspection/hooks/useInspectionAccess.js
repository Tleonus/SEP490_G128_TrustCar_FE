import { useCallback, useEffect, useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import api from '../../../services/api'
import { ROLES } from '../../../constants/roles'
import { rolesOf } from '../../../utils/roles'

const defaultPermissions = {
  [ROLES.MANAGER]: ['inspection:read'],
  [ROLES.INSPECTOR_STAFF]: ['inspection:read', 'inspection:write', 'inspection:submit'],
  [ROLES.SALES_STAFF]: ['inspection:read'],
}

export function inspectionPermissions(user) {
  const roles = rolesOf(user)
  const populated = user?.roles?.filter((role) => Array.isArray(role?.permissions)) ?? []
  const granted = populated.length
    ? populated.flatMap((role) => role.permissions)
    : user?.role?.permissions ?? roles.flatMap((role) => defaultPermissions[role] ?? [])
  const permissions = new Set(user?.permissions ?? granted)
  const inspector = roles.includes(ROLES.INSPECTOR_STAFF)
  const canRead = permissions.has('inspection:read')
  return {
    read: inspector && canRead,
    write: inspector && permissions.has('inspection:write'),
    submit: inspector && permissions.has('inspection:submit'),
    certificates: canRead && roles.some((role) => Object.hasOwn(defaultPermissions, role)),
  }
}

export function useInspectionSession(user) {
  const userId = user?._id ?? user?.id
  const [request, setRequest] = useState(0)
  const [response, setResponse] = useState(null)
  const retry = useCallback(() => setRequest((value) => value + 1), [])

  useEffect(() => {
    if (!userId) return
    let active = true
    api.get('/auth/me')
      .then(({ data }) => {
        if (active) setResponse({ userId, request, profile: data?.data })
      })
      .catch(() => {
        if (active) setResponse({ userId, request, error: 'Không tải được quyền kiểm định của tài khoản.' })
      })
    return () => { active = false }
  }, [userId, request])

  return useMemo(() => {
    const current = response?.userId === userId && response?.request === request ? response : null
    const profile = current?.profile
    return {
      ...inspectionPermissions(profile),
      ready: Boolean(profile),
      loading: !current,
      error: current?.error ?? (current && !profile ? 'Không tải được quyền kiểm định của tài khoản.' : null),
      retry,
      actor: profile?._id ?? profile?.id ?? userId,
    }
  }, [request, response, retry, userId])
}

export function useInspectionAccess() {
  return useOutletContext()
}
