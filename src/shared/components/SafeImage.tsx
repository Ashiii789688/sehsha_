import { useState, type ImgHTMLAttributes } from "react";

export function SafeImage({
  label,
  className = "",
  ...props
}: ImgHTMLAttributes<HTMLImageElement> & { label: string }) {
  const [err, setErr] = useState(false);
  if (err)
    return (
      <div
        className={`flex items-center justify-center bg-sand p-4 text-center font-display text-lg text-espresso ${className}`}
      >
        {label}
      </div>
    );
  return <img {...props} className={`object-cover ${className}`} onError={() => setErr(true)} />;
}
