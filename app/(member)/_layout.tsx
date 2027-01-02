import { Bell, useUnreadMessages } from '@/ui/bell';
import { TabBar } from '@/ui/tabs';

export default function MemberLayout() {
  const unread = useUnreadMessages();
  return (
    <TabBar
      headerRight={() => <Bell />}
      tabs={[
        { name: 'home', title: 'Home', icon: 'home' },
        { name: 'clubs', title: 'Clubs', icon: 'football' },
        { name: 'turf', title: 'Turf', icon: 'calendar' },
        { name: 'messages', title: 'Messages', icon: 'chatbubbles', badge: unread },
        { name: 'family', title: 'Family', icon: 'people' },
      ]}
    />
  );
}
