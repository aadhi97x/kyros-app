import { Redirect } from 'expo-router';
import { useSession } from '@/state/session';
import { Loading } from '@/ui/components';

/** Opens the app on the side this person uses. */
export default function Index() {
  const { account, loading, side } = useSession();
  if (loading) return <Loading />;
  if (!account) return <Redirect href="/(auth)/sign-in" />;
  return <Redirect href={side === 'CLUB' ? '/(coach)/today' : '/(member)/home'} />;
}
