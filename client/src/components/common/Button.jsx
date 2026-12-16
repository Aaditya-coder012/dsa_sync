const VARIANTS = {
  primary: 'bg-pine text-white hover:bg-pine-dark disabled:bg-pine/50',
  secondary: 'bg-surface text-ink border border-line hover:border-ink/40 disabled:text-muted',
  ghost: 'text-ink hover:bg-ink/5 disabled:text-muted',
  danger: 'bg-surface text-live border border-live/40 hover:bg-live/5',
};
export default function Button({ variant = 'primary', size = 'md', className = '', as: Tag = 'button', ...props }) {
  const sizes = size === 'sm' ? 'px-3 py-1.5 text-sm' : 'px-4 py-2.5 text-sm';
  return (
    <Tag
      className={`inline-flex items-center justify-center gap-2 rounded-md font-semibold transition-colors disabled:cursor-not-allowed ${sizes} ${VARIANTS[variant]} ${className}`}
      {...(Tag === 'button' ? { type: props.type || 'button' } : {})}
      {...props}
    />
  );
}
