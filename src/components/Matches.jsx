import { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';
import { games } from './GameData';

const Matches = () => {
  const [matches, setMatches] = useState([]);
  const [profileId, setProfileId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    const getUser = async () => {
      try {
        console.log('Attempting to get user in Matches');
        const { data: { user } } = await supabase.auth.getUser();
        console.log('User fetched in Matches:', user?.id);
        setProfileId(user?.id || null);
      } catch (err) {
        console.error('Auth error in Matches:', err);
        setProfileId(null);
      }
    };
    getUser();
  }, []);

  const fetchMatches = async () => {
    setLoading(true);
    try {
      console.log('Fetching matches, profileId:', profileId);
      if (!profileId) throw new Error('No user profile');
      const { data: userProfile, error: userError } = await supabase
        .from('profiles')
        .select('latitude, longitude')
        .eq('id', profileId)
        .single();
      if (userError) throw userError;

      const { data: userWantedData, error: userWantedError } = await supabase
        .from('wanted_games')
        .select('game_code')
        .eq('profile_id', profileId);
      if (userWantedError) throw userWantedError;
      console.log('User wanted games fetched:', userWantedData);
      const userWantedGames = userWantedData.map(w => w.game_code);

      const { data: userOwnedData, error: userOwnedError } = await supabase
        .from('owned_games')
        .select('game_code')
        .eq('profile_id', profileId)
        .eq('up_for_trade', true);
      if (userOwnedError) throw userOwnedError;
      console.log('User owned games fetched:', userOwnedData);
      const userOwnedGames = userOwnedData.map(o => o.game_code);

      const { data: profilesData, error: profilesError } = await supabase
        .from('profiles')
        .select('id, username, latitude, longitude')
        .neq('id', profileId);
      if (profilesError) throw profilesError;
      console.log('Profiles fetched:', profilesData);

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

        console.log('Owned games for profile', profile.id, ':', ownedData);
        console.log('Wanted games for profile', profile.id, ':', traderWantedData);

        const ownedGames = ownedData.map(o => o.game_code);
        const traderWantedGames = traderWantedData.map(w => w.game_code);
        const commonGames = ownedGames.filter(game => userWantedGames.includes(game));
        const filteredTraderWantedGames = traderWantedGames.filter(game => userOwnedGames.includes(game));

        if (commonGames.length > 0) {
          const distance = calculateDistance(
            profile.latitude || 0,
            profile.longitude || 0,
            userProfile.latitude || 0,
            userProfile.longitude || 0
          );
          return {
            username: profile.username,
            wanted: filteredTraderWantedGames.map(code => games.find(g => g.code === code)?.name || code).join(', '),
            owned: ownedGames.map(code => games.find(g => g.code === code)?.name || code).join(', '),
            distance: distance.toFixed(1) + ' km',
          };
        }
        return null;
      }));

      const validMatches = matchesData.filter(m => m !== null);
      validMatches.sort((a, b) => parseFloat(a.distance) - parseFloat(b.distance));
      console.log('Valid matches:', validMatches);
      setMatches(validMatches);
    } catch (err) {
      console.error('Match fetch error in Matches:', err.message);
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
    const distance = R * c;
    return distance;
  };

  const toRad = (value) => value * Math.PI / 180;

  return (
    <div className="MatchesSection relative" style={{ width: '373px', margin: '0 auto', marginTop: '20px' }}>
      <div className="flex items-center">
        <h2 className="text-red-600 text-2xl font-normal font-['Wallpoet']">Trades Nearby</h2>
        <button
          onClick={fetchMatches}
          disabled={loading}
          className="ml-4 px-2 py-1 bg-blue-600 text-white rounded disabled:bg-gray-400"
        >
          {loading ? 'Loading...' : 'Load'}
        </button>
      </div>
      {error ? (
        <div className="text-red-600 mt-4">{error}</div>
      ) : matches.length > 0 ? (
        <ul className="space-y-4 mt-4">
          {matches.map((match, index) => (
            <li key={index} className="bg-white p-4 rounded-lg shadow">
              <div className="text-lg font-['Wallpoet']">{match.username}</div>
              <div className="text-sm">Wanted: {match.wanted}</div>
              <div className="text-sm">Owned: {match.owned}</div>
              <div className="text-sm">Distance: {match.distance}</div>
              <button className="mt-2 bg-red-600 text-white px-4 py-2 rounded">Chat</button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="text-gray-600 mt-4">No matches found.</div>
      )}
    </div>
  );
};

export default Matches;