import { useEffect, useState } from 'react';
import { cn } from '../../lib/cn.js';

const DEFAULT_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_:./';

/**
 * Lightweight character-scramble reveal effect for headings and session IDs on mount.
 */
export function DecryptText({
  text = '',
  speed = 32,
  characters = DEFAULT_CHARS,
  className,
  as: Component = 'span',
}) {
  const target = String(text ?? '');
  const [displayText, setDisplayText] = useState(target);

  useEffect(() => {
    if (!target) {
      setDisplayText('');
      return undefined;
    }

    let iteration = 0;
    const stepIncrement = Math.max(0.35, target.length / 18);

    const intervalId = window.setInterval(() => {
      setDisplayText(
        target
          .split('')
          .map((char, index) => {
            if (char === ' ') return ' ';
            if (index < iteration) return target[index];
            return characters[Math.floor(Math.random() * characters.length)];
          })
          .join('')
      );

      iteration += stepIncrement;
      if (iteration >= target.length) {
        window.clearInterval(intervalId);
        setDisplayText(target);
      }
    }, speed);

    return () => window.clearInterval(intervalId);
  }, [target, speed, characters]);

  return <Component className={cn(className)}>{displayText}</Component>;
}

export default DecryptText;
