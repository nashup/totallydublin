import { useEffect, useState } from "react";

interface SplashScreenProps {
  onFinished: () => void;
  minDuration?: number;
}

export function SplashScreen({ onFinished, minDuration = 2500 }: SplashScreenProps) {
  const [dots, setDots] = useState("");

  useEffect(() => {
    const interval = setInterval(() => {
      setDots((prev) => (prev.length >= 3 ? "" : prev + "."));
    }, 500);

    const timer = setTimeout(() => {
      onFinished();
    }, minDuration);

    return () => {
      clearInterval(interval);
      clearTimeout(timer);
    };
  }, [onFinished, minDuration]);

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-gradient-to-b from-[#0c1829] via-[#153448] to-[#1a6b5a] overflow-hidden">
      <div className="absolute inset-0 opacity-20">
        <div className="absolute bottom-0 left-0 right-0 h-[60%]">
          <svg viewBox="0 0 400 300" className="w-full h-full" preserveAspectRatio="xMidYMax meet">
            <defs>
              <linearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#1a3a4a" stopOpacity="0" />
                <stop offset="100%" stopColor="#2d8a7a" stopOpacity="0.3" />
              </linearGradient>
            </defs>
            <rect x="60" y="120" width="30" height="80" rx="2" fill="#2a5a6a" opacity="0.6" />
            <rect x="65" y="125" width="8" height="8" rx="1" fill="#4ecdc4" opacity="0.3" />
            <rect x="78" y="125" width="8" height="8" rx="1" fill="#4ecdc4" opacity="0.5" />
            <rect x="65" y="138" width="8" height="8" rx="1" fill="#4ecdc4" opacity="0.4" />
            <rect x="78" y="138" width="8" height="8" rx="1" fill="#4ecdc4" opacity="0.3" />
            <rect x="100" y="100" width="40" height="100" rx="2" fill="#2a5a6a" opacity="0.5" />
            <rect x="105" y="105" width="10" height="10" rx="1" fill="#4ecdc4" opacity="0.4" />
            <rect x="120" y="105" width="10" height="10" rx="1" fill="#4ecdc4" opacity="0.3" />
            <rect x="105" y="120" width="10" height="10" rx="1" fill="#4ecdc4" opacity="0.5" />
            <rect x="120" y="120" width="10" height="10" rx="1" fill="#4ecdc4" opacity="0.4" />
            <rect x="150" y="80" width="35" height="120" rx="2" fill="#2a5a6a" opacity="0.7" />
            <polygon points="150,80 167,60 185,80" fill="#3a7a8a" opacity="0.5" />
            <rect x="230" y="110" width="45" height="90" rx="2" fill="#2a5a6a" opacity="0.5" />
            <rect x="290" y="130" width="30" height="70" rx="2" fill="#2a5a6a" opacity="0.6" />
            <ellipse cx="200" cy="200" rx="180" ry="8" fill="#1a4a5a" opacity="0.3" />
            <path d="M0 195 Q100 185 200 195 Q300 205 400 195 L400 300 L0 300 Z" fill="#1a5a5a" opacity="0.2" />
          </svg>
        </div>
      </div>

      <div className="relative z-10 flex flex-col items-center text-center px-8">
        <div className="mb-4">
          <img
            src={`${import.meta.env.BASE_URL}images/logo.png`}
            alt="Totally Dublin"
            className="w-16 h-16 object-contain"
          />
        </div>

        <h1 className="font-display font-black text-5xl tracking-tight text-white mb-2">
          Totally Dublin
        </h1>

        <div className="mt-12 flex flex-col items-center gap-4">
          <div className="flex gap-2">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="w-2.5 h-2.5 rounded-full bg-teal-400 animate-bounce"
                style={{ animationDelay: `${i * 0.2}s` }}
              />
            ))}
          </div>
          <p className="text-white/80 text-sm font-medium">
            Loading Dublin updates{dots}
          </p>
        </div>
      </div>

      <div className="absolute bottom-8 left-0 right-0 text-center">
        <p className="text-white/40 text-xs font-medium tracking-wide">
          Powered by Dublin Smart Data
        </p>
      </div>
    </div>
  );
}
