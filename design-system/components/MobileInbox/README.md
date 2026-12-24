# MobileInbox
The new Inbox tab holds Chats (with sellers and experts) and Notifications. A chat thread pins the order or booking it is about, shows system messages inline (status changes), and offers quick replies and photo attach. Notifications are grouped by day and each opens what it is about. Unread count on the tab.

**Built.** Three segments: Chats, Notifications, Support. **Notifications** keeps a copy of every push sent to the customer (orders, transfers, support replies, bookings; not chat messages, which have their own list), grouped Today and Earlier, each row opening what it is about, unread dots clearing after the list has been open for a moment. It is kept even when push is off or it was sent in quiet hours. Needs `supabase/deploy/notifications-feed.sql`; until then the list is empty.

**As built.** The inbox has three tabs: Chats, Notifications and Support (the preview shows two). Unread dots mark rows; the tab badge counts chats and support replies, not notifications. Each tab has its own empty, skeleton and error state.

**Chat photos, as built.** The customer can add up to 3 photos to a message in order chat; the seller sees them in Seller. A photo sent alone carries the word "Photo". Needs `supabase/deploy/customer-screens.sql`; until then the button is hidden.
