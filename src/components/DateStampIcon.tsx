import React from 'react';

interface DateStampIconProps {
  src: string;
  alt: string;
  title?: string;
  color?: string;
  className?: string;
}

/**
 * Renders a monochrome hand-drawn line-contour PNG using CSS alpha masking
 * so the ink color seamlessly adapts to light/dark themes and custom calendar paper colors.
 */
export const DateStampIcon: React.FC<DateStampIconProps> = ({
  src,
  alt,
  title,
  color,
  className = '',
}) => {
  return (
    <span
      role="img"
      aria-label={alt}
      title={title ?? alt}
      className={`date-stamp-mask ${className}`.trim()}
      style={{
        backgroundColor: color ?? 'currentColor',
        WebkitMaskImage: `url("${src}")`,
        maskImage: `url("${src}")`,
      }}
    />
  );
};
