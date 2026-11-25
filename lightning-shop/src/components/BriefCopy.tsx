import { briefPoints } from '@/lib/product-guide';

export default function BriefCopy({ text, className = '' }: { text: string; className?: string }) {
  const points = briefPoints(text);
  if (points.length === 0) return null;

  return (
    <ul className={`space-y-2 text-[14px] leading-relaxed text-[#5C4D42] ${className}`}>
      {points.map((point) => (
        <li key={point} className="flex gap-2">
          <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#B35B48]" aria-hidden />
          <span>{point}</span>
        </li>
      ))}
    </ul>
  );
}
