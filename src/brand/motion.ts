import type { Variants, Transition } from 'motion/react';

export const MOTION_DURATIONS = {
  instant: 0.12,
  fast: 0.18,
  base: 0.26,
  slow: 0.4,
  reveal: 0.55,
} as const;

export const MOTION_EASINGS = {
  standard: [0.22, 1, 0.36, 1] as const,
  snappy: [0.16, 1, 0.3, 1] as const,
  exit: [0.4, 0, 1, 1] as const,
};

export const TKM_TRANSITION: Transition = {
  duration: MOTION_DURATIONS.base,
  ease: MOTION_EASINGS.standard,
};

export const TKM_SNAPPY_TRANSITION: Transition = {
  duration: MOTION_DURATIONS.fast,
  ease: MOTION_EASINGS.snappy,
};

export const staggerContainer: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.055,
      delayChildren: 0.04,
    },
  },
};

export const fadeUpItem: Variants = {
  hidden: { opacity: 0, y: 12 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: MOTION_DURATIONS.base,
      ease: MOTION_EASINGS.standard,
    },
  },
};

export const cardReveal: Variants = {
  hidden: { opacity: 0, scale: 0.96, y: 14 },
  visible: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: {
      duration: MOTION_DURATIONS.slow,
      ease: MOTION_EASINGS.snappy,
    },
  },
};

export const modalSurface: Variants = {
  hidden: { opacity: 0, scale: 0.97, y: 8 },
  visible: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: TKM_SNAPPY_TRANSITION,
  },
  exit: {
    opacity: 0,
    scale: 0.98,
    y: 4,
    transition: { duration: MOTION_DURATIONS.instant, ease: MOTION_EASINGS.exit },
  },
};

export const auctionOutcomeBanner: Variants = {
  hidden: { opacity: 0, scale: 0.9 },
  visible: {
    opacity: 1,
    scale: 1,
    transition: {
      duration: MOTION_DURATIONS.base,
      ease: MOTION_EASINGS.snappy,
    },
  },
  exit: {
    opacity: 0,
    scale: 0.96,
    transition: { duration: MOTION_DURATIONS.fast },
  },
};
