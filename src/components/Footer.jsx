import FooterLogoSvg from '../SVG/FooterLogo.svg';

const Footer = () => {
  return (
    <div
      className="Footer relative"
      style={{
        width: '392px',
        height: '54px',
        margin: '0 auto',
        marginTop: '20px', // Adjustable gap
      }}
    >
      <div
        className="Rectangle7 absolute"
        style={{
          width: '392px',
          height: '54px',
          left: '0px',
          top: '0px',
          background: '#FF0000',
        }}
      />
      <div
        className="NINTRADE absolute"
        style={{
          width: '249px',
          height: '40px',
          left: 'calc(50% - 249px/2)',
          top: '7px', // Adjusted from 1123px to 7px relative to Footer
          fontFamily: 'Wallpoet',
          fontStyle: 'normal',
          fontWeight: 400,
          fontSize: '40px',
          lineHeight: '40px',
          color: '#FFFFFF',
        }}
      >
        <img src={FooterLogoSvg} alt="NINTRADE" className="w-full h-full object-contain" />
      </div>
    </div>
  );
};

export default Footer;