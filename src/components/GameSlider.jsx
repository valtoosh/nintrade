import { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';
import CrossSvg from '../SVG/Cross.svg';
import { games } from './GameData';
import AddGameButtonSvg from '../SVG/Add_Game_button.svg';
import mewGif from '../assets/gifs/mew.gif';
import game01 from '../assets/games/game01.jpg';
import game02 from '../assets/games/game02.jpg';
import game03 from '../assets/games/game03.jpg';
import game04 from '../assets/games/game04.jpg';
import game05 from '../assets/games/game05.jpg';
import game06 from '../assets/games/game06.jpg';
import game07 from '../assets/games/game07.jpg';
import game08 from '../assets/games/game08.jpg';
import game09 from '../assets/games/game09.jpg';
import game10 from '../assets/games/game10.jpg';
import game12 from '../assets/games/game12.jpg';
import game14 from '../assets/games/game14.jpg';
import game15 from '../assets/games/game15.jpg';
import game16 from '../assets/games/game16.jpg';
import game17 from '../assets/games/game17.jpg';
import game19 from '../assets/games/game19.jpg';
import game21 from '../assets/games/game21.jpg';
import game22 from '../assets/games/game22.jpg';
import game23 from '../assets/games/game23.jpg';
import game24 from '../assets/games/game24.jpg';
import game25 from '../assets/games/game25.jpg';
import game26 from '../assets/games/game26.jpg';
import game27 from '../assets/games/game27.jpg';
import game28 from '../assets/games/game28.jpg';
import game29 from '../assets/games/game29.jpg';
import game30 from '../assets/games/game30.jpg';
import game31 from '../assets/games/game31.jpg';
import game32 from '../assets/games/game32.jpg';
import game33 from '../assets/games/game33.jpg';
import game34 from '../assets/games/game34.jpg';
import game35 from '../assets/games/game35.jpg';
import game36 from '../assets/games/game36.jpg';
import game37 from '../assets/games/game37.jpg';
import game38 from '../assets/games/game38.jpg';
import game39 from '../assets/games/game39.jpg';
import game40 from '../assets/games/game40.jpg';
import game41 from '../assets/games/game41.jpg';
import game42 from '../assets/games/game42.jpg';
import game43 from '../assets/games/game43.jpg';
import game44 from '../assets/games/game44.jpg';
import game45 from '../assets/games/game45.jpg';
import game46 from '../assets/games/game46.jpg';
import game47 from '../assets/games/game47.jpg';
import game48 from '../assets/games/game48.jpg';
import game49 from '../assets/games/game49.jpg';
import game50 from '../assets/games/game50.jpg';
import game51 from '../assets/games/game51.jpg';
import game52 from '../assets/games/game52.jpg';
import game53 from '../assets/games/game53.jpg';
import game54 from '../assets/games/game54.jpg';
import game55 from '../assets/games/game55.jpg';
import game56 from '../assets/games/game56.jpg';

const GameSlider = ({ profileId, leftOffset = 108.5 }) => {
  const [sliderGames, setSliderGames] = useState([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;

    const fetchGames = async () => {
      if (!supabase || !profileId) {
        if (isMounted) {
          setSliderGames([]);
          setLoading(false);
        }
        return;
      }

      setLoading(true);
      try {
        const { data: profile, error: profileError } = await supabase
          .from('profiles')
          .select('id')
          .eq('id', profileId)
          .single();
        if (profileError && profileError.code === 'PGRST116') {
          console.log('No profile found, creating for user:', profileId);
          const { error: insertError } = await supabase
            .from('profiles')
            .insert({
              id: profileId,
              username: 'New User',
              location: '',
              latitude: null,
              longitude: null,
              created_at: new Date().toISOString(),
            });
          if (insertError) throw insertError;
        } else if (profileError) {
          throw profileError;
        }

        console.log('Querying Supabase for owned_games with profileId:', profileId);
        const { data, error } = await supabase
          .from('owned_games')
          .select('game_code, up_for_trade')
          .eq('profile_id', profileId);
        if (error) throw error;
        if (isMounted) {
          setSliderGames(data.map(game => ({ code: game.game_code, trade: game.up_for_trade })));
        }
      } catch (err) {
        console.error('Supabase fetch error:', err.message);
        if (isMounted) {
          setError(`Failed to load owned games: ${err.message}`);
          setSliderGames([]);
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchGames();
    return () => {
      isMounted = false;
    };
  }, [profileId]);

  useEffect(() => {
    if (!supabase || !profileId || loading) return;

    const syncGames = async () => {
      try {
        console.log('Syncing owned games to Supabase:', sliderGames);
        const { error } = await supabase
          .from('owned_games')
          .upsert(
            sliderGames.map(game => ({
              profile_id: profileId,
              game_code: game.code,
              up_for_trade: game.trade,
              created_at: new Date().toISOString(),
            })),
            { onConflict: ['profile_id', 'game_code'] }
          );
        if (error) throw error;
      } catch (err) {
        console.error('Supabase sync error:', err.message);
        setError(`Failed to sync games: ${err.message}`);
      }
    };

    syncGames();
  }, [sliderGames, profileId, loading]);

  const handleRemove = async (code) => {
    setSliderGames(sliderGames.filter(game => game.code !== code));
    if (supabase && profileId) {
      try {
        console.log('Removing owned game from Supabase:', code);
        const { error } = await supabase
          .from('owned_games')
          .delete()
          .eq('profile_id', profileId)
          .eq('game_code', code);
        if (error) throw error;
      } catch (err) {
        console.error('Supabase delete error:', err.message);
        setError(`Failed to remove game: ${err.message}`);
      }
    }
  };

  const handleTradeToggle = (code) => {
    setSliderGames(prevGames =>
      prevGames.map(game =>
        game.code === code ? { ...game, trade: !game.trade } : game
      )
    );
  };

  const handleAddGame = (code) => {
    if (!sliderGames.some(game => game.code === code) && sliderGames.length < 500) {
      setSliderGames([...sliderGames, { code, trade: true }]);
      setIsModalOpen(false);
      setSearchTerm('');
    }
  };

  const availableGames = games.filter(game =>
    !sliderGames.some(sliderGame => sliderGame.code === game.code) &&
    game.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const gameImages = {
    'G01': game01, 'G02': game02, 'G03': game03, 'G04': game04, 'G05': game05,
    'G06': game06, 'G07': game07, 'G08': game08, 'G09': game09, 'G10': game10,
    'G12': game12, 'G14': game14, 'G15': game15, 'G16': game16, 'G17': game17,
    'G19': game19, 'G21': game21, 'G22': game22, 'G23': game23, 'G24': game24,
    'G25': game25, 'G26': game26, 'G27': game27, 'G28': game28, 'G29': game29,
    'G30': game30, 'G31': game31, 'G32': game32, 'G33': game33, 'G34': game34,
    'G35': game35, 'G36': game36, 'G37': game37, 'G38': game38, 'G39': game39,
    'G40': game40, 'G41': game41, 'G42': game42, 'G43': game43, 'G44': game44,
    'G45': game45, 'G46': game46, 'G47': game47, 'G48': game48, 'G49': game49,
    'G50': game50, 'G51': game51, 'G52': game52, 'G53': game53, 'G54': game54,
    'G55': game55, 'G56': game56,
  };

  if (loading) {
    return <div className="text-gray-600 text-sm">Loading...</div>;
  }

  return (
    <>
      {error && (
        <div className="text-red-600 text-sm p-2 bg-white rounded absolute top-2 left-2 z-50">
          {error}
        </div>
      )}
      <div
        className="YourGamesSlider absolute inline-flex justify-start items-center scrollbar-hide"
        style={{
          width: '370px',
          height: '256px',
          left: '7px',
          top: '14px',
          gap: '20px',
          overflowX: 'auto',
        }}
      >
        {sliderGames.length === 0 && !error && (
          <div
            className="flex flex-col justify-center items-center relative"
            style={{
              width: '153px',
              height: '256px',
              left: `${leftOffset}px`,
              position: 'absolute',
            }}
          >
            <div
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                width: '100%',
                height: '100%',
                backgroundImage: `url(${mewGif})`,
                backgroundSize: 'contain',
                backgroundPosition: 'center',
                backgroundRepeat: 'no-repeat',
                opacity: 0.4,
                zIndex: 0,
              }}
            />
            <div
              style={{
                backgroundColor: 'rgba(0, 0, 0, 0.7)',
                padding: '5px',
                borderRadius: '4px',
                zIndex: 1,
                position: 'relative',
              }}
            >
              <p
                className="text-center"
                style={{
                  color: '#ffffff',
                  fontWeight: 'bold',
                  fontSize: '14px',
                }}
              >
                No owned games. Add some!
              </p>
            </div>
          </div>
        )}
        {sliderGames.map((game) => {
          const gameData = games.find(g => g.code === game.code) || { image: 'https://placehold.co/118x179', name: 'Unknown' };
          const imageSrc = gameImages[game.code] || gameData.image;
          return (
            <div key={game.code} className="Group6 w-28 h-44 relative" style={{ flexShrink: 0 }}>
              <img
                src={imageSrc}
                alt={gameData.name}
                className="GameWanted1 w-28 h-44 left-0 top-0 absolute object-cover"
                onError={(e) => { e.target.src = 'https://placehold.co/118x179'; }}
              />
              <div
                className="IconButton w-9 h-10 p-2 left-[81px] top-0 absolute rounded-[32px] inline-flex justify-center items-center overflow-hidden cursor-pointer"
                onClick={() => handleRemove(game.code)}
              >
                <div className="X w-5 h-5 relative overflow-hidden">
                  <img src={CrossSvg} alt="Remove" className="Icon w-5 h-5 left-[0px] top-[0px] absolute" />
                </div>
              </div>
              <div
                className={`TradeSwitchToggle w-20 h-4 p-2 left-[18px] top-[93px] absolute rounded-lg inline-flex justify-center items-center gap-2 ${game.trade ? 'bg-red-600' : 'bg-gray-400'} cursor-pointer`}
                onClick={() => handleTradeToggle(game.code)}
              >
                <div className="Title justify-center text-neutral-100 text-[10px] font-normal font-['Wallpoet'] leading-[10px]">
                  For trade
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <div
        className="AddGame absolute justify-start text-red-600 text-base font-normal font-['Wallpoet'] cursor-pointer"
        style={{ width: '107px', height: '13px', left: '270px', top: '6px' }}
        onClick={() => setIsModalOpen(true)}
      >
        <img src={AddGameButtonSvg} alt="Add Game" className="w-full h-full object-contain" />
      </div>
      {isModalOpen && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50"
          onClick={() => setIsModalOpen(false)}
        >
          <div
            className="bg-white text-black p-4 rounded-lg w-80"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="grid grid-cols-[1fr_32px] items-center mb-2 gap-2">
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="p-2 border rounded text-black"
                placeholder="Search games..."
                style={{ width: '100%' }}
              />
              <button
                className="text-red-600 text-2xl font-bold justify-self-end"
                onClick={() => setIsModalOpen(false)}
              >
                ×
              </button>
            </div>
            <div className="max-h-80 overflow-y-auto scrollbar-hide">
              {availableGames.length === 0 ? (
                <div className="text-gray-600 text-sm p-2">No games found</div>
              ) : (
                availableGames.map(game => (
                  <div
                    key={game.code}
                    className="p-2 hover:bg-gray-100 cursor-pointer text-black"
                    onClick={() => handleAddGame(game.code)}
                  >
                    {game.name}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
      <style jsx>{`
        .scrollbar-hide::-webkit-scrollbar {
          display: none;
        }
        .scrollbar-hide {
          -ms-overflow-style: none;
          scrollbar-width: none;
          -webkit-overflow-scrolling: touch;
        }
      `}</style>
    </>
  );
};

export default GameSlider;