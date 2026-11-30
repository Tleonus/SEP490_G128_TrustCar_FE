import api from '../../../services/api'

// ── Public Blog API (/public/blog) ───────────────────────────────────────────

export async function fetchPublicBlog(params = {}) {
  const res = await api.get('/public/blog', { params })
  return {
    data: res.data?.data || { items: [], promoStrip: null, featured: [], counts: { totalPublished: 0, byCategory: {} } },
    meta: res.data?.meta || { page: 1, limit: 9, total: 0, totalPages: 1 },
  }
}

export async function fetchPublicBlogDetail(slug) {
  const res = await api.get(`/public/blog/${encodeURIComponent(slug)}`)
  return res.data?.data || { post: null, related: [] }
}

// ── Admin Blog Management API (/manage/blog) ─────────────────────────────────

export async function fetchBlogStats() {
  const res = await api.get('/manage/blog/stats')
  return res.data?.data || {}
}

export async function fetchAdminBlogPosts(params = {}) {
  const res = await api.get('/manage/blog/posts', { params })
  return {
    items: res.data?.data || [],
    meta: res.data?.meta || { page: 1, limit: 10, total: 0, totalPages: 1 },
  }
}

export async function fetchAdminBlogPost(id) {
  const res = await api.get(`/manage/blog/posts/${encodeURIComponent(id)}`)
  return res.data?.data || null
}

export async function createBlogPost(payload) {
  const res = await api.post('/manage/blog/posts', payload)
  return res.data?.data
}

export async function updateBlogPost(id, payload) {
  const res = await api.put(`/manage/blog/posts/${encodeURIComponent(id)}`, payload)
  return res.data?.data
}

export async function updateBlogPostStatus(id, status) {
  const res = await api.patch(`/manage/blog/posts/${encodeURIComponent(id)}/status`, { status })
  return res.data?.data
}

export async function toggleBlogPostPin(id, payload) {
  const res = await api.patch(`/manage/blog/posts/${encodeURIComponent(id)}/pin`, payload)
  return res.data?.data
}

export async function deleteBlogPost(id) {
  const res = await api.delete(`/manage/blog/posts/${encodeURIComponent(id)}`)
  return res.data?.data
}

// ── External API / RSS Sources ───────────────────────────────────────────────

export async function fetchBlogSources() {
  const res = await api.get('/manage/blog/sources')
  return res.data?.data || { sources: [], logs: [] }
}

export async function createBlogSource(payload) {
  const res = await api.post('/manage/blog/sources', payload)
  return res.data?.data
}

export async function updateBlogSource(id, payload) {
  const res = await api.put(`/manage/blog/sources/${encodeURIComponent(id)}`, payload)
  return res.data?.data
}

export async function deleteBlogSource(id) {
  const res = await api.delete(`/manage/blog/sources/${encodeURIComponent(id)}`)
  return res.data?.data
}

export async function syncSingleBlogSource(id) {
  const res = await api.post(`/manage/blog/sources/${encodeURIComponent(id)}/sync`, {}, { timeout: 30000 })
  return res.data
}

export async function syncAllBlogSources() {
  const res = await api.post('/manage/blog/sources/sync-all', {}, { timeout: 45000 })
  return res.data
}

export async function fetchSelectableCars() {
  const res = await api.get('/public/cars', { params: { limit: 30 } })
  const list = res.data?.data?.items || res.data?.data || []
  return Array.isArray(list) ? list : []
}
