import { baseApi } from './api';
import type { AuthUser, OrganizationSummary, AIExtractedInvoice } from '@prompttoinvoice/shared-types';
import type { InvoiceCalculationResult } from '@prompttoinvoice/invoice-engine';

export interface AuthResponse {
  user: AuthUser;
  organizations: OrganizationSummary[];
}

export const endpointsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    me: builder.query<AuthResponse, void>({
      query: () => '/auth/me',
      transformResponse: (res: { data: AuthResponse }) => res.data,
      providesTags: ['Auth'],
    }),
    login: builder.mutation<AuthResponse, { email: string; password: string; totpCode?: string }>({
      query: (body) => ({ url: '/auth/login', method: 'POST', body }),
      transformResponse: (res: { data: AuthResponse }) => res.data,
      invalidatesTags: ['Auth'],
    }),
    register: builder.mutation<
      AuthResponse,
      { email: string; password: string; firstName: string; lastName: string; organizationName?: string }
    >({
      query: (body) => ({ url: '/auth/register', method: 'POST', body }),
      transformResponse: (res: { data: AuthResponse }) => res.data,
      invalidatesTags: ['Auth'],
    }),
    logout: builder.mutation<{ loggedOut: boolean }, void>({
      query: () => ({ url: '/auth/logout', method: 'POST' }),
      invalidatesTags: ['Auth'],
    }),
    verifyEmail: builder.mutation<{ verified: boolean }, { token: string }>({
      query: (body) => ({ url: '/auth/verify-email', method: 'POST', body }),
      transformResponse: (res: { data: { verified: boolean } }) => res.data,
      invalidatesTags: ['Auth'],
    }),
    forgotPassword: builder.mutation<{ sent: boolean; resetTokenDevOnly?: string }, { email: string }>({
      query: (body) => ({ url: '/auth/forgot-password', method: 'POST', body }),
      transformResponse: (res: { data: { sent: boolean; resetTokenDevOnly?: string } }) => res.data,
    }),
    resetPassword: builder.mutation<{ reset: boolean }, { token: string; newPassword: string }>({
      query: (body) => ({ url: '/auth/reset-password', method: 'POST', body }),
      transformResponse: (res: { data: { reset: boolean } }) => res.data,
    }),
    setupMfa: builder.mutation<{ secret: string; otpauthUrl: string }, void>({
      query: () => ({ url: '/auth/mfa/setup', method: 'POST' }),
      transformResponse: (res: { data: { secret: string; otpauthUrl: string } }) => res.data,
    }),
    enableMfa: builder.mutation<{ mfaEnabled: boolean }, { code: string }>({
      query: (body) => ({ url: '/auth/mfa/enable', method: 'POST', body }),
      transformResponse: (res: { data: { mfaEnabled: boolean } }) => res.data,
      invalidatesTags: ['Auth'],
    }),
    listSessions: builder.query<any[], void>({
      query: () => '/auth/sessions',
      transformResponse: (res: { data: any[] }) => res.data,
      providesTags: ['Auth'],
    }),
    revokeSession: builder.mutation<{ revoked: boolean }, string>({
      query: (id) => ({ url: `/auth/sessions/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Auth'],
    }),
    createOrganization: builder.mutation<{ id: string; name: string; slug: string }, { name: string }>({
      query: (body) => ({ url: '/organizations', method: 'POST', body }),
      transformResponse: (res: { data: { id: string; name: string; slug: string } }) => res.data,
      invalidatesTags: ['Auth', 'Organizations'],
    }),
    listBusinessProfiles: builder.query<any[], void>({
      query: () => '/business-profiles',
      transformResponse: (res: { data: any[] }) => res.data,
      providesTags: ['BusinessProfiles'],
    }),
    createBusinessProfile: builder.mutation<any, Record<string, unknown>>({
      query: (body) => ({ url: '/business-profiles', method: 'POST', body }),
      transformResponse: (res: { data: any }) => res.data,
      invalidatesTags: ['BusinessProfiles'],
    }),
    listClients: builder.query<{ items: any[]; meta: any }, { search?: string; page?: number }>({
      query: (params) => ({ url: '/clients', params }),
      transformResponse: (res: { data: { items: any[]; meta: any } }) => res.data,
      providesTags: ['Clients'],
    }),
    createClient: builder.mutation<any, Record<string, unknown>>({
      query: (body) => ({ url: '/clients', method: 'POST', body }),
      transformResponse: (res: { data: any }) => res.data,
      invalidatesTags: ['Clients'],
    }),
    archiveClient: builder.mutation<any, string>({
      query: (id) => ({ url: `/clients/${id}/archive`, method: 'POST' }),
      invalidatesTags: ['Clients'],
    }),
    getClient: builder.query<any, string>({
      query: (id) => `/clients/${id}`,
      transformResponse: (res: { data: any }) => res.data,
      providesTags: ['Clients'],
    }),
    duplicateInvoice: builder.mutation<any, string>({
      query: (id) => ({ url: `/invoices/${id}/duplicate`, method: 'POST' }),
      transformResponse: (res: { data: any }) => res.data,
      invalidatesTags: ['Invoices'],
    }),
    listPayments: builder.query<{ items: any[]; meta: any }, { page?: number }>({
      query: (params) => ({ url: '/payments', params }),
      transformResponse: (res: { data: { items: any[]; meta: any } }) => res.data,
      providesTags: ['Payments'],
    }),
    listTeamActivity: builder.query<any[], void>({
      query: () => '/team/activity',
      transformResponse: (res: { data: any[] }) => res.data,
      providesTags: ['Team'],
    }),
    listInvoices: builder.query<{ items: any[]; meta: any }, { search?: string; status?: string; currency?: string }>({
      query: (params) => ({ url: '/invoices', params }),
      transformResponse: (res: { data: { items: any[]; meta: any } }) => res.data,
      providesTags: ['Invoices'],
    }),
    getInvoice: builder.query<any, string>({
      query: (id) => `/invoices/${id}`,
      transformResponse: (res: { data: any }) => res.data,
      providesTags: ['Invoices'],
    }),
    createInvoice: builder.mutation<any, Record<string, unknown>>({
      query: (body) => ({ url: '/invoices', method: 'POST', body }),
      transformResponse: (res: { data: any }) => res.data,
      invalidatesTags: ['Invoices', 'Analytics'],
    }),
    issueInvoice: builder.mutation<any, string>({
      query: (id) => ({ url: `/invoices/${id}/issue`, method: 'POST' }),
      transformResponse: (res: { data: any }) => res.data,
      invalidatesTags: ['Invoices', 'Analytics'],
    }),
    voidInvoice: builder.mutation<any, string>({
      query: (id) => ({ url: `/invoices/${id}/void`, method: 'POST' }),
      transformResponse: (res: { data: any }) => res.data,
      invalidatesTags: ['Invoices', 'Analytics'],
    }),
    sendInvoiceEmail: builder.mutation<any, { id: string; recipientEmail?: string }>({
      query: ({ id, recipientEmail }) => ({
        url: `/invoices/${id}/send`,
        method: 'POST',
        body: { recipientEmail },
      }),
      invalidatesTags: ['Invoices'],
    }),
    generateAiInvoice: builder.mutation<
      {
        aiGenerationId: string;
        model: string;
        extracted: AIExtractedInvoice;
        matchedClient: { id: string; name: string; email?: string } | null;
        issueDate: string;
        dueDate: string;
        calculation: InvoiceCalculationResult | null;
      },
      { prompt: string; currentDraft?: Record<string, unknown> }
    >({
      query: (body) => ({ url: '/ai/generate-invoice', method: 'POST', body }),
      transformResponse: (res: { data: any }) => res.data,
    }),
    recordPayment: builder.mutation<any, { invoiceId: string; amount: string; method?: string; notes?: string }>({
      query: ({ invoiceId, ...body }) => ({
        url: `/payments/invoices/${invoiceId}/record`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Invoices', 'Payments', 'Analytics'],
    }),
    getPublicInvoice: builder.query<any, string>({
      query: (token) => `/payments/public/${token}`,
      transformResponse: (res: { data: any }) => res.data,
    }),
    getDashboard: builder.query<any, { currency?: 'USD' | 'EUR' }>({
      query: (params) => ({ url: '/analytics/dashboard', params }),
      transformResponse: (res: { data: any }) => res.data,
      providesTags: ['Analytics'],
    }),
    listPlans: builder.query<any[], void>({
      query: () => '/subscriptions/plans',
      transformResponse: (res: { data: any[] }) => res.data,
      providesTags: ['Plans'],
    }),
    getCurrentPlan: builder.query<any, void>({
      query: () => '/subscriptions/current',
      transformResponse: (res: { data: any }) => res.data,
      providesTags: ['Subscriptions'],
    }),
    changePlan: builder.mutation<any, { planCode: string }>({
      query: (body) => ({ url: '/subscriptions/change-plan', method: 'POST', body }),
      invalidatesTags: ['Subscriptions'],
    }),
    requestPlan: builder.mutation<
      any,
      {
        planCode: string;
        paymentReference?: string;
        paymentMethod?: string;
        cardLast4?: string;
        cardBrand?: string;
        cardholderName?: string;
        billingEmail?: string;
        notes?: string;
      }
    >({
      query: (body) => ({ url: '/subscriptions/request-plan', method: 'POST', body }),
      transformResponse: (res: { data: any }) => res.data,
      invalidatesTags: ['Subscriptions'],
    }),
    payPublicInvoice: builder.mutation<
      any,
      {
        token: string;
        amount?: string;
        method?: 'CARD' | 'BANK_TRANSFER';
        cardLast4?: string;
        cardBrand?: string;
        cardholderName?: string;
      }
    >({
      query: ({ token, ...body }) => ({
        url: `/payments/public/${token}/pay`,
        method: 'POST',
        body,
      }),
      transformResponse: (res: { data: any }) => res.data,
    }),
    getSubscriptionHistory: builder.query<any[], void>({
      query: () => '/subscriptions/history',
      transformResponse: (res: { data: any[] }) => res.data,
      providesTags: ['Subscriptions'],
    }),
    listTeamMembers: builder.query<any[], void>({
      query: () => '/team/members',
      transformResponse: (res: { data: any[] }) => res.data,
      providesTags: ['Team'],
    }),
    inviteTeamMember: builder.mutation<any, { email: string; role: string }>({
      query: (body) => ({ url: '/team/invitations', method: 'POST', body }),
      invalidatesTags: ['Team'],
    }),
    getAdminOverview: builder.query<any, { days?: number } | void>({
      query: (params) => ({ url: '/admin/overview', params: params || undefined }),
      transformResponse: (res: { data: any }) => res.data,
      providesTags: ['Admin'],
    }),
    listAdminOrganizations: builder.query<any, { search?: string; status?: string; planCode?: string } | void>({
      query: (params) => ({ url: '/admin/organizations', params: params || undefined }),
      transformResponse: (res: { data: any }) => res.data,
      providesTags: ['Admin'],
    }),
    getAdminOrganizationDetail: builder.query<any, string>({
      query: (id) => `/admin/organizations/${id}`,
      transformResponse: (res: { data: any }) => res.data,
      providesTags: ['Admin'],
    }),
    suspendAdminOrganization: builder.mutation<any, { id: string; reason: string }>({
      query: ({ id, reason }) => ({ url: `/admin/organizations/${id}/suspend`, method: 'POST', body: { reason } }),
      invalidatesTags: ['Admin'],
    }),
    reactivateAdminOrganization: builder.mutation<any, string>({
      query: (id) => ({ url: `/admin/organizations/${id}/reactivate`, method: 'POST' }),
      invalidatesTags: ['Admin'],
    }),
    listAdminUsers: builder.query<any, { search?: string; status?: string } | void>({
      query: (params) => ({ url: '/admin/users', params: params || undefined }),
      transformResponse: (res: { data: any }) => res.data,
      providesTags: ['Admin'],
    }),
    suspendAdminUser: builder.mutation<any, { id: string; reason: string }>({
      query: ({ id, reason }) => ({ url: `/admin/users/${id}/suspend`, method: 'POST', body: { reason } }),
      invalidatesTags: ['Admin'],
    }),
    reactivateAdminUser: builder.mutation<any, string>({
      query: (id) => ({ url: `/admin/users/${id}/reactivate`, method: 'POST' }),
      invalidatesTags: ['Admin'],
    }),
    revokeAdminUserSessions: builder.mutation<any, string>({
      query: (id) => ({ url: `/admin/users/${id}/sessions`, method: 'DELETE' }),
      invalidatesTags: ['Admin'],
    }),
    listAdminPlans: builder.query<any[], void>({
      query: () => '/admin/plans',
      transformResponse: (res: { data: any[] }) => res.data,
      providesTags: ['Admin'],
    }),
    updateAdminPlan: builder.mutation<
      any,
      {
        id: string;
        name?: string;
        description?: string;
        monthlyPriceCents?: number | null;
        isActive?: boolean;
        features?: Array<{ featureKey: string; limitValue?: number | null; booleanValue?: boolean | null }>;
      }
    >({
      query: ({ id, ...body }) => ({ url: `/admin/plans/${id}`, method: 'PATCH', body }),
      invalidatesTags: ['Admin', 'Plans', 'Subscriptions'],
    }),
    listAdminPlatformPayments: builder.query<any[], void>({
      query: () => '/admin/platform-payments',
      transformResponse: (res: { data: any[] }) => res.data,
      providesTags: ['Admin'],
    }),
    getAdminAiUsage: builder.query<any, void>({
      query: () => '/admin/ai-usage',
      transformResponse: (res: { data: any }) => res.data,
      providesTags: ['Admin'],
    }),
    getAdminSecurity: builder.query<any, void>({
      query: () => '/admin/security',
      transformResponse: (res: { data: any }) => res.data,
      providesTags: ['Admin'],
    }),
    getAdminIntegrations: builder.query<any, void>({
      query: () => '/admin/integrations',
      transformResponse: (res: { data: any }) => res.data,
      providesTags: ['Admin'],
    }),
    getPlatformStatus: builder.query<
      {
        platformName: string;
        maintenanceMode: boolean;
        maintenanceMessage: string;
        updatedAt: string | null;
      },
      void
    >({
      query: () => '/health/platform-status',
      transformResponse: (res: {
        data: {
          platformName: string;
          maintenanceMode: boolean;
          maintenanceMessage: string;
          updatedAt: string | null;
        };
      }) => res.data,
      providesTags: ['Admin'],
    }),
    updateAdminSettings: builder.mutation<any, Record<string, unknown>>({
      query: (body) => ({ url: '/admin/settings', method: 'POST', body }),
      invalidatesTags: ['Admin'],
    }),
    listAdminAuditLogs: builder.query<any[], { search?: string } | void>({
      query: (params) => ({ url: '/admin/audit-logs', params: params || undefined }),
      transformResponse: (res: { data: any[] }) => res.data,
      providesTags: ['Admin'],
    }),
    listAdminSubscriptions: builder.query<any[], void>({
      query: () => '/admin/subscriptions',
      transformResponse: (res: { data: any[] }) => res.data,
      providesTags: ['Admin'],
    }),
    approveAdminSubscription: builder.mutation<any, string>({
      query: (id) => ({ url: `/admin/subscriptions/${id}/approve`, method: 'POST' }),
      invalidatesTags: ['Admin', 'Subscriptions'],
    }),
    revokeAdminSubscription: builder.mutation<any, { id: string; reason?: string } | string>({
      query: (arg) => {
        const id = typeof arg === 'string' ? arg : arg.id;
        const reason = typeof arg === 'string' ? undefined : arg.reason;
        return { url: `/admin/subscriptions/${id}/revoke`, method: 'POST', body: { reason } };
      },
      invalidatesTags: ['Admin', 'Subscriptions'],
    }),
    listAdminPayments: builder.query<any[], void>({
      query: () => '/admin/payments',
      transformResponse: (res: { data: any[] }) => res.data,
      providesTags: ['Admin'],
    }),
  }),
});

export const {
  useMeQuery,
  useLoginMutation,
  useRegisterMutation,
  useLogoutMutation,
  useVerifyEmailMutation,
  useForgotPasswordMutation,
  useResetPasswordMutation,
  useSetupMfaMutation,
  useEnableMfaMutation,
  useListSessionsQuery,
  useRevokeSessionMutation,
  useCreateOrganizationMutation,
  useListBusinessProfilesQuery,
  useCreateBusinessProfileMutation,
  useListClientsQuery,
  useGetClientQuery,
  useCreateClientMutation,
  useArchiveClientMutation,
  useListInvoicesQuery,
  useGetInvoiceQuery,
  useCreateInvoiceMutation,
  useIssueInvoiceMutation,
  useVoidInvoiceMutation,
  useDuplicateInvoiceMutation,
  useSendInvoiceEmailMutation,
  useGenerateAiInvoiceMutation,
  useListPaymentsQuery,
  useRecordPaymentMutation,
  useGetPublicInvoiceQuery,
  usePayPublicInvoiceMutation,
  useGetDashboardQuery,
  useListPlansQuery,
  useGetCurrentPlanQuery,
  useChangePlanMutation,
  useRequestPlanMutation,
  useGetSubscriptionHistoryQuery,
  useListTeamMembersQuery,
  useInviteTeamMemberMutation,
  useListTeamActivityQuery,
  useGetAdminOverviewQuery,
  useListAdminOrganizationsQuery,
  useGetAdminOrganizationDetailQuery,
  useSuspendAdminOrganizationMutation,
  useReactivateAdminOrganizationMutation,
  useListAdminUsersQuery,
  useSuspendAdminUserMutation,
  useReactivateAdminUserMutation,
  useRevokeAdminUserSessionsMutation,
  useListAdminPlansQuery,
  useUpdateAdminPlanMutation,
  useListAdminPlatformPaymentsQuery,
  useGetAdminAiUsageQuery,
  useGetAdminSecurityQuery,
  useGetAdminIntegrationsQuery,
  useGetPlatformStatusQuery,
  useUpdateAdminSettingsMutation,
  useListAdminAuditLogsQuery,
  useListAdminSubscriptionsQuery,
  useApproveAdminSubscriptionMutation,
  useRevokeAdminSubscriptionMutation,
  useListAdminPaymentsQuery,
} = endpointsApi;
