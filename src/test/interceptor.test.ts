import { describe, expect, it, beforeEach } from 'vitest'
import { http, HttpResponse } from 'msw'
import { api, getAccessToken, setAccessToken } from '../shared/api/httpClient'
import { extractAccountDeletionPendingDetails, normalizeApiError } from '../shared/errors/normalizeApiError'
import { seedBrowserSession, server } from './server'
import { useAuthStore } from '../features/auth/store/authStore'

describe('protected request interceptor', () => {
  beforeEach(() => { useAuthStore.getState().clearSession(); seedBrowserSession('refresh-old'); setAccessToken('expired') })
  it('shares one rotation request across concurrent 401 responses', async () => {
    let refreshCalls = 0
    let protectedCalls = 0
    server.use(
      http.get('http://localhost:8080/api/v1/protected', ({ request }) => { protectedCalls += 1; return request.headers.get('authorization') === 'Bearer access-rotated' ? HttpResponse.json({ ok: true }) : HttpResponse.json({}, { status: 401 }) }),
      http.post('http://localhost:8080/api/v1/auth/refresh', () => { refreshCalls += 1; return HttpResponse.json({ accessToken: 'access-rotated', refreshToken: null, tokenType: 'Bearer', expiresIn: 900, user: { id: 'owner', restaurantId: 'r1', restaurantCode: 'R1', restaurantName: 'R', name: 'Owner', email: 'owner@example.com', phone: null, role: 'OWNER', permissions: [] } }) }),
    )
    await Promise.all([api.get('/protected'), api.get('/protected')])
    expect(refreshCalls).toBe(1)
    expect(protectedCalls).toBe(4)
    expect(getAccessToken()).toBe('access-rotated')
  })
  it('does not refresh a business forbidden response and retries once at most', async () => {
    let refreshCalls = 0
    let calls = 0
    server.use(
      http.get('http://localhost:8080/api/v1/business-forbidden', () => { calls += 1; return HttpResponse.json({ success: false, code: 'FORBIDDEN', message: 'Access denied', fieldErrors: {}, timestamp: '' }, { status: 403 }) }),
      http.post('http://localhost:8080/api/v1/auth/refresh', () => { refreshCalls += 1; return HttpResponse.json({}, { status: 500 }) }),
    )
    await expect(api.get('/business-forbidden')).rejects.toBeTruthy()
    expect(refreshCalls).toBe(0)
    expect(calls).toBe(1)
    server.use(
      http.get('http://localhost:8080/api/v1/retry-once', () => { calls += 1; return HttpResponse.json({}, { status: 401 }) }),
      http.post('http://localhost:8080/api/v1/auth/refresh', () => { refreshCalls += 1; return HttpResponse.json({ accessToken: 'access-retry', refreshToken: null, tokenType: 'Bearer', expiresIn: 900, user: { id: 'owner', restaurantId: 'r1', restaurantCode: 'R1', restaurantName: 'R', name: 'Owner', email: 'owner@example.com', phone: null, role: 'OWNER', permissions: [] } }) }),
    )
    await expect(api.get('/retry-once')).rejects.toBeTruthy()
    expect(refreshCalls).toBe(1)
    expect(calls).toBe(3)
  })
  it('does not refresh on INVALID_CREDENTIALS from deletion-request and preserves the current session', async () => {
    let refreshCalls = 0
    let deleteCalls = 0
    setAccessToken('valid-token')
    server.use(
      http.post('http://localhost:8080/api/v1/auth/me/deletion-request', () => {
        deleteCalls += 1
        return HttpResponse.json(
          {
            success: false,
            code: 'INVALID_CREDENTIALS',
            message: 'Wrong password',
            fieldErrors: {},
            timestamp: '2026-11-30T05:00:00Z',
          },
          { status: 401 },
        )
      }),
      http.post('http://localhost:8080/api/v1/auth/refresh', () => {
        refreshCalls += 1
        return HttpResponse.json({}, { status: 500 })
      }),
    )
    await expect(api.post('/auth/me/deletion-request', { currentPassword: 'wrong' })).rejects.toBeTruthy()
    expect(deleteCalls).toBe(1)
    expect(refreshCalls).toBe(0)
    expect(getAccessToken()).toBe('valid-token')
  })
  it('clears session immediately without refreshing on 401 ACCOUNT_INACTIVE for a deleted or disabled user', async () => {
    let refreshCalls = 0
    useAuthStore.setState({
      status: 'authenticated',
      user: {
        id: 'waiter-1',
        restaurantId: 'r1',
        restaurantCode: 'R1',
        restaurantName: 'R',
        name: 'Waiter',
        email: 'waiter@example.com',
        phone: null,
        role: 'WAITER',
        permissions: [],
      },
    })
    setAccessToken('deleted-user-token')
    server.use(
      http.get('http://localhost:8080/api/v1/orders', () =>
        HttpResponse.json(
          {
            success: false,
            code: 'ACCOUNT_INACTIVE',
            message: 'Account inactive',
            fieldErrors: {},
            timestamp: '2026-12-01T00:00:00Z',
          },
          { status: 401 },
        ),
      ),
      http.post('http://localhost:8080/api/v1/auth/refresh', () => {
        refreshCalls += 1
        return HttpResponse.json({}, { status: 401 })
      }),
    )
    await expect(api.get('/orders')).rejects.toBeTruthy()
    expect(refreshCalls).toBe(0)
    expect(getAccessToken()).toBeNull()
    expect(useAuthStore.getState().status).toBe('unauthenticated')
    expect(useAuthStore.getState().user).toBeNull()
  })
  it('refreshes and retries deletion-preview when access token expired with UNAUTHORIZED', async () => {
    let refreshCalls = 0
    let previewCalls = 0
    server.use(
      http.get('http://localhost:8080/api/v1/auth/me/deletion-preview', ({ request }) => {
        previewCalls += 1
        if (request.headers.get('authorization') === 'Bearer access-fresh') {
          return HttpResponse.json({
            roleCode: 'WAITER',
            scope: 'USER_ONLY',
            gracePeriodDays: 30,
            scheduledPurgeAtPreview: '2026-12-30T05:00:00Z',
            willDeleteRestaurant: false,
            requiresRestaurantConfirmation: false,
            activeStaffCount: 0,
            hasActiveSubscription: true,
            subscriptionEndAt: '2027-01-15T16:59:59Z',
            pendingPurchaseCount: 0,
            openTableSessionCount: 0,
          })
        }
        return HttpResponse.json(
          { success: false, code: 'UNAUTHORIZED', message: 'Expired', fieldErrors: {}, timestamp: '' },
          { status: 401 },
        )
      }),
      http.post('http://localhost:8080/api/v1/auth/refresh', () => {
        refreshCalls += 1
        return HttpResponse.json({
          accessToken: 'access-fresh',
          refreshToken: null,
          tokenType: 'Bearer',
          expiresIn: 900,
          user: {
            id: 'waiter-1',
            restaurantId: 'r1',
            restaurantCode: 'R1',
            restaurantName: 'R',
            name: 'Waiter',
            email: 'waiter@example.com',
            phone: null,
            role: 'WAITER',
            permissions: [],
          },
        })
      }),
    )
    const response = await api.get('/auth/me/deletion-preview')
    expect(response.data.scope).toBe('USER_ONLY')
    expect(refreshCalls).toBe(1)
    expect(previewCalls).toBe(2)
  })
  it('extracts details and Retry-After seconds in normalizeApiError', async () => {
    server.use(
      http.post('http://localhost:8080/api/v1/auth/login', () =>
        HttpResponse.json(
          {
            success: false,
            code: 'ACCOUNT_DELETION_PENDING',
            message: 'Pending deletion',
            fieldErrors: {},
            timestamp: '2026-12-02T05:00:00Z',
            details: {
              scope: 'RESTAURANT_AND_ALL_USERS',
              scheduledPurgeAt: '2026-12-30T05:00:00Z',
            },
          },
          { status: 403 },
        ),
      ),
      http.post('http://localhost:8080/api/v1/auth/account-deletion/cancel', () =>
        HttpResponse.json(
          {
            success: false,
            code: 'LOGIN_TEMPORARILY_LOCKED',
            message: 'Locked',
            fieldErrors: {},
            timestamp: '2026-12-02T05:00:00Z',
          },
          { status: 429, headers: { 'Retry-After': '120' } },
        ),
      ),
    )

    try {
      await api.post('/auth/login', { email: 'owner@example.com', password: 'correct' })
      expect.unreachable()
    } catch (error) {
      const normalized = normalizeApiError(error)
      expect(normalized.status).toBe(403)
      expect(normalized.code).toBe('ACCOUNT_DELETION_PENDING')
      expect(extractAccountDeletionPendingDetails(normalized)).toEqual({
        scope: 'RESTAURANT_AND_ALL_USERS',
        scheduledPurgeAt: '2026-12-30T05:00:00Z',
      })
    }

    try {
      await api.post('/auth/account-deletion/cancel', { email: 'owner@example.com', password: 'wrong' })
      expect.unreachable()
    } catch (error) {
      const normalized = normalizeApiError(error)
      expect(normalized.status).toBe(429)
      expect(normalized.retryAfterSeconds).toBe(120)
      expect(normalized.message).toContain('2 phút')
    }
  })
})
