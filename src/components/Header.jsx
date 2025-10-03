import Logo from '../SVG/Logo.svg';
import SupportIcon from '../SVG/Support.svg';
import ChatIcon from '../SVG/chat_button.svg';
import ProfileIcon from '../SVG/Profile_Button.svg';

const Header = ({ onMenuClick, onChatClick, unreadCount }) => {
  return (
    <header
      className="w-[392.63px] h-[60px] bg-white flex-shrink-0 flex items-center justify-between px-1 relative"
      style={{ maxWidth: '100%', margin: '0 auto' }}
    >
      {/* Logo */}
      <div
        className="w-[163px] h-[39px] flex items-center justify-center"
        style={{ position: 'absolute', left: '4px', top: '30%', transform: 'translateY(-50%)' }}
      >
        <img src={Logo} alt="NINTRADE Logo" className="w-[163px] h-[39px] object-contain" />
      </div>

      {/* Icons Row */}
      <div className="flex items-center space-x-4">
        {/* Support Button with Link */}
        <a
          href="https://coff.ee/nintrade"
          target="_blank"
          rel="noopener noreferrer"
          className="w-[99.91px] h-[21px] flex items-center justify-center"
          style={{ position: 'absolute', left: '173px', top: '30%', transform: 'translateY(-50%)' }}
        >
          <img src={SupportIcon} alt="Support Icon" className="w-[99.91px] h-[21px] object-contain cursor-pointer" />
        </a>

        {/* Chat Button with Smaller Badge */}
        <div
          className="w-[20px] h-[20px] cursor-pointer relative"
          style={{ position: 'absolute', left: '72.01%', top: '30%', transform: 'translate(-50%, -50%)' }}
          onClick={onChatClick}
        >
          <img src={ChatIcon} alt="Chat Icon" className="w-[20px] h-[20px] object-contain" />
          {unreadCount > 0 && (
            <div
              style={{
                position: 'absolute',
                top: '-4px',
                right: '-8px',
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
            >
              {unreadCount}
            </div>
          )}
        </div>

        {/* Profile Button */}
        <div
          className="w-[68.25px] h-[14px] flex items-center justify-center cursor-pointer"
          style={{ position: 'absolute', left: '308px', top: '30%', transform: 'translateY(-50%)' }}
          onClick={onMenuClick}
        >
          <img src={ProfileIcon} alt="Profile Icon" className="w-[68.25px] h-[14px] object-contain" />
        </div>
      </div>
    </header>
  );
};

export default Header;