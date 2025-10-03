import TradesNearbySvg from '../SVG/Trades_Nearby.svg';
import { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';
import { games } from './GameData';

const TradesNearby = ({ onChatClick, dropdownLeftOffset = 10, distanceRange, onRangeChange }) => {
  const [matches, setMatches] = useState([]);
  const [profileId, setProfileId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [isPopupOpen, setIsPopupOpen] = useState(false);
  const [selectedMatch, setSelectedMatch] = useState(null);

  useEffect(() => {
    const getUser = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          setProfileId(user.id);
          const { data: profile, error: profileError } = await supabase
            .from('profiles')
            .select('id')
            .eq('id', user.id)
            .single();
          if (profileError && profileError.code === 'PGRST116') {
            console.log('No profile found, creating for user:', user.id);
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
            if (insertError) throw insertError;
          } else if (profileError) {
            throw profileError;
          }
        } else {
          setProfileId(null);
        }
      } catch (err) {
        console.error('Auth or profile error:', err.message);
        setProfileId(null);
        setError('Failed to load user profile');
      }
    };
    getUser();
  }, []);

  useEffect(() => {
    if (profileId) {
      fetchMatches();
    }
  }, [profileId, distanceRange]);

  const fetchMatches = async () => {
    setLoading(true);
    setError(null);
    try {
      if (!profileId) throw new Error('No user profile');
      const { data: userProfile, error: userError } = await supabase
        .from('profiles')
        .select('latitude, longitude, location')
        .eq('id', profileId)
        .single();
      if (userError) throw userError;

      const { data: userWantedData, error: userWantedError } = await supabase
        .from('wanted_games')
        .select('game_code')
        .eq('profile_id', profileId);
      if (userWantedError) throw userWantedError;
      const userWantedGames = userWantedData.map(w => w.game_code);

      const { data: userOwnedData, error: userOwnedError } = await supabase
        .from('owned_games')
        .select('game_code')
        .eq('profile_id', profileId)
        .eq('up_for_trade', true);
      if (userOwnedError) throw userOwnedError;
      const userOwnedGames = userOwnedData.map(o => o.game_code);

      const { data: profilesData, error: profilesError } = await supabase
        .from('profiles')
        .select('id, username, latitude, longitude, location')
        .neq('id', profileId);
      if (profilesError) throw profilesError;

      const matchesData = await Promise.all(profilesData.map(async (profile) => {
        const { data: ownedData, error: ownedError } = await supabase
          .from('owned_games')
          .select('game_code')
          .eq('profile_id', profile.id)
          .eq('up_for_trade', true);
        if (ownedError) throw ownedError;

        const { data: traderWantedData, error: traderWantedError } = await supabase
          .from('wanted_games')
          .select('game_code')
          .eq('profile_id', profile.id);
        if (traderWantedError) throw traderWantedError;

        const ownedGames = ownedData.map(o => o.game_code);
        const traderWantedGames = traderWantedData.map(w => w.game_code);
        const commonGames = ownedGames.filter(game => userWantedGames.includes(game));
        const filteredTraderWantedGames = traderWantedGames.filter(game => userOwnedGames.includes(game));

        if (commonGames.length > 0 && filteredTraderWantedGames.length > 0) {
          let distance = 'Unknown';
          if (
            profile.latitude != null && profile.longitude != null &&
            userProfile.latitude != null && userProfile.longitude != null
          ) {
            const dist = calculateDistance(
              profile.latitude,
              profile.longitude,
              userProfile.latitude,
              userProfile.longitude
            );
            const maxDistance = parseFloat(distanceRange);
            if (dist > maxDistance) return null;
            distance = dist.toFixed(1) + ' km';
          } else if (profile.location && userProfile.location) {
            distance = profile.location.toLowerCase() === userProfile.location.toLowerCase()
              ? 'Same location'
              : 'Different location';
            if (distance === 'Different location') return null;
          } else {
            return null;
          }

          return {
            id: profile.id,
            username: profile.username || 'Unknown User',
            wanted: filteredTraderWantedGames.map(code => games.find(g => g.code === code)?.name || code).join(', '),
            owned: commonGames.map(code => games.find(g => g.code === code)?.name || code).join(', '),
            distance,
            location: profile.location || 'Not specified',
          };
        }
        return null;
      }));

      const validMatches = matchesData.filter(m => m !== null);
      validMatches.sort((a, b) => {
        if (a.distance === 'Same location') return -1;
        if (b.distance === 'Same location') return 1;
        return parseFloat(a.distance) - parseFloat(b.distance);
      });
      setMatches(validMatches);
    } catch (err) {
      console.error('Match fetch error:', err.message);
      setError(`Failed to load matches: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const calculateDistance = (lat1, lon1, lat2, lon2) => {
    const R = 6371;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
              Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
              Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  };

  const toRad = (value) => value * Math.PI / 180;

  const handleCardClick = (match) => {
    setSelectedMatch(match);
    setIsPopupOpen(true);
  };

  const closePopup = () => {
    setIsPopupOpen(false);
    setSelectedMatch(null);
  };

  return (
    <div
      className="TradesNearbySection relative"
      style={{
        width: '372px',
        height: '216px',
        margin: '0 auto',
        marginTop: '20px',
        zIndex: 1,
      }}
    >
      <div className="flex items-center">
        <div
          className="TradesNearby justify-start text-red-600 text-2xl font-normal font-['Wallpoet']"
          style={{
            width: '216px',
            height: '24px',
            marginLeft: '7px',
          }}
        >
          <img src={TradesNearbySvg} alt="Trades Nearby" className="w-full h-full object-contain" />
        </div>
        <div className="flex items-center gap-2" style={{ position: 'relative', top: '-2px', left: `${dropdownLeftOffset}px` }}>
          <select
            value={distanceRange}
            onChange={(e) => onRangeChange(e.target.value)}
            className="text-white bg-[#FF0000] font-['Wallpoet'] text-sm rounded-[4px]"
            style={{ width: '75px', padding: '0.2rem 0.5rem', fontSize: '0.875rem', lineHeight: '1.5', height: '22px', boxSizing: 'border-box', appearance: 'auto' }}
            aria-label="Select distance range for nearby trades"
          >
            <option value="5">5km</option>
            <option value="10">10km</option>
            <option value="25">25km</option>
            <option value="50">50km</option>
            <option value="100">100km</option>
            <option value="250">250km</option>
            <option value="500">500km</option>
            <option value="750">750km</option>
            <option value="1000">1000km</option>
          </select>
          <button
            onClick={fetchMatches}
            disabled={loading || !profileId}
            className="text-white rounded disabled:bg-gray-400"
            style={{
              backgroundColor: '#FF0000',
              width: '75px',
              padding: '0.2rem 0.5rem',
              fontSize: '0.875rem',
              lineHeight: '1.5',
              height: '22px',
              boxSizing: 'border-box',
              borderRadius: '4px',
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
            }}
          >
            {loading ? 'Loading...' : 'Load'}
          </button>
        </div>
      </div>
      <div
        className="TradesNearby inline-flex justify-start items-center"
        style={{
          width: '372px',
          height: '168px',
          marginLeft: '7px',
          marginTop: '24px',
          gap: '20px',
          overflowX: 'auto',
          scrollbarWidth: 'thin',
          '-webkit-overflow-scrolling': 'touch',
          '-ms-overflow-style': 'none',
          scrollbarColor: 'transparent transparent',
        }}
      >
        {error ? (
          <div className="text-red-600 text-sm" style={{ marginLeft: '10px' }}>
            {error}
          </div>
        ) : matches.length > 0 ? (
          matches.map((match, index) => (
            <div
              key={index}
              onClick={() => handleCardClick(match)}
              style={{
                width: '150px',
                height: '150px',
                background: '#FFFFFF',
                border: '1px solid #FF0000',
                borderRadius: '8px',
                padding: '10px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                flexShrink: 0,
                cursor: 'pointer',
              }}
            >
              <div>
                <div className="font-['Wallpoet'] text-sm">{match.username}</div>
                <div className="text-xs text-gray-600">{match.distance}</div>
              </div>
              <button
                onClick={(e) => {
                  e.stopPropagation(); // Prevent card click from triggering
                  handleCardClick(match);
                }}
                style={{
                  background: '#FF0000',
                  color: '#F5F5F5',
                  borderRadius: '4px',
                  padding: '4px 8px',
                  fontFamily: 'Wallpoet',
                  fontSize: '12px',
                }}
              >
                Chat
              </button>
            </div>
          ))
        ) : (
          <div className="text-gray-600 text-sm" style={{ marginLeft: '10px' }}>
            {loading ? 'Loading matches...' : `Click 'Load' to see nearby trades within ${distanceRange} km! If no traders appear just yet, don’t worry — we’re busy growing our community and more users will be joining soon. Stay tuned and happy trading!`}
          </div>
        )}
        {isPopupOpen && selectedMatch && (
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
              zIndex: 1050,
              boxShadow: '0px 4px 4px rgba(0, 0, 0, 0.25)',
            }}
          >
            <button
              onClick={closePopup}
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
            <h3 className="font-['Wallpoet'] text-lg text-red-600">{selectedMatch.username}</h3>
            <p className="text-sm mt-2">Distance: {selectedMatch.distance}</p>
            <p className="text-sm mt-2">Location: {selectedMatch.location}</p>
            <p className="text-sm mt-2">Wanted: {selectedMatch.wanted}</p>
            <p className="text-sm mt-2">Owned: {selectedMatch.owned}</p>
            <button
              onClick={() => {
                onChatClick({ id: selectedMatch.id, username: selectedMatch.username });
                closePopup();
              }}
              style={{
                background: '#FF0000',
                color: '#F5F5F5',
                borderRadius: '4px',
                padding: '8px 16px',
                fontFamily: 'Wallpoet',
                fontSize: '14px',
                marginTop: '20px',
              }}
            >
              Start Chat
            </button>
          </div>
        )}
      </div>
      <style jsx>{`
        .TradesNearby::-webkit-scrollbar {
          display: none;
        }
        .TradesNearby {
          -ms-overflow-style: none;
          scrollbar-width: none;
          -webkit-overflow-scrolling: touch;
        }
      `}</style>
    </div>
  );
};

export default TradesNearby;