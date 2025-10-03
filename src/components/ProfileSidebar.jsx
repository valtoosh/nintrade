import React, { useState, useEffect, useCallback } from 'react';
import { supabase } from '../supabaseClient';
import LoginButtonSvg from '../SVG/Login_button.svg';
import DiscordButtonSvg from '../SVG/Discord.svg';
import LogoutButtonSvg from '../SVG/Logout_button.svg';
import CloseIconSvg from '../SVG/Close_icon.svg';
import EditButtonSvg from '../SVG/Edit_button.svg';
import AnonSvg from '../SVG/anon.svg';
import AnonLoginSvg from '../SVG/anonlogin.svg';
import { Autocomplete } from '@react-google-maps/api';

function ErrorBoundary({ children }) {
  const [hasError, setHasError] = useState(false);

  React.useEffect(() => {
    const errorHandler = (error, errorInfo) => {
      console.error('ErrorBoundary caught:', error, errorInfo);
      setHasError(true);
    };
    window.addEventListener('error', errorHandler);
    return () => window.removeEventListener('error', errorHandler);
  }, []);

  if (hasError) {
    return <div className="text-red-600 text-sm p-2 bg-white rounded absolute top-2 left-2 z-50">Something went wrong. Please try again.</div>;
  }
  return children;
}

