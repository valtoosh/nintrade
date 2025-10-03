import { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';
import { games } from './GameData';

const Chat = ({ isOpen, onClose, selectedUser, onUnreadCountChange, unreadMessages, distanceRange = '25' }) => {
  const [profileId, setProfileId] = useState(null);
  const [chatUsers, setChatUsers] = useState([]);
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [selectedChatUser, setSelectedChatUser] = useState(selectedUser);
  const [loading, setLoading] = useState(false);
  const [isFetching, setIsFetching] = useState(false);

  // Distance calculation functions
  const calculateDistance = (lat1, lon1, lat2, lon2) => {
    const R = 6371; // Earth's radius in km
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
              Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
              Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  };

  const toRad = (value) => value * Math.PI / 180;

  useEffect(() => {
    const getUser = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        setProfileId(user?.id || null);
        console.log('Chat: profileId set to', user?.id || 'null');
      } catch (err) {
        console.error('Chat: Auth error:', err.message);
      }
    };
    getUser();
  }, []);

  useEffect(() => {
    if (!profileId) return;

    console.log('Chat: Setting up Supabase subscription for profileId:', profileId);
    const subscription = supabase
      .channel('messages')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `receiver_id=eq.${profileId}` },
        async payload => {
          const newMessage = payload.new;
          const senderId = newMessage.sender_id;
          console.log('Chat: New message received:', newMessage);

          try {
            let updatedUsers = [...chatUsers];
            const senderIndex = updatedUsers.findIndex(user => user.id === senderId);
            let totalUnread = updatedUsers.reduce((sum, user) => sum + user.unreadCount, 0);

            if (senderIndex === -1) {
              const { data, error } = await supabase
                .from('profiles')
                .select('username')
                .eq('id', senderId)
                .single();
              if (error) {
                console.error('Chat: Error fetching sender profile:', error.message);
                return;
              }
              const newUser = {
                id: senderId,
                username: data?.username || 'Unknown User',
                isTradeMatch: false,
                unreadCount: selectedChatUser?.id === senderId ? 0 : (newMessage.read ? 0 : 1),
              };
              updatedUsers = [...updatedUsers, newUser];
              totalUnread += selectedChatUser?.id === senderId ? 0 : (newMessage.read ? 0 : 1);
            } else if (senderId !== selectedChatUser?.id && !newMessage.read) {
              updatedUsers[senderIndex] = {
                ...updatedUsers[senderIndex],
                unreadCount: updatedUsers[senderIndex].unreadCount + 1,
              };
              totalUnread += 1;
            }

            setChatUsers(updatedUsers);
            setMessages(prev => [...prev, newMessage]);
            console.log('Chat: Updated chatUsers:', updatedUsers, 'Total unread:', totalUnread);
            onUnreadCountChange(totalUnread);
          } catch (err) {
            console.error('Chat: Subscription error:', err.message);
          }
        }
      )
      .subscribe(status => {
        console.log('Chat: Subscription status:', status);
      });

    return () => {
      console.log('Chat: Cleaning up subscription');
      supabase.removeChannel(subscription);
    };
  }, [profileId, selectedChatUser, chatUsers, onUnreadCountChange]);

  useEffect(() => {
    if (!profileId || !isOpen || isFetching) return;

    const fetchChatUsers = async () => {
      setIsFetching(true);
      setLoading(true);
      try {
        // Fetch current user's profile for coordinates
        const { data: userProfile, error: userError } = await supabase
          .from('profiles')
          .select('latitude, longitude, location')
          .eq('id', profileId)
          .single();
        if (userError) {
          console.error('Chat: User profile fetch error:', userError.message);
          return;
        }

        // Fetch messages to identify users with chat history
        const { data: messagesData, error: messagesError } = await supabase
          .from('messages')
          .select('sender_id, receiver_id, sender_username, receiver_username, read')
          .or(`sender_id.eq.${profileId},receiver_id.eq.${profileId}`);
        if (messagesError) {
          console.error('Chat: Messages fetch error:', messagesError.message);
          return;
        }

        // Fetch current user's wanted and owned games
        const { data: wantedData, error: wantedError } = await supabase
          .from('wanted_games')
          .select('game_code')
          .eq('profile_id', profileId);
        if (wantedError) {
          console.error('Chat: Wanted games error:', wantedError.message);
          return;
        }
        const wantedGames = wantedData.map(w => w.game_code);

        const { data: userOwnedData, error: userOwnedError } = await supabase
          .from('owned_games')
          .select('game_code')
          .eq('profile_id', profileId)
          .eq('up_for_trade', true);
        if (userOwnedError) {
          console.error('Chat: Owned games error:', userOwnedError.message);
          return;
        }
        const userOwnedGames = userOwnedData.map(o => o.game_code);

        // Fetch profiles for trade matching
        const { data: profilesData, error: profilesError } = await supabase
          .from('profiles')
          .select('id, username, latitude, longitude, location')
          .neq('id', profileId);
        if (profilesError) {
          console.error('Chat: Profiles fetch error:', profilesError.message);
          return;
        }

        // Identify users with messages and count unread messages
        const uniqueUsers = new Set();
        const messageUsers = messagesData.reduce((acc, msg) => {
          const otherUserId = msg.sender_id === profileId ? msg.receiver_id : msg.sender_id;
          const otherUsername = msg.sender_id === profileId ? msg.receiver_username : msg.sender_username;
          if (!uniqueUsers.has(otherUserId)) {
            uniqueUsers.add(otherUserId);
            const unreadCount = messagesData
              .filter(m => m.sender_id === otherUserId && m.receiver_id === profileId && !m.read)
              .length;
            acc.push({
              id: otherUserId,
              username: otherUsername,
              isTradeMatch: false,
              unreadCount,
            });
          }
          return acc;
        }, []);

        // Add selectedUser from TradesNearby if not in messageUsers
        if (selectedUser && !uniqueUsers.has(selectedUser.id)) {
          uniqueUsers.add(selectedUser.id);
          messageUsers.push({
            id: selectedUser.id,
            username: selectedUser.username || 'Unknown User',
            isTradeMatch: true,
            unreadCount: 0,
          });
        }

        // Find trade matches with mutual games and distance <= selected range
        const tradeMatches = await Promise.all(profilesData.map(async (profile) => {
          const { data: ownedData, error: ownedError } = await supabase
            .from('owned_games')
            .select('game_code')
            .eq('profile_id', profile.id)
            .eq('up_for_trade', true);
          if (ownedError) {
            console.error('Chat: Owned games error:', ownedError.message);
            return null;
          }

          const { data: traderWantedData, error: traderWantedError } = await supabase
            .from('wanted_games')
            .select('game_code')
            .eq('profile_id', profile.id);
          if (traderWantedError) {
            console.error('Chat: Wanted games error:', traderWantedError.message);
            return null;
          }

          const ownedGames = ownedData.map(o => o.game_code);
          const traderWantedGames = traderWantedData.map(w => w.game_code);
          const commonGames = ownedGames.filter(game => wantedGames.includes(game));
          const filteredTraderWantedGames = traderWantedGames.filter(game => userOwnedGames.includes(game));

          if (commonGames.length > 0 && filteredTraderWantedGames.length > 0) {
            let isValidMatch = false;
            if (
              profile.latitude != null && profile.longitude != null &&
              userProfile.latitude != null && userProfile.longitude != null
            ) {
              const distance = calculateDistance(
                profile.latitude,
                profile.longitude,
                userProfile.latitude,
                userProfile.longitude
              );
              const maxDistance = parseFloat(distanceRange);
              if (distance <= maxDistance) {
                isValidMatch = true;
              }
            } else if (profile.location && userProfile.location) {
              if (profile.location.toLowerCase() === userProfile.location.toLowerCase()) {
                isValidMatch = true;
              }
            }

            if (isValidMatch) {
              return {
                id: profile.id,
                username: profile.username || 'Unknown User',
                isTradeMatch: true,
                unreadCount: messagesData
                  .filter(m => m.sender_id === profile.id && m.receiver_id === profileId && !m.read)
                  .length,
              };
            }
          }
          return null;
        }));

        // Combine message users and trade matches
        const tradeMatchUsers = tradeMatches.filter(p => p !== null);
        const chatUsers = [...messageUsers];
        tradeMatchUsers.forEach(tradeUser => {
          if (!uniqueUsers.has(tradeUser.id)) {
            uniqueUsers.add(tradeUser.id);
            chatUsers.push(tradeUser);
          } else {
            const index = chatUsers.findIndex(u => u.id === tradeUser.id);
            if (index !== -1) {
              chatUsers[index] = { ...chatUsers[index], isTradeMatch: true, unreadCount: tradeUser.unreadCount };
            }
          }
        });

        setChatUsers(chatUsers);
        const totalUnread = chatUsers.reduce((sum, user) => sum + user.unreadCount, 0);
        console.log('Chat: Initial chatUsers:', chatUsers, 'Total unread:', totalUnread);
        onUnreadCountChange(totalUnread);
      } catch (err) {
        console.error('Chat: Chat users fetch error:', err.message);
      } finally {
        setLoading(false);
        setIsFetching(false);
      }
    };

    fetchChatUsers();
  }, [profileId, isOpen, distanceRange, onUnreadCountChange, selectedUser]);

  useEffect(() => {
    if (!selectedChatUser || !profileId) return;

    const fetchMessages = async () => {
      setLoading(true);
      try {
        // Fetch messages
        const { data, error } = await supabase
          .from('messages')
          .select('*')
          .or(`and(sender_id.eq.${profileId},receiver_id.eq.${selectedChatUser.id}),and(sender_id.eq.${selectedChatUser.id},receiver_id.eq.${profileId})`)
          .order('created_at', { ascending: true });
        if (error) {
          console.error('Chat: Messages fetch error:', error.message);
          return;
        }

        // Mark messages as read
        const { error: updateError } = await supabase
          .from('messages')
          .update({ read: true })
          .eq('receiver_id', profileId)
          .eq('sender_id', selectedChatUser.id)
          .eq('read', false);
        if (updateError) {
          console.error('Chat: Mark messages read error:', updateError.message);
          return;
        }

        setMessages(data);
        setChatUsers(prev => {
          const updatedUsers = prev.map(user =>
            user.id === selectedChatUser.id ? { ...user, unreadCount: 0 } : user
          );
          const totalUnread = updatedUsers.reduce((sum, user) => sum + user.unreadCount, 0);
          console.log('Chat: Messages fetched, updated unread:', totalUnread);
          onUnreadCountChange(totalUnread);
          return updatedUsers;
        });
      } catch (err) {
        console.error('Chat: Messages fetch error:', err.message);
      } finally {
        setLoading(false);
      }
    };
    fetchMessages();
  }, [selectedChatUser, profileId, onUnreadCountChange]);

  const handleSendMessage = async () => {
    if (!newMessage.trim() || !selectedChatUser) return;

    try {
      const { data: senderProfile, error: senderError } = await supabase
        .from('profiles')
        .select('username')
        .eq('id', profileId)
        .single();
      if (senderError) {
        console.error('Chat: Sender profile error:', senderError.message);
        return;
      }

      const { error } = await supabase
        .from('messages')
        .insert({
          sender_id: profileId,
          receiver_id: selectedChatUser.id,
          message: newMessage,
          sender_username: senderProfile.username,
          receiver_username: selectedChatUser.username,
          read: false,
        });
      if (error) {
        console.error('Chat: Send message error:', error.message);
        return;
      }

      setMessages(prev => [...prev, {
        sender_id: profileId,
        receiver_id: selectedChatUser.id,
        message: newMessage,
        sender_username: senderProfile.username,
        receiver_username: selectedChatUser.username,
        created_at: new Date().toISOString(),
        read: false,
      }]);
      setNewMessage('');
    } catch (err) {
      console.error('Chat: Send message error:', err.message);
    }
  };

  const handleUserSelect = (user) => {
    setSelectedChatUser(user);
  };

  if (!isOpen) return null;

  return (
    <div
      style={{
        position: 'fixed',
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
        width: '300px',
        height: '400px',
        background: '#FFFFFF',
        border: '1px solid #FF0000',
        borderRadius: '8px',
        padding: '20px',
        zIndex: 1000,
        boxShadow: '0px 4px 4px rgba(0, 0, 0, 0.25)',
      }}
    >
      <button
        onClick={onClose}
        style={{
          position: 'absolute',
          top: '10px',
          right: '10px',
          background: 'none',
          border: 'none',
          fontSize: '18px',
          cursor: 'pointer',
        }}
      >
        X
      </button>
      {loading ? (
        <div className="text-gray-600 text-sm">Loading...</div>
      ) : selectedChatUser ? (
        <div className="flex flex-col h-full">
          <div style={{ display: 'flex', alignItems: 'center', marginBottom: '10px' }}>
            <button
              onClick={() => setSelectedChatUser(null)}
              style={{ marginRight: '10px', background: 'none', border: 'none', cursor: 'pointer' }}
            >
              &lt; Back
            </button>
            <h3 className="font-['Wallpoet'] text-lg text-red-600">{selectedChatUser.username}</h3>
          </div>
          <div className="flex-1 overflow-y-auto mb-2">
            {messages.map((msg, index) => (
              <div
                key={index}
                className="text-sm mb-1"
                style={{ color: msg.sender_id === profileId ? '#FF0000' : '#000000' }}
              >
                <strong>{msg.sender_username}: </strong>{msg.message}
              </div>
            ))}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 60px', gap: '5px' }}>
            <input
              type="text"
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              className="p-1 border border-gray-300"
              placeholder="Type a message..."
              style={{ width: '100%', background: '#90EE90 !important', color: '#000000 !important' }}
            />
            <button
              onClick={handleSendMessage}
              className="px-2 py-1 bg-red-600 text-white"
            >
              Send
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col h-full">
          <h3 className="font-['Wallpoet'] text-lg text-red-600 mb-2">Chats</h3>
          <div className="flex-1 overflow-y-auto">
            {chatUsers.length > 0 ? (
              chatUsers.map((user, index) => (
                <div
                  key={index}
                  className="text-sm mb-2 cursor-pointer hover:bg-gray-100 p-1 relative"
                  onClick={() => handleUserSelect(user)}
                >
                  {user.username} {user.isTradeMatch && <span className="text-xs text-red-600">(Trade Match)</span>}
                  {user.unreadCount > 0 && (
                    <div
                      style={{
                        position: 'absolute',
                        top: '50%',
                        right: '10px',
                        transform: 'translateY(-50%)',
                        background: '#FF0000',
                        color: '#FFFFFF',
                        borderRadius: '50%',
                        width: '16px',
                        height: '16px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '10px',
                        fontFamily: 'Wallpoet',
                        fontWeight: 'bold',
                        border: '1px solid #FFFFFF',
                      }}
                      aria-live="polite"
                    >
                      {user.unreadCount}
                    </div>
                  )}
                </div>
              ))
            ) : (
              <div className="text-gray-600 text-sm">No chats found.</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default Chat;