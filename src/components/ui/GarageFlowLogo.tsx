interface GarageFlowIconProps {
  className?: string;
}

/**
 * Exact 8-tooth precision gear path centered at (32, 32)
 * Outer radius: 29.5, Root radius: 23.0
 */
const GEAR_PATH =
  'M26.63 9.64 L27.64 2.82 L36.36 2.82 L37.37 9.64 L44.02 12.39 L49.55 8.29 L55.71 14.45 L51.61 19.98 L54.36 26.63 L61.18 27.64 L61.18 36.36 L54.36 37.37 L51.61 44.02 L55.71 49.55 L49.55 55.71 L44.02 51.61 L37.37 54.36 L36.36 61.18 L27.64 61.18 L26.63 54.36 L19.98 51.61 L14.45 55.71 L8.29 49.55 L12.39 44.02 L9.64 37.37 L2.82 36.36 L2.82 27.64 L9.64 26.63 L12.39 19.98 L8.29 14.45 L14.45 8.29 L19.98 12.39 Z';

/**
 * Clean vector GarageFlow emblem combining a bright blue precision gear,
 * deep navy inner hub, and crisp white motorcycle silhouette.
 */
export function GarageFlowIcon({ className = 'w-8 h-8' }: GarageFlowIconProps) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      {/* Bright blue outer gear with navy-blue depth bevel */}
      <path
        d={GEAR_PATH}
        fill="#2563EB"
        stroke="#1D4ED8"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />

      {/* Inner white rim accent separating gear teeth and navy core */}
      <circle cx="32" cy="32" r="19.6" fill="#0B192C" stroke="#FFFFFF" strokeWidth="1.8" />

      {/* Crisp motorcycle silhouette inside the gear hub */}
      {/* Rear & front wheels */}
      <circle cx="21.5" cy="38.5" r="5" stroke="#FFFFFF" strokeWidth="2.5" />
      <circle cx="42.5" cy="38.5" r="5" stroke="#FFFFFF" strokeWidth="2.5" />
      <circle cx="21.5" cy="38.5" r="1.7" fill="#3B82F6" />
      <circle cx="42.5" cy="38.5" r="1.7" fill="#3B82F6" />

      {/* Swingarm, engine block, and seat-to-tank chassis */}
      <path
        d="M21.5 38.5H30.5L35 30.5H25.5L21.5 38.5Z"
        stroke="#FFFFFF"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M23.5 30.8H28.8L31.8 27.6H35.6L38.2 29.8"
        stroke="#FFFFFF"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Fuel tank highlight stroke in bright blue */}
      <path
        d="M31 29.8H35.5"
        stroke="#60A5FA"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      {/* Front fork down to front axle + handlebar */}
      <path
        d="M34.5 24.5H37.8L42.5 38.5"
        stroke="#FFFFFF"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Sleek tail & headlamp dot */}
      <path
        d="M19.8 31.2L23.5 30.8"
        stroke="#FFFFFF"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <circle cx="40.6" cy="28.7" r="1.4" fill="#60A5FA" />
    </svg>
  );
}

interface GarageFlowLogoProps {
  /** 'on-dark' for navy surfaces (white + bright blue text); 'on-light' for white surfaces (navy + bright blue text). */
  variant?: 'on-dark' | 'on-light';
  /** Responsive size preset keeping icon and wordmark balanced from narrow Android screens to desktop. */
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<
  NonNullable<GarageFlowLogoProps['size']>,
  { icon: string; text: string; gap: string }
> = {
  sm: {
    icon: 'w-7 h-7',
    text: 'text-[16px]',
    gap: 'gap-2',
  },
  md: {
    icon: 'w-8 h-8 sm:w-9 sm:h-9',
    text: 'text-[17px] sm:text-[18px]',
    gap: 'gap-2.5',
  },
  lg: {
    icon: 'w-9 h-9 lg:w-11 lg:h-11',
    text: 'text-[19px] lg:text-[22px]',
    gap: 'gap-2.5 lg:gap-3',
  },
};

export function GarageFlowLogo({
  variant = 'on-dark',
  size = 'md',
  className = '',
}: GarageFlowLogoProps) {
  const s = SIZE_CLASSES[size];
  const garageColor = variant === 'on-dark' ? 'text-white' : 'text-navy-900';
  const flowColor = variant === 'on-dark' ? 'text-blue-400' : 'text-brand-600';

  return (
    <span
      className={`inline-flex items-center ${s.gap} whitespace-nowrap shrink-0 select-none ${className}`}
    >
      <GarageFlowIcon className={s.icon} />
      <span className={`${s.text} font-bold tracking-tight leading-none`}>
        <span className={garageColor}>Garage</span>
        <span className={flowColor}>Flow</span>
      </span>
    </span>
  );
}
