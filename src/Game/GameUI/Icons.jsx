import React from "react";

const base = (size = 18, className = "", style = undefined) => ({
  width: size,
  height: size,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.9,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": "true",
  className: className || undefined,
  style: { display: "block", flexShrink: 0, ...style },
});

export const IconWarning = ({ size = 18, style }) => (
  <svg {...base(size, "", style)}>
    <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" />
    <line x1="12" y1="9" x2="12" y2="13" />
    <line x1="12" y1="17" x2="12.01" y2="17" />
  </svg>
);

export const IconInfantry = ({ size = 18, style }) => (
  <svg {...base(size, "", style)}>
    <path d="M12 2.5 5 5.5v6c0 5 3.4 8.5 7 10 3.6-1.5 7-5 7-10v-6l-7-3Z" />
    <path d="M12 7.5v8" />
    <path d="M9 10.5h6" />
  </svg>
);

export const IconArmor = ({ size = 18, style }) => (
  <svg {...base(size, "", style)}>
    <rect x="3" y="12" width="18" height="5" rx="2.5" />
    <path d="M6 12l2-4h6l2 4" />
    <line x1="15" y1="9.5" x2="21" y2="9.5" />
    <circle cx="7" cy="14.5" r="0.8" fill="currentColor" stroke="none" />
    <circle cx="12" cy="14.5" r="0.8" fill="currentColor" stroke="none" />
    <circle cx="17" cy="14.5" r="0.8" fill="currentColor" stroke="none" />
  </svg>
);

export const IconAir = ({ size = 18, style }) => (
  <svg {...base(size, "", style)}>
    <path d="M12 2.5v19" />
    <path d="M12 8.5 4.5 13v2l7.5-2.5L19.5 15v-2L12 8.5Z" />
    <path d="M9 19l3-1.5 3 1.5" />
  </svg>
);

export const IconNaval = ({ size = 18, style }) => (
  <svg {...base(size, "", style)}>
    <circle cx="12" cy="5.5" r="2" />
    <line x1="12" y1="7.5" x2="12" y2="21" />
    <path d="M5 13H2a10 10 0 0 0 20 0h-3" />
    <line x1="8" y1="10" x2="16" y2="10" />
  </svg>
);

export const IconArtillery = ({ size = 18, style }) => (
  <svg {...base(size, "", style)}>
    <circle cx="8" cy="16" r="4" />
    <path d="M10.8 13.2 19 5" />
    <path d="M16 4l4 4" />
    <path d="M13 18h7" />
    <circle cx="8" cy="16" r="1.2" fill="currentColor" stroke="none" />
  </svg>
);

export const IconGarrison = ({ size = 18, style }) => (
  <svg {...base(size, "", style)}>
    <path d="M4 21V9h16v12" />
    <path d="M4 9V5h3v2h3V5h4v2h3V5h3v4" />
    <path d="M10 21v-5a2 2 0 0 1 4 0v5" />
    <line x1="2" y1="21" x2="22" y2="21" />
  </svg>
);

export const IconBell = ({ size = 16, style }) => (
  <svg {...base(size, "", style)}>
    <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
    <path d="M13.73 21a2 2 0 0 1-3.46 0" />
  </svg>
);

export const IconVolumeOn = ({ size = 16, style }) => (
  <svg {...base(size, "", style)}>
    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
    <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
    <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
  </svg>
);

export const IconVolumeOff = ({ size = 16, style }) => (
  <svg {...base(size, "", style)}>
    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
    <line x1="23" y1="9" x2="17" y2="15" />
    <line x1="17" y1="9" x2="23" y2="15" />
  </svg>
);

export const IconMessage = ({ size = 15, style }) => (
  <svg {...base(size, "", style)}>
    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2Z" />
  </svg>
);

export const IconFlag = ({ size = 15, style }) => (
  <svg {...base(size, "", style)}>
    <path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1Z" />
    <line x1="4" y1="22" x2="4" y2="15" />
  </svg>
);

export const IconBolt = ({ size = 15, style }) => (
  <svg {...base(size, "", style)}>
    <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
  </svg>
);

export const IconClock = ({ size = 14, style }) => (
  <svg {...base(size, "", style)}>
    <circle cx="12" cy="12" r="9" />
    <polyline points="12 7 12 12 15.5 14" />
  </svg>
);

export const IconClose = ({ size = 15, style }) => (
  <svg {...base(size, "", style)}>
    <line x1="18" y1="6" x2="6" y2="18" />
    <line x1="6" y1="6" x2="18" y2="18" />
  </svg>
);

export const IconEdit = ({ size = 14, style }) => (
  <svg {...base(size, "", style)}>
    <path d="M12 20h9" />
    <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
  </svg>
);

export const IconHome = ({ size = 14, style }) => (
  <svg {...base(size, "", style)}>
    <path d="M3 10.5 12 3l9 7.5" />
    <path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5" />
    <path d="M9 21v-6h6v6" />
  </svg>
);

export const IconDocument = ({ size = 14, style }) => (
  <svg {...base(size, "", style)}>
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
    <polyline points="14 2 14 8 20 8" />
    <line x1="8" y1="13" x2="16" y2="13" />
    <line x1="8" y1="17" x2="13" y2="17" />
  </svg>
);

const UNIT_ICONS = {
  infantry: IconInfantry,
  armor: IconArmor,
  air: IconAir,
  naval: IconNaval,
  artillery: IconArtillery,
  garrison: IconGarrison,
};

export const UnitTypeIcon = ({ type, size = 18, style }) => {
  const Icon = UNIT_ICONS[type] || IconInfantry;
  return <Icon size={size} style={style} />;
};
