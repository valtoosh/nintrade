import WantedGamesSvg from '../SVG/Wanted_Games.svg';
import AddGameButtonSvg from '../SVG/Add_Game_button.svg';
import WantedGamesSlider from './WantedGamesSlider';
import { useEffect, useState, Component } from 'react';
import { supabase } from '../supabaseClient';

class ErrorBoundary extends Component {
  state = { hasError: false, error: null };

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  render() {
    if (this.state.hasError) {
      // Suppress error message, render nothing or a fallback UI if needed
      return null; // or <div style={{ height: '256px' }} /> to maintain layout
    }
    return this.props.children;
  }
}

const WantedGames = () => {
  const [profileId, setProfileId] = useState(null);

  useEffect(() => {
    const getUser = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        setProfileId(user?.id || null);
      } catch (err) {
        console.error('Auth error:', err);
        setProfileId(null);
      }
    };
    getUser();
  }, []);

  return (
    <div
      className="WantedGamesSection relative"
      style={{
        width: '373px',
        height: '300px',
        margin: '0 auto',
        marginTop: '20px',
      }}
    >
      <div
        className="WantedGames absolute justify-start text-red-600 text-2xl font-normal font-['Wallpoet']"
        style={{
          width: '175px',
          height: '24px',
          left: '4px',
          top: '0px',
        }}
      >
        <img src={WantedGamesSvg} alt="Wanted Games" className="w-full h-full object-contain" />
      </div>
      <div
        className="AddGame absolute justify-start text-red-600 text-base font-normal font-['Wallpoet']"
        style={{
          width: '107px',
          height: '13px',
          left: '270px',
          top: '6px',
        }}
      >
        <img src={AddGameButtonSvg} alt="Add Game" className="w-full h-full object-contain" />
      </div>
      <ErrorBoundary>
        <WantedGamesSlider profileId={profileId} />
      </ErrorBoundary>
    </div>
  );
};

export default WantedGames;