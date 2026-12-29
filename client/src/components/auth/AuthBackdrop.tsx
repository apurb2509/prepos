import { useEffect, useState } from 'react';
import landingImage1 from '../../images/landing_page_1.jpg';
import landingImage2 from '../../images/landing_page_2.jpg';
import landingImage3 from '../../images/landing_page_3.jpg';
import landingImage4 from '../../images/landing_page_4.jpg';
import landingImage5 from '../../images/landing_page_5.jpg';

const LANDING_IMAGES = [
  landingImage1,
  landingImage2,
  landingImage3,
  landingImage4,
  landingImage5,
];
const IMAGE_ROTATION_MS = 3500;

export function AuthBackdrop() {
  const [activeImageIdx, setActiveImageIdx] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setActiveImageIdx((prev) => (prev + 1) % LANDING_IMAGES.length);
    }, IMAGE_ROTATION_MS);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <>
      {LANDING_IMAGES.map((src, idx) => (
        <img
          key={src}
          src={src}
          alt=""
          aria-hidden="true"
          data-testid="login-bg-image"
          data-active={idx === activeImageIdx ? 'true' : 'false'}
          className={`absolute inset-0 w-full h-full object-cover object-center scale-[1.01] blur-[1px] transition-opacity duration-1000 ease-in-out ${
            idx === activeImageIdx ? 'opacity-100' : 'opacity-0'
          }`}
        />
      ))}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-b from-white/65 via-white/35 to-white/60"
      />
    </>
  );
}

