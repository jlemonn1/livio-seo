import { useRef, useEffect, useState, useCallback } from 'react';
import gsap from 'gsap';

interface AnimatedLogoProps {
  version?: 1 | 2 | 3 | 4;
  size?: number;
  onAnimationComplete?: () => void;
  autoPlay?: boolean;
}

// Layer definitions with exact positions from the original 545x545 logo
const LAYERS = [
  { id: 'frame', src: '/logo-parts/frame.png', x: 7, y: 7, w: 531, h: 531 },
  { id: 'scene', src: '/logo-parts/scene.png', x: 44, y: 44, w: 457, h: 316 },
  { id: 'banner', src: '/logo-parts/banner-bg.png', x: 41, y: 351, w: 460, h: 175 },
  { id: 'district', src: '/logo-parts/district-text.png', x: 51, y: 396, w: 444, h: 64 },
  { id: 'text420', src: '/logo-parts/text-420.png', x: 171, y: 446, w: 204, h: 59 },
  { id: 'character', src: '/logo-parts/character.png', x: 81, y: 81, w: 379, h: 349 },
  { id: 'hat', src: '/logo-parts/hat.png', x: 161, y: 46, w: 209, h: 154 },
  { id: 'weed', src: '/logo-parts/weed.png', x: 331, y: 121, w: 169, h: 169 },
];

// Smoke positions for version 2
const SMOKE_POSITIONS = [
  { cx: 150, cy: 180, r: 50 },
  { cx: 380, cy: 150, r: 60 },
  { cx: 280, cy: 280, r: 45 },
  { cx: 420, cy: 250, r: 55 },
  { cx: 120, cy: 300, r: 48 },
  { cx: 350, cy: 320, r: 52 },
];

