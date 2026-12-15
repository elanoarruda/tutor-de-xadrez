import { CLASS_INFO, type MoveClass } from '../coach/classify';

/** Ícone colorido da categoria do lance (cor sempre acompanhada de símbolo + rótulo acessível). */
export default function ClassBadge({ cls, size = 'sm' }: { cls: MoveClass; size?: 'sm' | 'md' }) {
  const info = CLASS_INFO[cls];
  const dim = size === 'sm' ? 'h-4 min-w-4 text-[10px]' : 'h-6 min-w-6 text-xs';
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full px-1 font-bold leading-none ${dim} ${info.badge}`}
      title={info.label}
      aria-label={info.label}
      role="img"
    >
      {info.icon}
    </span>
  );
}
