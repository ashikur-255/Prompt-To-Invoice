import { configureStore, createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { baseApi } from '../../services/api';
import type { AuthUser, OrganizationSummary } from '@prompttoinvoice/shared-types';

interface AuthState {
  user: AuthUser | null;
  organizations: OrganizationSummary[];
  activeOrganizationId: string | null;
}

const initialState: AuthState = {
  user: null,
  organizations: [],
  activeOrganizationId:
    typeof window !== 'undefined' ? localStorage.getItem('pti_active_org_id') : null,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setSession(
      state,
      action: PayloadAction<{ user: AuthUser; organizations: OrganizationSummary[] }>,
    ) {
      state.user = action.payload.user;
      state.organizations = action.payload.organizations;
      if (
        !state.activeOrganizationId ||
        !action.payload.organizations.some((o) => o.id === state.activeOrganizationId)
      ) {
        state.activeOrganizationId = action.payload.organizations[0]?.id ?? null;
      }
      if (state.activeOrganizationId && typeof window !== 'undefined') {
        localStorage.setItem('pti_active_org_id', state.activeOrganizationId);
      }
    },
    setActiveOrganization(state, action: PayloadAction<string>) {
      state.activeOrganizationId = action.payload;
      if (typeof window !== 'undefined') {
        localStorage.setItem('pti_active_org_id', action.payload);
      }
    },
    clearSession(state) {
      state.user = null;
      state.organizations = [];
      state.activeOrganizationId = null;
      if (typeof window !== 'undefined') {
        localStorage.removeItem('pti_active_org_id');
      }
    },
  },
});

export const { setSession, setActiveOrganization, clearSession } = authSlice.actions;

export const store = configureStore({
  reducer: {
    auth: authSlice.reducer,
    [baseApi.reducerPath]: baseApi.reducer,
  },
  middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(baseApi.middleware),
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
