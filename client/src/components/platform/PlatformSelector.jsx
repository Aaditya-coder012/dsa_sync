export default function PlatformSelector({ platforms, selected, onChange, disabled }) {
  const toggle = (id) => onChange(selected.includes(id) ? selected.filter((p) => p !== id) : [...selected, id]);
  return (
    <fieldset disabled={disabled} className="space-y-2">
      <legend className="sr-only">Platforms you follow</legend>
      {platforms.map((p) => (
        <label key={p.id} className="flex cursor-pointer items-center gap-3 rounded-md border border-line bg-surface px-3 py-2.5 has-[:checked]:border-pine">
          <input type="checkbox" className="h-4 w-4 accent-pine" checked={selected.includes(p.id)} onChange={() => toggle(p.id)} />
          <span className={`h-4 w-1 rounded-full ${p.stripe}`} aria-hidden="true" />
          <span className="font-semibold">{p.name}</span>
        </label>
      ))}
    </fieldset>
  );
}
