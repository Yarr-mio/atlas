import {
  OAuthConsentContext,
  type OAuthConsentDecisionInput,
  OAuthConsentDecisionResponse,
  OAuthSwitchAccountResponse,
} from '@polaris/schema';
import { apiRequest } from '@/shared/api-client';

export const oauthConsentApi = {
  getContext: (search: string) =>
    apiRequest(`/oauth/consent-context${search}`, OAuthConsentContext),
  decide: (input: OAuthConsentDecisionInput) =>
    apiRequest('/oauth/authorize/decision', OAuthConsentDecisionResponse, {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  switchAccount: (returnTo: string) =>
    apiRequest('/oauth/switch-account', OAuthSwitchAccountResponse, {
      method: 'POST',
      body: JSON.stringify({ returnTo }),
    }),
};