export default function AnimatedLogo({ 
  version = 1, 
  size = 400, 
  onAnimationComplete,
  autoPlay = true 
}: AnimatedLogoProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const timelineRef = useRef<gsap.core.Timeline | null>(null);
  const [imagesLoaded, setImagesLoaded] = useState(false);

  const ORIGINAL_SIZE = 545;
  const scale = size / ORIGINAL_SIZE;

  const playAnimation = useCallback(() => {
    if (!svgRef.current || !imagesLoaded) return;
    
    if (timelineRef.current) {
      timelineRef.current.kill();
    }

    const svg = svgRef.current;
    const tl = gsap.timeline({
      onComplete: () => onAnimationComplete?.()
    });
    timelineRef.current = tl;

    // Get layer elements
    const frame = svg.querySelector('#layer-frame');
    const scene = svg.querySelector('#layer-scene');
    const banner = svg.querySelector('#layer-banner');
    const district = svg.querySelector('#layer-district');
    const text420 = svg.querySelector('#layer-text420');
    const character = svg.querySelector('#layer-character');
    const hat = svg.querySelector('#layer-hat');
    const weed = svg.querySelector('#layer-weed');
    const smokeParticles = svg.querySelectorAll('.smoke-particle');

    // Reset initial states
    gsap.set([frame, scene, banner, district, text420, character, hat, weed], { opacity: 0 });
    gsap.set(smokeParticles, { opacity: 0, scale: 0 });

    switch (version) {
      case 1: // The District Build
        gsap.set(frame, { opacity: 1, strokeDashoffset: 1000 });
        gsap.set(scene, { opacity: 0, y: 40 * scale });
        gsap.set(banner, { opacity: 0, scaleX: 0, transformOrigin: '270px 420px' });
        gsap.set(district, { opacity: 0, y: -80 * scale });
        gsap.set(text420, { opacity: 0, y: -120 * scale, scale: 1.2, transformOrigin: '270px 470px' });
        gsap.set(character, { opacity: 0, x: -200 * scale });
        gsap.set(hat, { opacity: 0, y: -60 * scale, scale: 0.5, transformOrigin: `${(161 + 104.5) * scale}px ${(46 + 77) * scale}px` });
        gsap.set(weed, { opacity: 0, scale: 0, rotation: -45, transformOrigin: `${(331 + 84.5) * scale}px ${(121 + 84.5) * scale}px` });

        // Animate frame stroke draw effect
        if (frame) {
          const frameLength = 1500; // approximate
          gsap.set(frame, { 
            opacity: 1,
            strokeDasharray: frameLength,
            strokeDashoffset: frameLength 
          });
          tl.to(frame, { strokeDashoffset: 0, duration: 0.8, ease: 'power2.inOut' });
        }
        
        tl.to(scene, { opacity: 1, y: 0, duration: 0.7, ease: 'power2.out' }, 0.4)
          .to(banner, { opacity: 1, scaleX: 1, duration: 0.5, ease: 'power3.out' }, 0.6)
          .to(district, { opacity: 1, y: 0, duration: 0.5, ease: 'bounce.out' }, 0.8)
          .to(text420, { opacity: 1, y: 0, scale: 1, duration: 0.7, ease: 'power3.out' }, 1.0)
          .to(character, { opacity: 1, x: 0, duration: 0.8, ease: 'power2.out' }, 0.8)
          .to(hat, { opacity: 1, y: 0, scale: 1, duration: 0.4, ease: 'back.out(1.7)' }, 1.3)
          .to(weed, { opacity: 1, scale: 1, rotation: 0, duration: 0.5, ease: 'back.out(1.7)' }, 1.5);
        break;

      case 2: // Green Smoke Intro
        gsap.set(smokeParticles, { opacity: 0.6, scale: 0, transformOrigin: 'center center' });
        gsap.set(frame, { opacity: 0 });
        gsap.set(scene, { opacity: 0, filter: 'blur(10px)' });
        gsap.set(character, { opacity: 0, x: -200 * scale });
        gsap.set(hat, { opacity: 0, y: -60 * scale, scale: 0.5 });
        gsap.set(weed, { opacity: 0, scale: 0, rotation: -45 });
        gsap.set(banner, { opacity: 0, scaleX: 0, transformOrigin: '270px 420px' });
        gsap.set(district, { opacity: 0, y: -80 * scale });
        gsap.set(text420, { opacity: 0, y: -120 * scale, scale: 1.2 });

        tl.to(smokeParticles, { scale: 1.5, opacity: 0, duration: 1.5, stagger: 0.2, ease: 'power1.out' }, 0)
          .to(frame, { opacity: 1, duration: 0.8, ease: 'power2.out' }, 0.3)
          .to(scene, { opacity: 1, filter: 'blur(0px)', duration: 1, ease: 'power2.out' }, 0.6)
          .to(character, { opacity: 1, x: 0, duration: 0.9, ease: 'power2.out' }, 0.8)
          .to(hat, { opacity: 1, y: 0, scale: 1, duration: 0.4, ease: 'back.out(1.7)' }, 1.2)
          .to(weed, { opacity: 1, scale: 1, rotation: 0, duration: 0.5, ease: 'back.out(1.7)' }, 1.4)
          .to(banner, { opacity: 1, scaleX: 1, duration: 0.5, ease: 'power3.out' }, 1.0)
          .to(district, { opacity: 1, y: 0, duration: 0.6, ease: 'power2.out' }, 1.2)
          .to(text420, { opacity: 1, y: 0, scale: 1, duration: 0.6, ease: 'elastic.out(1, 0.5)' }, 1.6)
          .to(smokeParticles, { opacity: 0.2, scale: 1.2, duration: 2, yoyo: true, repeat: -1, ease: 'sine.inOut', stagger: 0.3 }, 2);
        break;

      case 3: // Comic Book Slam
        gsap.set(frame, { opacity: 0, scale: 0, transformOrigin: '272.5px 272.5px' });
        gsap.set(scene, { opacity: 0, scaleY: 0, transformOrigin: '272.5px 360px' });
        gsap.set(banner, { opacity: 0, scaleX: 0, transformOrigin: '270px 420px' });
        gsap.set(district, { opacity: 1, rotation: -20, y: -100 * scale });
        gsap.set(text420, { opacity: 1, y: -150 * scale });
        gsap.set(character, { opacity: 0, x: -200 * scale });
        gsap.set(hat, { opacity: 0, y: -60 * scale, scale: 0.5 });
        gsap.set(weed, { opacity: 0, scale: 0, rotation: -45 });

        tl.to(frame, { opacity: 1, scale: 1, duration: 0.6, ease: 'elastic.out(1, 0.5)' })
          .to(scene, { opacity: 1, scaleY: 1, duration: 0.4, ease: 'back.out(1.7)' }, '-=0.3')
          .to(banner, { opacity: 1, scaleX: 1, duration: 0.4, ease: 'power3.out' }, '-=0.2')
          .to(district, { rotation: 0, y: 0, duration: 0.5, ease: 'bounce.out' }, '-=0.2')
          .to(text420, { y: 0, duration: 0.5, ease: 'bounce.out' }, '-=0.3')
          .to(character, { opacity: 1, x: 0, duration: 0.6, ease: 'power2.out' }, '-=0.5')
          .to(hat, { opacity: 1, y: 0, scale: 1, duration: 0.3, ease: 'back.out(2)' }, '-=0.2')
          .to(weed, { opacity: 1, scale: 1, rotation: 0, duration: 0.4, ease: 'back.out(1.7)' }, '-=0.2');
        break;

      case 4: // Slot Machine Drop
        gsap.set(frame, { opacity: 1, rotation: -180, transformOrigin: '272.5px 272.5px' });
        gsap.set(scene, { opacity: 1, y: -200 * scale });
        gsap.set(banner, { opacity: 1, scaleX: 0, transformOrigin: '270px 420px' });
        gsap.set(district, { opacity: 1, y: -300 * scale });
        gsap.set(text420, { opacity: 1, y: -400 * scale, scale: 1.5, transformOrigin: '270px 470px' });
        gsap.set(character, { opacity: 1, y: -250 * scale });
        gsap.set(hat, { opacity: 1, y: -300 * scale });
        gsap.set(weed, { opacity: 1, x: 200 * scale, scale: 1, rotation: 0 });

        tl.to(frame, { rotation: 0, duration: 1, ease: 'power2.inOut' })
          .to(scene, { y: 0, duration: 0.6, ease: 'bounce.out' }, '-=0.4')
          .to(banner, { scaleX: 1, duration: 0.4, ease: 'power3.out' }, '-=0.2')
          .to(district, { y: 0, duration: 0.7, ease: 'bounce.out' }, '-=0.3')
          .to(text420, { y: 0, scale: 1, duration: 0.8, ease: 'bounce.out' }, '-=0.4')
          .to(character, { y: 0, duration: 0.7, ease: 'bounce.out' }, '-=0.6')
          .to(hat, { y: 0, duration: 0.5, ease: 'bounce.out' }, '-=0.4')
          .to(weed, { x: 0, duration: 0.6, ease: 'back.out(1.7)' }, '-=0.3');
        break;
    }
  }, [version, onAnimationComplete, imagesLoaded, scale]);

  useEffect(() => {
    // Preload images
    const promises = LAYERS.map(layer => {
      return new Promise<void>((resolve) => {
        const img = new Image();
        img.onload = () => resolve();
        img.onerror = () => resolve(); // continue even if one fails
        img.src = layer.src;
      });
    });

    Promise.all(promises).then(() => {
      setImagesLoaded(true);
    });
  }, []);

  useEffect(() => {
    if (imagesLoaded && autoPlay) {
      const timer = setTimeout(() => {
        playAnimation();
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [imagesLoaded, autoPlay, playAnimation]);

  useEffect(() => {
    return () => {
      if (timelineRef.current) {
        timelineRef.current.kill();
      }
    };
  }, []);

  return (
    <div className="animated-logo-container" style={{ width: size, height: size, position: 'relative' }}>
      <svg
        ref={svgRef}
        viewBox={`0 0 ${ORIGINAL_SIZE} ${ORIGINAL_SIZE}`}
        width={size}
        height={size}
        style={{ overflow: 'visible' }}
      >
        <defs>
          <filter id="glow">
            <feGaussianBlur stdDeviation="2" result="coloredBlur"/>
            <feMerge>
              <feMergeNode in="coloredBlur"/>
              <feMergeNode in="SourceGraphic"/>
            </feMerge>
          </filter>
        </defs>

        {/* Smoke particles (version 2) */}
        {version === 2 && SMOKE_POSITIONS.map((pos, i) => (
          <circle
            key={i}
            className="smoke-particle"
            cx={pos.cx}
            cy={pos.cy}
            r={pos.r}
            fill="#4a8c2a"
            opacity="0"
          />
        ))}

        {/* Layer images - ordered back to front */}
        {LAYERS.map((layer) => (
          <image
            key={layer.id}
            id={`layer-${layer.id}`}
            href={layer.src}
            x={layer.x}
            y={layer.y}
            width={layer.w}
            height={layer.h}
            opacity="0"
            style={{ imageRendering: 'auto' }}
          />
        ))}
      </svg>

      
    </div>
  );
}
