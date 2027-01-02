import { Bell, useUnreadMessages } from '@/ui/bell';
import { TabBar } from '@/ui/tabs';

export default function CoachLayout() {
  const unread = useUnreadMessages();
  return (
    <TabBar
      headerRight={() => <Bell />}
      tabs={[
        { name: 'today', title: 'Today', icon: 'today' },
        { name: 'schedule', title: 'Schedule', icon: 'calendar' },
        { name: 'batches', title: 'Batches', icon: 'people' },
        { name: 'inbox', title: 'Messages', icon: 'chatbubbles', badge: unread },
        { name: 'more', title: 'More', icon: 'menu' },
      ]}
    />
  );
}
