import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { TextInput } from 'react-native';
import { api } from '@/api/client';
import { Button } from '@/ui/components';
import VerifyScreen from '../../app/(auth)/verify';

jest.mock('expo-router', () => ({
  router: { replace: jest.fn() },
  Stack: { Screen: () => null },
  useLocalSearchParams: () => ({ phone: '9812345678', purpose: 'claim', challengeId: 'first' }),
}));
jest.mock('@/state/session', () => ({ useSession: () => ({ signIn: jest.fn() }) }));

// No expiry timer, which would keep the test process waiting.
const queries = new QueryClient({ defaultOptions: { mutations: { gcTime: Infinity } } });

const press = (screen: ReactTestRenderer, label: string) =>
  act(async () => {
    await screen.root.findAllByType(Button).find((button) => button.props.label === label)!.props.onPress();
    // The answer reaches the screen a moment later.
    await new Promise((resolve) => setTimeout(resolve, 20));
  });

it('verifies with the newest code after a resend', async () => {
  const post = jest.spyOn(api, 'post').mockResolvedValueOnce({ challengeId: 'second' });
  let screen!: ReactTestRenderer;
  await act(async () => {
    screen = create(
      <QueryClientProvider client={queries}>
        <VerifyScreen />
      </QueryClientProvider>,
    );
  });

  await press(screen, 'Send a new code');
  expect(post).toHaveBeenLastCalledWith('/api/v1/auth/resend', { challengeId: 'first' }, true);

  post.mockResolvedValueOnce({ account: { needsAccountType: false } });
  await act(async () => screen.root.findByType(TextInput).props.onChangeText('123456'));
  await press(screen, 'Continue');
  expect(post).toHaveBeenLastCalledWith(
    '/api/v1/auth/verify',
    { phone: '9812345678', code: '123456', purpose: 'claim', challengeId: 'second' },
    true,
  );
  act(() => screen.unmount());
});
