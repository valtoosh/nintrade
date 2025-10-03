import React from 'react';
import advertisementGif from '../assets/gifs/evolution.gif';

const Advertisement = ({ sectionTopOffset = 0, speed = 1 }) => {
  return (
    <section
      className="flex items-center justify-center relative"
      style={{
        width: '383.128px',
        height: '245px',
        marginTop: `${sectionTopOffset}px`,
        marginLeft: 'auto',
        marginRight: 'auto',
      }}
    >
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: '100%',
          height: '100%',
          backgroundImage: `url(${advertisementGif})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          opacity: 0.2,
          zIndex: 0,
          animation: 'gifAnimation linear infinite',
          animationDuration: `${speed}s`,
        }}
      />
      <div
        style={{
          backgroundColor: 'rgba(0, 0, 0, 0.7)',
          padding: '10px',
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
          }}
        >
          Login/Sign Up by clicking on the Profile Button, and setup your profile, by entering Location and username in Profile Sidebar
        </p>
      </div>
      <style>
        {`
          @keyframes gifAnimation {
            0% { background-position: 0 0; }
            100% { background-position: 0 100%; }
          }
        `}
      </style>
    </section>
  );
};

export default Advertisement;