import React, { useState, useEffect, useCallback, memo } from 'react';
import './App.css';
import Header from './components/Header';
import Advertisement from './components/Advertisement';
import YourGames from './components/YourGames';
import WantedGames from './components/WantedGames';
import TradesNearby from './components/TradesNearby';
import ProfileSidebar from './components/ProfileSidebar';
import Chat from './components/Chat';
import ErrorBoundary from './components/ErrorBoundary';
import { supabase } from './supabaseClient';
import Footer from './components/Footer';
import { LoadScript } from '@react-google-maps/api';

const libraries = ['places'];
const MemoizedProfileSidebar = memo(ProfileSidebar);

function App() {
  const [user, setUser] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [selectedChatUser, setSelectedChatUser] = useState(null);
  const [apiLoaded, setApiLoaded] = useState(false);
  const [error, setError] = useState(null);
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [distanceRange, setDistanceRange] = useState('25');
  const [showLocationPrompt, setShowLocationPrompt] = useState(false);
  const [showSignUpPopup, setShowSignUpPopup] = useState(false);
  const [showLoginPopup, setShowLoginPopup] = useState(false);
  const [signupUsername, setSignupUsername] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [popupErrorMessage, setPopupErrorMessage] = useState('');

  useEffect(() => {
    const initializeSession = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (session) {
          console.log('App: Initial session found:', session.user.id);
          setUser(session.user);
        }
      } catch (err) {
        console.error('App: Session error:', err.message);
      }
    };
    initializeSession();

    const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
      console.log('App: Auth event:', event, 'Session:', session);
      setUser(session?.user || null);
    });

    return () => {
      console.log('App: useEffect cleanup');
      authListener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!user) {
      setUnreadMessages(0);
      setShowLocationPrompt(false);
      console.log('App: No user, showLocationPrompt set to false');
      return;
    }

    const fetchUnreadCount = async () => {
      try {
        const { data, error } = await supabase
          .from('messages')
          .select('id')
          .eq('receiver_id', user.id)
          .eq('read', false);
        if (error) {
          console.error('App: Initial unread count fetch error:', error.message);
          setError('Failed to load unread messages');
          return;
        }
        setUnreadMessages(data.length);
        console.log('App: Initial unread count:', data.length);
      } catch (err) {
        console.error('App: Initial unread fetch error:', err.message);
        setError('Failed to load unread messages');
      }
    };

    fetchUnreadCount();

    const subscription = supabase
      .channel('app-messages')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `receiver_id=eq.${user.id}` },
        async payload => {
          console.log('App: New message received:', payload.new);
          if (!payload.new.read) {
            setUnreadMessages(prev => prev + 1);
          }
        }
      )
      .subscribe(status => {
        console.log('App: Subscription status:', status);
      });

    return () => {
      console.log('App: Cleaning up subscription');
      supabase.removeChannel(subscription);
    };
  }, [user]);

  useEffect(() => {
    if (!user) return;

    const ensureProfile = async () => {
      try {
        const { data, error } = await supabase
          .from('profiles')
          .select('id, location')
          .eq('id', user.id)
          .single();
        if (error && error.code === 'PGRST116') {
          console.log('App: No profile found, creating for user:', user.id);
          const { error: insertError } = await supabase
            .from('profiles')
            .insert({
              id: user.id,
              username: user.email?.split('@')[0] || 'New User',
              location: '',
              latitude: null,
              longitude: null,
              created_at: new Date().toISOString(),
            });
          if (insertError) {
            console.error('App: Profile creation error:', insertError.message);
            setError('Failed to initialize profile');
            return;
          }
          const hasDismissed = sessionStorage.getItem(`locationPromptDismissed_${user.id}`);
          if (!hasDismissed) {
            setShowLocationPrompt(true);
            console.log('App: New profile, showLocationPrompt set to true');
          }
        } else if (error) {
          console.error('App: Profile check error:', error.message);
        } else if (data.location === '' || data.location === null) {
          const hasDismissed = sessionStorage.getItem(`locationPromptDismissed_${user.id}`);
          if (!hasDismissed) {
            setShowLocationPrompt(true);
            console.log('App: Empty location, showLocationPrompt set to true');
          }
        } else {
          setShowLocationPrompt(false);
          console.log('App: Location set, showLocationPrompt set to false');
        }
      } catch (err) {
        console.error('App: Profile error:', err.message);
      }
    };

    ensureProfile();
  }, [user]);

  const handleLoginSuccess = useCallback((session) => {
    console.log('App: handleLoginSuccess called with session:', session);
    setUser(session.user);
  }, []);

  const handleLogout = useCallback(async () => {
    console.log('App: handleLogout called');
    try {
      await supabase.auth.signOut();
      sessionStorage.clear();
      setUser(null);
      setShowLocationPrompt(false);
      setShowSignUpPopup(false);
      setShowLoginPopup(false);
      setSidebarOpen(false);
    } catch (err) {
      console.error('App: Logout error:', err.message);
    }
  }, []);

  const handleAnonSignUp = useCallback(async () => {
    if (!signupUsername.trim()) {
      console.error('App: Sign-up error: Username cannot be empty');
      setPopupErrorMessage('Username cannot be empty');
      return;
    }
    if (!signupPassword.trim()) {
      console.error('App: Sign-up error: Password cannot be empty');
      setPopupErrorMessage('Password cannot be empty');
      return;
    }
    try {
      const { data: existingProfile, error: checkError } = await supabase
        .from('profiles')
        .select('username')
        .eq('username', signupUsername.trim())
        .single();
      if (existingProfile) {
        console.error('App: Sign-up error: Username already taken');
        setPopupErrorMessage('Username already exists');
        return;
      }
      if (checkError && checkError.code !== 'PGRST116') {
        console.error('App: Username check error:', checkError.message);
      }

      const email = `${signupUsername.trim()}@example.com`;
      console.log('App: Sign-up payload:', { email, password: signupPassword, username: signupUsername.trim() });
      const { data, error } = await supabase.auth.signUp({
        email,
        password: signupPassword,
        options: { data: { username: signupUsername.trim() } },
      });
      if (error) {
        console.error('App: Anonymous sign-up error:', error.message);
        setPopupErrorMessage(error.message || 'Failed to sign up');
        return;
      }
      if (data.session) {
        console.log('App: Anonymous sign-up successful, user:', data.user.id);
        setPopupErrorMessage('User created');
        handleLoginSuccess(data.session);
        setTimeout(() => {
          setShowSignUpPopup(false);
          setPopupErrorMessage('');
          setSignupUsername('');
          setSignupPassword('');
        }, 2000);
      }
    } catch (err) {
      console.error('App: Anonymous sign-up error:', err.message);
      setPopupErrorMessage('Failed to sign up');
    }
  }, [signupUsername, signupPassword, handleLoginSuccess]);

  const handleAnonLogin = useCallback(async () => {
    if (!loginUsername.trim()) {
      console.error('App: Login error: Username cannot be empty');
      setPopupErrorMessage('Username cannot be empty');
      return;
    }
    try {
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('id')
        .eq('username', loginUsername.trim())
        .single();
      if (profileError && profileError.code === 'PGRST116') {
        console.error('App: Login error: Username not found');
        setPopupErrorMessage('Username not found');
        return;
      }
      if (profileError) {
        console.error('App: Profile fetch error for login:', profileError.message);
        setPopupErrorMessage('Failed to fetch profile');
        return;
      }
      const email = `${loginUsername.trim()}@example.com`;
      console.log('App: Login payload:', { email, password: loginPassword });
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password: loginPassword,
      });
      if (error) {
        console.error('App: Anonymous login error: Invalid credentials');
        setPopupErrorMessage('Wrong username or password');
        return;
      }
      if (data.session) {
        console.log('App: Anonymous login successful, user:', data.user.id);
        handleLoginSuccess(data.session);
        setShowLoginPopup(false);
        setLoginUsername('');
        setLoginPassword('');
        setPopupErrorMessage('');
      }
    } catch (err) {
      console.error('App: Anonymous login error:', err.message);
      setPopupErrorMessage('Failed to login');
    }
  }, [loginUsername, loginPassword, handleLoginSuccess]);

  const toggleSidebar = useCallback(() => {
    console.log('App: toggleSidebar called, current sidebarOpen:', sidebarOpen);
    setSidebarOpen((prev) => {
      const newState = !prev;
      console.log('App: toggleSidebar new state:', newState);
      return newState;
    });
  }, [sidebarOpen]);

  const handleChatClick = useCallback(() => {
    console.log('App: handleChatClick called');
    setSelectedChatUser(null);
    setChatOpen(true);
  }, []);

  const handleChatFromTrades = useCallback((user) => {
    console.log('App: handleChatFromTrades called with user:', user);
    setSelectedChatUser(user);
    setChatOpen(true);
  }, []);

  const handleUnreadCountChange = useCallback((count) => {
    console.log('App: handleUnreadCountChange called with count:', count);
    setUnreadMessages(count);
  }, []);

  const handleRangeChange = useCallback((newRange) => {
    console.log('App: handleRangeChange called with newRange:', newRange);
    setDistanceRange(newRange);
  }, []);

  const handlePromptClose = useCallback(() => {
    console.log('App: handlePromptClose called');
    if (user) {
      sessionStorage.setItem(`locationPromptDismissed_${user.id}`, 'true');
    }
    setShowLocationPrompt(false);
  }, [user]);

  return (
    <LoadScript
      googleMapsApiKey={import.meta.env.VITE_GOOGLE_MAPS_API_KEY}
      libraries={libraries}
      onLoad={() => {
        console.log('App: Google Maps API loaded successfully');
        setApiLoaded(true);
      }}
      onError={(e) => {
        console.error('App: LoadScript error:', e);
        setApiLoaded(false);
        setError('Failed to load Google Maps API');
      }}
    >
      <div className="flex flex-col items-center min-h-screen bg-white overflow-visible" style={{ width: '393px', height: '1170px', margin: '0 auto', maxWidth: '100%' }}>
        {error && (
          <div className="text-red-600 text-sm p-2 bg-white rounded fixed top-2 left-2 z-50">
            {error}
          </div>
        )}
        {showLocationPrompt && (
          <div
            className="fixed top-[50%] left-[50%] transform -translate-x-1/2 -translate-y-1/2 bg-white text-gray-700 p-4 rounded-lg z-[100] max-w-[350px] text-center border border-gray-700 shadow-lg"
          >
            <button
              onClick={handlePromptClose}
              className="absolute top-1 right-1 bg-gray-200 text-gray-700 px-1 py-0.5 rounded text-xs hover:bg-gray-300"
            >
              Close
            </button>
            <p className="text-sm font-['Wallpoet']">
              Please set up your location and username by editing in the Profile sidebar.
            </p>
          </div>
        )}
        {showSignUpPopup && (
          <div className="fixed top-[50%] left-[50%] transform -translate-x-1/2 -translate-y-1/2 bg-white text-gray-700 p-4 rounded-lg z-[100] max-w-[350px] text-center border border-gray-700 shadow-lg">
            <button
              onClick={() => {
                setShowSignUpPopup(false);
                setSignupUsername('');
                setSignupPassword('');
                setPopupErrorMessage('');
              }}
              className="absolute top-1 right-1 bg-gray-200 text-gray-700 px-1 py-0.5 rounded text-xs hover:bg-gray-300"
            >
              Close
            </button>
            <p className="text-sm font-['Wallpoet'] mb-4">Sign Up Anonymously</p>
            {popupErrorMessage && (
              <p className="text-sm mb-2" style={{ color: popupErrorMessage === 'User created' ? '#27ae60' : '#e74c3c' }}>
                {popupErrorMessage}
              </p>
            )}
            <input
              type="text"
              value={signupUsername}
              onChange={(e) => setSignupUsername(e.target.value)}
              placeholder="Enter username"
              className="w-full p-1 mb-2 bg-gray-100 text-gray-700 rounded-[4px] text-sm"
            />
            <input
              type="password"
              value={signupPassword}
              onChange={(e) => setSignupPassword(e.target.value)}
              placeholder="Enter password"
              className="w-full p-1 mb-4 bg-gray-100 text-gray-700 rounded-[4px] text-sm"
            />
            <button
              onClick={handleAnonSignUp}
              className="px-2 py-1 bg-white text-black rounded-[4px] border border-gray-700"
            >
              Sign Up
            </button>
          </div>
        )}
        {showLoginPopup && (
          <div className="fixed top-[50%] left-[50%] transform -translate-x-1/2 -translate-y-1/2 bg-white text-gray-700 p-4 rounded-lg z-[100] max-w-[350px] text-center border border-gray-700 shadow-lg">
            <button
              onClick={() => {
                setShowLoginPopup(false);
                setLoginUsername('');
                setLoginPassword('');
                setPopupErrorMessage('');
              }}
              className="absolute top-1 right-1 bg-gray-200 text-gray-700 px-1 py-0.5 rounded text-xs hover:bg-gray-300"
            >
              Close
            </button>
            <p className="text-sm font-['Wallpoet'] mb-4">Login Anonymously</p>
            {popupErrorMessage && (
              <p className="text-red-600 text-xs mb-2">{popupErrorMessage}</p>
            )}
            <input
              type="text"
              value={loginUsername}
              onChange={(e) => setLoginUsername(e.target.value)}
              placeholder="Enter username"
              className="w-full p-1 mb-2 bg-gray-100 text-gray-700 rounded-[4px] text-sm"
            />
            <input
              type="password"
              value={loginPassword}
              onChange={(e) => setLoginPassword(e.target.value)}
              placeholder="Enter password"
              className="w-full p-1 mb-4 bg-gray-100 text-gray-700 rounded-[4px] text-sm"
            />
            <button
              onClick={handleAnonLogin}
              className="px-2 py-1 bg-white text-black rounded-[4px] border border-gray-700"
            >
              Login
            </button>
          </div>
        )}
        <ErrorBoundary>
          <Header onMenuClick={toggleSidebar} onChatClick={handleChatClick} unreadCount={unreadMessages} />
        </ErrorBoundary>
        <Advertisement sectionTopOffset={0} speed={5} />
        <YourGames />
        <WantedGames />
        <TradesNearby onChatClick={handleChatFromTrades} dropdownLeftOffset={10} distanceRange={distanceRange} onRangeChange={handleRangeChange} />
        <MemoizedProfileSidebar
          isOpen={sidebarOpen}
          onClose={toggleSidebar}
          user={user}
          onLoginSuccess={handleLoginSuccess}
          onLogout={handleLogout}
          apiLoaded={apiLoaded}
          buttonTopOffset={200}
          onShowSignUpPopup={() => setShowSignUpPopup(true)}
          onShowLoginPopup={() => setShowLoginPopup(true)}
        />
        <ErrorBoundary>
          <Chat
            isOpen={chatOpen}
            onClose={() => setChatOpen(false)}
            selectedUser={selectedChatUser}
            onUnreadCountChange={handleUnreadCountChange}
            unreadMessages={unreadMessages}
            distanceRange={distanceRange}
          />
        </ErrorBoundary>
        <Footer />
      </div>
    </LoadScript>
  );
}

export default App;