'use client';

type AnimationState = 'idle' | 'email' | 'password' | 'success';

interface MascotAnimationProps {
  state: AnimationState;
}

// Maps animation states to video files
const animationFiles: Record<AnimationState, string> = {
  idle: '/animations/login-idle.webm',
  email: '/animations/login-email.webm',
  password: '/animations/login-password.webm',
  success: '/animations/login-success.webm',
};

export function MascotAnimation({ state }: MascotAnimationProps) {
  // Fallback to emoji when video files aren't available
  const emojis: Record<AnimationState, string> = {
    idle: '🧠',
    email: '📧',
    password: '🔒',
    success: '🎉',
  };

  return (
    <div className="w-32 h-32 rounded-full bg-[var(--color-surface)] flex items-center justify-center overflow-hidden">
      {/* Try video first, fallback to emoji */}
      <video
        key={state}
        autoPlay
        loop={state !== 'success'}
        muted
        playsInline
        className="w-full h-full object-cover"
        onError={(e) => {
          // Hide video on error, emoji will show
          (e.target as HTMLVideoElement).style.display = 'none';
        }}
      >
        <source src={animationFiles[state]} type="video/webm" />
      </video>
      <span className="text-5xl absolute">{emojis[state]}</span>
    </div>
  );
}
