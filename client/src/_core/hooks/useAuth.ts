import { trpc } from "@/lib/trpc";
import { startLogin } from "@/const";
export function useAuth() {
  const me = trpc.auth.me.useQuery(undefined, { retry: false });
  const utils = trpc.useUtils();
  const logoutMutation = trpc.auth.logout.useMutation({ onSuccess: () => utils.auth.me.invalidate() });
  return { user: me.data ?? null, loading: me.isLoading, error: me.error ?? null, isAuthenticated: Boolean(me.data), logout: () => logoutMutation.mutateAsync(), startLogin };
}
