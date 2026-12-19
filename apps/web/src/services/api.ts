import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';

export const baseApi = createApi({
  reducerPath: 'api',
  baseQuery: fetchBaseQuery({
    baseUrl: '/api/v1',
    credentials: 'include',
    prepareHeaders: (headers, { getState }) => {
      const state = getState() as {
        auth?: {
          activeOrganizationId?: string | null;
          organizations?: Array<{ id: string }>;
        };
      };
      const reduxOrgId =
        state?.auth?.activeOrganizationId || state?.auth?.organizations?.[0]?.id || null;
      const activeOrgId = reduxOrgId || localStorage.getItem('pti_active_org_id');
      if (activeOrgId) {
        headers.set('x-organization-id', activeOrgId);
      }
      return headers;
    },
  }),
  tagTypes: [
    'Auth',
    'Organizations',
    'BusinessProfiles',
    'Clients',
    'Invoices',
    'Payments',
    'Plans',
    'Subscriptions',
    'Analytics',
    'Team',
    'Admin',
  ],
  endpoints: (builder) => ({
    getHealth: builder.query<{ status: string; database: string; uptimeSeconds: number }, void>({
      query: () => '/health',
      transformResponse: (res: { data: { status: string; database: string; uptimeSeconds: number } }) =>
        res.data,
    }),
  }),
});

export const { useGetHealthQuery } = baseApi;
