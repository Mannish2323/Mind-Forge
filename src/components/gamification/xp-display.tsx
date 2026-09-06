'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { useState, useEffect } from 'react';

interface XPDisplayProps {
  amount: number;
  show: boolean;
}

export function XPDisplay({ amount, show }: XPDisplayProps) {
  const [visible, setVisible] = useState(false);
  const [prevShow, setPrevShow] = useState(show);

  if (show !== prevShow) {
    setPrevShow(show);
    if (show) {
      setVisible(true);
    }
  }

  useEffect(() => {
    if (!visible) return;
    const timer = setTimeout(() => {
      setVisible(false);
    }, 2000);
    return () => clearTimeout(timer);
  }, [visible]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0, y: 20, scale: 0.5 }}
          animate={{ opacity: 1, y: -20, scale: 1 }}
          exit={{ opacity: 0, y: -50 }}
          className="fixed top-20 right-10 text-2xl font-bold text-[var(--color-xp)] z-50"
        >
          +{amount} XP 🎉
        </motion.div>
      )}
    </AnimatePresence>
  );
}
