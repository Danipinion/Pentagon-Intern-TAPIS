import { motion } from "framer-motion";

interface IconProps {
  size?: number;
  className?: string;
}

export function AnimatedShareIcon({ size = 20, className = "" }: IconProps) {
  return (
    <motion.svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      whileHover={{ scale: 1.08 }}
      transition={{ type: "spring", stiffness: 300, damping: 18 }}
    >
      <motion.circle
        cx="18"
        cy="5"
        r="3"
        initial={{ scale: 0.8 }}
        animate={{ scale: [0.9, 1.1, 0.9] }}
        transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
      />
      <circle cx="6" cy="12" r="3" />
      <motion.circle
        cx="18"
        cy="19"
        r="3"
        initial={{ scale: 0.8 }}
        animate={{ scale: [0.9, 1.1, 0.9] }}
        transition={{ duration: 2.4, delay: 0.4, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.line
        x1="8.59"
        y1="13.51"
        x2="15.42"
        y2="17.49"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.6 }}
      />
      <motion.line
        x1="15.41"
        y1="6.51"
        x2="8.59"
        y2="10.49"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.6, delay: 0.15 }}
      />
    </motion.svg>
  );
}

export function AnimatedSearchIcon({ size = 20, className = "" }: IconProps) {
  return (
    <motion.svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      whileHover={{ rotate: -12, scale: 1.08 }}
      transition={{ type: "spring", stiffness: 300, damping: 16 }}
    >
      <circle cx="11" cy="11" r="8" />
      <motion.path
        d="m21 21-4.3-4.3"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.5 }}
      />
    </motion.svg>
  );
}

export function AnimatedGitForkIcon({ size = 20, className = "" }: IconProps) {
  return (
    <motion.svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      whileHover={{ y: -2, scale: 1.08 }}
      transition={{ type: "spring", stiffness: 300, damping: 16 }}
    >
      <circle cx="12" cy="18" r="3" />
      <circle cx="6" cy="6" r="3" />
      <circle cx="18" cy="6" r="3" />
      <motion.path
        d="M18 9v2c0 .6-.4 1-1 1H7c-.6 0-1-.4-1-1V9"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.6 }}
      />
      <path d="M12 12v3" />
    </motion.svg>
  );
}

export function AnimatedCheckSquareIcon({ size = 20, className = "" }: IconProps) {
  return (
    <motion.svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      whileHover={{ scale: 1.08 }}
      transition={{ type: "spring", stiffness: 300, damping: 16 }}
    >
      <motion.path
        d="m9 11 3 3L22 4"
        initial={{ pathLength: 0 }}
        whileInView={{ pathLength: 1 }}
        viewport={{ once: true }}
        transition={{ duration: 0.55 }}
      />
      <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
    </motion.svg>
  );
}

export function AnimatedSparklesIcon({ size = 18, className = "" }: IconProps) {
  return (
    <motion.svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      animate={{ rotate: [0, 8, -8, 0] }}
      transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
    >
      <path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z" />
    </motion.svg>
  );
}

export function AnimatedShieldCheckIcon({ size = 22, className = "" }: IconProps) {
  return (
    <motion.svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      whileHover={{ scale: 1.08 }}
    >
      <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />
      <motion.path
        d="m9 12 2 2 4-4"
        initial={{ pathLength: 0 }}
        whileInView={{ pathLength: 1 }}
        viewport={{ once: true }}
        transition={{ duration: 0.5 }}
      />
    </motion.svg>
  );
}

export function AnimatedUsersIcon({ size = 26, className = "" }: IconProps) {
  return (
    <motion.svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      whileHover={{ y: -3 }}
      transition={{ type: "spring", stiffness: 320, damping: 16 }}
    >
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
    </motion.svg>
  );
}

export function AnimatedArrowUpRightIcon({ size = 18, className = "" }: IconProps) {
  return (
    <motion.svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      whileHover={{ x: 2, y: -2 }}
      transition={{ type: "spring", stiffness: 320, damping: 16 }}
    >
      <path d="M7 7h10v10" />
      <path d="M7 17 17 7" />
    </motion.svg>
  );
}
