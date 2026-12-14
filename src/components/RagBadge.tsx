import type { Rag } from '@/utils/report';

export const RAG_STYLES: Record<Rag, { pill: string; dot: string; bar: string; border: string; tint: string; text: string }> = {
  green: {
    pill: 'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300',
    dot: 'bg-green-500', bar: 'bg-green-500', border: 'border-l-green-500',
    tint: 'border-green-300 bg-green-50 dark:border-green-800 dark:bg-green-950/30',
    text: 'text-green-700 dark:text-green-300',
  },
  amber: {
    pill: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
    dot: 'bg-amber-500', bar: 'bg-amber-400', border: 'border-l-amber-400',
    tint: 'border-amber-300 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/30',
    text: 'text-amber-700 dark:text-amber-300',
  },
  red: {
    pill: 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300',
    dot: 'bg-red-500', bar: 'bg-red-500', border: 'border-l-red-500',
    tint: 'border-red-300 bg-red-50 dark:border-red-800 dark:bg-red-950/30',
    text: 'text-red-700 dark:text-red-300',
  },
  none: {
    pill: 'bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400',
    dot: 'bg-gray-300', bar: 'bg-gray-300', border: 'border-l-transparent',
    tint: 'border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900',
    text: 'text-gray-500 dark:text-gray-400',
  },
};

const DEFAULT_LABEL: Record<Rag, string> = { green: 'Green', amber: 'Amber', red: 'Red', none: 'No data' };

/** Colour-coded pill. The text always says what the colour means, so it never relies on colour alone. */
export function RagBadge({ rag, label }: { rag: Rag; label?: string }) {
  return (
    <span className={`badge ${RAG_STYLES[rag].pill}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${RAG_STYLES[rag].dot}`} />
      {label ?? DEFAULT_LABEL[rag]}
    </span>
  );
}