function ProfileSidebar({ isOpen, onClose, user, onLoginSuccess, onLogout, apiLoaded, buttonTopOffset = 150, onShowSignUpPopup, onShowLoginPopup }) {
  const [userProfile, setUserProfile] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
  const [username, setUsername] = useState('');
  const [location, setLocation] = useState('');
  const [latitude, setLatitude] = useState(null);
  const [longitude, setLongitude] = useState(null);
  const [renderCount] = useState(() => ({ current: 0 }));

  useEffect(() => {
    const checkSession = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session && !user) {
        console.log('ProfileSidebar: Resuming session for user:', session.user.id);
        onLoginSuccess?.(session);
      }
    };
    checkSession();
  }, [user, onLoginSuccess]);

  useEffect(() => {
    renderCount.current += 1;
    console.log('ProfileSidebar rendered, apiLoaded:', apiLoaded, 'renderCount:', renderCount.current);
  }, [apiLoaded]);

  useEffect(() => {
    console.log('ProfileSidebar: isEditing changed:', isEditing);
  }, [isEditing]);

  useEffect(() => {
    const fetchProfile = async () => {
      if (user) {
        console.log('ProfileSidebar: Fetching profile for user ID:', user.id);
        const { data, error } = await supabase
          .from('profiles')
          .select('username, location, latitude, longitude')
          .eq('id', user.id)
          .single();
        if (error && error.code === 'PGRST116') {
          console.log('ProfileSidebar: No profile found, creating new profile for user:', user.id);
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
            console.error('ProfileSidebar: Profile creation error:', insertError.message);
            return;
          }
          setUserProfile({ username: user.email?.split('@')[0] || 'New User', location: '', latitude: null, longitude: null });
          setUsername(user.email?.split('@')[0] || 'New User');
          setLocation('');
          setLatitude(null);
          setLongitude(null);
          setIsEditing(true);
        } else if (error) {
          console.error('ProfileSidebar: Profile fetch error:', error.message);
        } else {
          setUserProfile(data || {});
          setUsername(data?.username || '');
          setLocation(data?.location || '');
          setLatitude(data?.latitude || null);
          setLongitude(data?.longitude || null);
          if (!data?.username || !data?.location) {
            setIsEditing(true);
          }
        }
      } else {
        setUserProfile(null);
        setUsername('');
        setLocation('');
        setLatitude(null);
        setLongitude(null);
        setIsEditing(false);
      }
    };
    fetchProfile();
  }, [user?.id]);

  const handleGoogleLogin = useCallback(async () => {
    console.log('ProfileSidebar: handleGoogleLogin called');
    try {
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          scopes: 'profile email https://www.googleapis.com/auth/userinfo.profile',
          redirectTo: import.meta.env.VITE_SUPABASE_CALLBACK_URL,
          prompt: 'select_account',
        },
      });
      if (error) {
        console.error('ProfileSidebar: Google login error:', error.message);
      } else if (data?.session && onLoginSuccess) {
        onLoginSuccess(data.session);
      }
    } catch (err) {
      console.error('ProfileSidebar: Google login error:', err.message);
    }
  }, [onLoginSuccess]);

  const handleDiscordLogin = useCallback(async () => {
    console.log('ProfileSidebar: handleDiscordLogin called');
    try {
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'discord',
        options: {
          scopes: 'identify email',
          redirectTo: import.meta.env.VITE_SUPABASE_CALLBACK_URL,
        },
      });
      if (error) {
        console.error('ProfileSidebar: Discord login error:', error.message);
      } else if (data?.session && onLoginSuccess) {
        onLoginSuccess(data.session);
      }
    } catch (err) {
      console.error('ProfileSidebar: Discord login error:', err.message);
    }
  }, [onLoginSuccess]);

  const handleEdit = useCallback(() => {
    console.log('ProfileSidebar: handleEdit called');
    setIsEditing(true);
  }, []);

  const handleSave = useCallback(async () => {
    if (!username.trim()) {
      console.error('ProfileSidebar: Save error: Username cannot be empty');
      alert('Username cannot be empty');
      return;
    }
    if (!location.trim()) {
      console.error('ProfileSidebar: Save error: Location cannot be empty');
      alert('Location cannot be empty');
      return;
    }
    console.log('ProfileSidebar: handleSave called, saving profile:', { username, location, latitude, longitude });
    const { error } = await supabase
      .from('profiles')
      .upsert({ id: user.id, username, location, latitude, longitude, created_at: new Date().toISOString() })
      .eq('id', user.id);
    if (error) {
      console.error('ProfileSidebar: Update error:', error.message);
      alert('Failed to update profile');
    } else {
      setUserProfile({ username, location, latitude, longitude });
      setIsEditing(false);
      console.log('ProfileSidebar: Profile updated:', { username, location, latitude, longitude });
    }
  }, [username, location, latitude, longitude, user?.id]);

  const handleCancel = useCallback(() => {
    console.log('ProfileSidebar: handleCancel called');
    setUsername(userProfile?.username || '');
    setLocation(userProfile?.location || '');
    setLatitude(userProfile?.latitude || null);
    setLongitude(userProfile?.longitude || null);
    setIsEditing(false);
  }, [userProfile]);

  const onPlaceChanged = useCallback(() => {
    if (window.google?.maps?.places && autocompleteRef.current) {
      const place = autocompleteRef.current.getPlace();
      console.log('ProfileSidebar: Place selected:', place);
      if (place.formatted_address) {
        setLocation(place.formatted_address);
        setLatitude(place.geometry?.location?.lat() || null);
        setLongitude(place.geometry?.location?.lng() || null);
      }
    }
  }, []);

  const autocompleteRef = React.useRef(null);

  if (!isOpen) return null;

  return (
    <ErrorBoundary>
      <div className="profile-sidebar fixed top-0 right-0 w-[239px] h-full bg-[#FF0000] shadow-lg z-50 p-4 transition-transform transform rounded-l-[25px]">
        <button onClick={onClose} className="absolute top-2 left-2 text-white hover:text-gray-200">
          <img src={CloseIconSvg} alt="Close" className="w-6 h-6 object-contain" />
        </button>
        {!user ? (
          <div className="flex flex-col items-center" style={{ position: 'absolute', top: `${buttonTopOffset}px`, width: '100%' }}>
            <button onClick={handleGoogleLogin} className="w-[89px] h-[26px] bg-white rounded-[40px] flex items-center justify-center">
              <img src={LoginButtonSvg} alt="Login with Google" className="w-full h-full object-contain" />
            </button>
            <button onClick={handleDiscordLogin} className="w-[89px] h-[26px] bg-white rounded-[40px] flex items-center justify-center mt-4">
              <img src={DiscordButtonSvg} alt="Login with Discord" className="w-full h-full object-contain" />
            </button>
            <button onClick={onShowSignUpPopup} className="w-[89px] h-[26px] bg-white rounded-[40px] flex items-center justify-center mt-4">
              <img src={AnonSvg} alt="Sign Up Anonymously" className="w-full h-full object-contain" />
            </button>
            <button onClick={onShowLoginPopup} className="w-[89px] h-[26px] bg-white rounded-[40px] flex items-center justify-center mt-4">
              <img src={AnonLoginSvg} alt="Login Anonymously" className="w-full h-full object-contain" />
            </button>
          </div>
        ) : (
          <div className="flex flex-col items-center mt-8">
            {isEditing ? (
              <div className="w-full">
                <label className="block mb-4 text-white text-[16px] font-['Wallpoet']">Username:</label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full p-1 mb-4 bg-gray-700 text-white rounded-[40px]"
                />
                <label className="block mb-4 text-white text-[16px] font-['Wallpoet']">Location:</label>
                {apiLoaded ? (
                  <Autocomplete
                    onLoad={(autocomplete) => {
                      console.log('ProfileSidebar: Autocomplete loaded:', autocomplete);
                      autocompleteRef.current = autocomplete;
                    }}
                    onPlaceChanged={onPlaceChanged}
                  >
                    <input
                      type="text"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      className="w-full p-1 mb-4 bg-gray-700 text-white rounded-[40px]"
                      placeholder="Enter location (e.g., New York, NY)"
                    />
                  </Autocomplete>
                ) : (
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className="w-full p-1 mb-4 bg-gray-700 text-white rounded-[40px]"
                    placeholder="Loading location input..."
                  />
                )}
                <div className="flex justify-center gap-4 mt-4">
                  <button onClick={handleSave} className="px-2 py-1 bg-white text-black rounded-[4px]">
                    Save
                  </button>
                  <button onClick={handleCancel} className="px-2 py-1 bg-red-600 text-white rounded-[4px]">
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div className="w-full text-center">
                <p className="mb-4 text-white text-[16px] font-['Skranji']"><strong>Username:</strong> {userProfile?.username || 'N/A'}</p>
                <p className="mb-4 text-white text-[10px] font-['Wallpoet']"><strong>Email:</strong> {user.email}</p>
                <p className="mb-4 text-white text-[10px] font-['Wallpoet']"><strong>Location:</strong> {userProfile?.location || 'N/A'}</p>
                <button onClick={handleEdit} className="w-[95px] h-[18.507px] flex items-center justify-center mt-4">
                  <img src={EditButtonSvg} alt="Edit" className="w-full h-full object-contain" />
                </button>
                <button onClick={onLogout} className="w-[95px] h-[18.507px] flex items-center justify-center mt-4">
                  <img src={LogoutButtonSvg} alt="Logout" className="w-full h-full object-contain" />
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </ErrorBoundary>
  );
}

export default ProfileSidebar;