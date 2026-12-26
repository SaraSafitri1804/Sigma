import Icon from './Icon';

const TONES = {
  blue: {
    wrap: 'bg-brand-blue text-light-on-primary border border-brand-blue',
    iconWrap: 'bg-light-on-primary/15 text-light-on-primary',
    text: 'text-light-on-primary',
    sub: 'text-light-on-primary/80',
  },
  red: {
    wrap: 'bg-action-red text-on-action-red border border-action-red',
    iconWrap: 'bg-on-action-red/15 text-on-action-red',
    text: 'text-on-action-red',
    sub: 'text-on-action-red/80',
  },
  secondary: {
    wrap: 'bg-light-secondary text-light-on-secondary border border-light-secondary',
    iconWrap: 'bg-light-on-secondary/15 text-light-on-secondary',
    text: 'text-light-on-secondary',
    sub: 'text-light-on-secondary/80',
  },
  neutral: {
    wrap: 'bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant',
    iconWrap: 'bg-light-primary-container text-brand-blue',
    text: 'text-light-on-surface',
    sub: 'text-light-on-surface-variant',
  },
};

export default function StatCard({ label, value, icon, hint, tone = 'neutral', loading = false }) {
  const t = TONES[tone] || TONES.neutral;
  return (
    <article className={`${t.wrap} rounded-md p-5 flex items-center justify-between gap-4 h-full`}>
      <div className="flex flex-col min-w-0">
        <span className={`font-body text-label-sm ${t.sub}`}>{label}</span>
        <div className="flex items-baseline gap-2 mt-1">
          <span className={`font-headline text-headline-lg tabular-nums ${t.text}`}>
            {loading ? '–' : value}
          </span>
          {hint && <span className={`font-body text-body-sm ${t.sub} truncate`}>{hint}</span>}
        </div>
      </div>
      <div className={`w-12 h-12 rounded-full flex items-center justify-center shrink-0 ${t.iconWrap}`}>
        <Icon name={icon} className="text-headline-md" />
      </div>
    </article>
  );
}
