import Router from 'next/router'

export async function api(path, method = 'GET', body) {
  const isForm = body instanceof FormData
  const headers = body && !isForm ? { 'Content-Type': 'application/json' } : {}

  let res, data
  try {
    res = await fetch('/api' + path, { method, headers, body: isForm ? body : body && JSON.stringify(body) })
    data = await res.json()
  } catch {
    throw new Error('Can not reach the backend. Check that it is running')
  }
  if (res.status === 401) Router.push(path.startsWith('/admin') ? '/admin/login' : '/')
  if (!res.ok) throw new Error(data.message)
  return data
}

// Where to go after signing in
export function getNextPage(status) {
  if (status.missing) return '/signup?step=1'
  if (!status.onboarded) return '/signup?step=4'
  return status.active ? '/discover' : '/missions'
}
