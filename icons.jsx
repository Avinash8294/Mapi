import React from "react";

const base = {
  viewBox: "0 0 24 24",
  width: 20,
  height: 20,
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.9,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
};

export const Icon = {
  back: (
    <svg {...base} width={22} height={22} strokeWidth={2.2}>
      <path d="M15 18l-6-6 6-6" />
    </svg>
  ),
  settings: (
    <svg {...base}>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.01a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  ),
  magnet: (
    <svg {...base}>
      <path d="M6 15v-5a6 6 0 1 1 12 0v5" />
      <path d="M6 11h4" />
      <path d="M14 11h4" />
      <path d="M6 15h4v-5a2 2 0 1 1 4 0v5h4" />
      <path d="M7.5 19l-.5 2M12 19.5v2M16.5 19l.5 2" strokeWidth={1.6} />
    </svg>
  ),
  polygon: (
    <svg {...base}>
      <path d="M12 4.5l7 5.1-2.7 8.4H7.7L5 9.6z" />
      <circle cx="12" cy="4.5" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="19" cy="9.6" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="16.3" cy="18" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="7.7" cy="18" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="5" cy="9.6" r="1.4" fill="currentColor" stroke="none" />
    </svg>
  ),
  layers: (
    <svg {...base}>
      <path d="M12 3l9 5-9 5-9-5 9-5z" />
      <path d="M3 13l9 5 9-5" />
      <path d="M3 17.5l9 5 9-5" />
    </svg>
  ),
  dimension: (
    <svg {...base} width={20} height={20}>
      <path d="M4 17L17 4" strokeWidth={1.8} />
      <path d="M4 12.5V17h4.5" />
      <path d="M12.5 4H17v4.5" />
      <path d="M7.5 13.5l1.5 1.5M10 11l1.5 1.5M12.5 8.5l1.5 1.5" strokeWidth={1.6} />
    </svg>
  ),
  areaBadge: (
    <svg {...base} width={20} height={20}>
      <rect x="4" y="4" width="16" height="16" rx="2.5" />
      <path d="M4 10l6-6M4 16L16 4M8.5 20L20 8.5M14.5 20l5.5-5.5" strokeWidth={1.5} />
      <circle cx="4" cy="4" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="20" cy="4" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="20" cy="20" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="4" cy="20" r="1.4" fill="currentColor" stroke="none" />
    </svg>
  ),
  hatch: (
    <svg {...base}>
      <rect x="4" y="4" width="16" height="16" rx="2" />
      <path d="M4 10l6-6M4 16L16 4M8 20L20 8M14 20l6-6" strokeWidth={1.6} />
    </svg>
  ),
  fit: (
    <svg {...base} width={21} height={21}>
      <path d="M4 9V5.5A1.5 1.5 0 0 1 5.5 4H9" />
      <path d="M15 4h3.5A1.5 1.5 0 0 1 20 5.5V9" />
      <path d="M20 15v3.5a1.5 1.5 0 0 1-1.5 1.5H15" />
      <path d="M9 20H5.5A1.5 1.5 0 0 1 4 18.5V15" />
    </svg>
  ),
  plus: (
    <svg {...base} width={17} height={17} strokeWidth={2.2}>
      <path d="M12 5v14M5 12h14" />
    </svg>
  ),
  eye: (
    <svg {...base}>
      <path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6z" />
      <circle cx="12" cy="12" r="2.7" />
    </svg>
  ),
  eyeOff: (
    <svg {...base}>
      <path d="M17.9 17.9A10.7 10.7 0 0 1 12 19.5c-6 0-9.5-7.5-9.5-7.5a18.2 18.2 0 0 1 4.2-5" />
      <path d="M9.9 5.3A9.5 9.5 0 0 1 12 5c6 0 9.5 7 9.5 7a17.7 17.7 0 0 1-2 2.8" />
      <path d="M14.1 14.1a3 3 0 0 1-4.2-4.2" />
      <path d="M3 3l18 18" />
    </svg>
  ),
  sliders: (
    <svg {...base}>
      <path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0" />
      <circle cx="16" cy="6" r="2" />
      <circle cx="10" cy="12" r="2" />
      <circle cx="18" cy="18" r="2" />
    </svg>
  ),
  undo: (
    <svg {...base}>
      <path d="M9 14L4 9l5-5" />
      <path d="M20 20v-7a4 4 0 0 0-4-4H4" />
    </svg>
  ),
  redo: (
    <svg {...base}>
      <path d="M15 14l5-5-5-5" />
      <path d="M4 20v-7a4 4 0 0 1 4-4h12" />
    </svg>
  ),
  trash: (
    <svg {...base}>
      <path d="M4 7h16" />
      <path d="M9 7V5a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 5v2" />
      <path d="M6.5 7l1 12.5A1.5 1.5 0 0 0 9 21h6a1.5 1.5 0 0 0 1.5-1.5L17.5 7" />
      <path d="M10 11v6M14 11v6" />
    </svg>
  ),
  along: (
    <svg {...base}>
      <circle cx="6" cy="18" r="2.2" />
      <circle cx="18" cy="6" r="2.2" />
      <path d="M8.2 18H13a3 3 0 0 0 0-6h-2a3 3 0 0 1 0-6h4.8" />
    </svg>
  ),
  split: (
    <svg {...base}>
      <path d="M5 17L8 7h5.5l-1 10H5z" />
      <path d="M14.5 7H20l-2.5 10h-3.5" />
      <path d="M14.2 3.5l-2.4 17" strokeDasharray="2.5 2.5" strokeWidth={2} />
    </svg>
  ),
  lock: (
    <svg {...base} width={16} height={16}>
      <rect x="5" y="11" width="14" height="9" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  ),
  move: (
    <svg {...base}>
      <path d="M12 2v20M2 12h20" />
      <path d="M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3M19 9l3 3-3 3" />
    </svg>
  ),
  globe: (
    <svg {...base}>
      <circle cx="12" cy="12" r="9.5" />
      <path d="M2.5 12h19" />
      <path d="M12 2.5a14.5 14.5 0 0 1 0 19M12 2.5a14.5 14.5 0 0 0 0 19" />
    </svg>
  ),
  satellite: (
    <svg {...base}>
      <path d="M13 7L9 3 5 7l4 4" />
      <path d="M17 11l4 4-4 4-4-4" />
      <path d="M8 12l4 4 4-4-4-4z" />
      <path d="M4 20a6 6 0 0 1 6-6" />
      <path d="M4 16a2 2 0 0 1 2-2" />
    </svg>
  ),
  edit: (
    <svg {...base} width={18} height={18}>
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
    </svg>
  ),
  share: (
    <svg {...base} width={18} height={18}>
      <circle cx="18" cy="5" r="2.6" />
      <circle cx="6" cy="12" r="2.6" />
      <circle cx="18" cy="19" r="2.6" />
      <path d="M8.4 13.4l7.2 4.2M15.6 6.4L8.4 10.6" />
    </svg>
  ),
  upload: (
    <svg {...base} width={18} height={18}>
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <path d="M17 8l-5-5-5 5M12 3v12" />
    </svg>
  ),
  download: (
    <svg {...base} width={18} height={18}>
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <path d="M7 10l5 5 5-5M12 15V3" />
    </svg>
  ),
  search: (
    <svg {...base} width={18} height={18}>
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-4.2-4.2" />
    </svg>
  ),
  magnifier: (
    <svg {...base} width={20} height={20}>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="M15.5 15.5L20 20" />
      <path d="M10.5 7.5v6M7.5 10.5h6" strokeWidth={1.6} />
    </svg>
  ),
  close: (
    <svg {...base} width={16} height={16} strokeWidth={2.2}>
      <path d="M18 6L6 18M6 6l12 12" />
    </svg>
  ),
  check: (
    <svg {...base} strokeWidth={2.3}>
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  ),
  layersnap: (
    <svg {...base}>
      <rect x="4" y="9" width="10" height="10" rx="2" />
      <path d="M10 9V6.5A1.5 1.5 0 0 1 11.5 5h6A1.5 1.5 0 0 1 19 6.5v6a1.5 1.5 0 0 1-1.5 1.5H14" />
      <circle cx="14" cy="9" r="1.4" fill="currentColor" stroke="none" />
    </svg>
  ),
};
