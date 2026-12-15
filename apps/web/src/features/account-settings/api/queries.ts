import { useQuery } from '@tanstack/react-query';
import { accountApi } from '@/features/account-settings/api/api';
import { meKeys } from '@/shared/query/keys';

export function useMe() {
  return useQuery({ queryKey: meKeys.profile, queryFn: accountApi.me });
}

export function useIdentities() {
  return useQuery({
    queryKey: meKeys.identities,
    queryFn: accountApi.identities,
  });
}

export function useDeviceSessions() {
  return useQuery({ queryKey: meKeys.sessions, queryFn: accountApi.sessions });
}
