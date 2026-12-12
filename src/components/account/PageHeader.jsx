export default function PageHeader({ title, subtitle }) {
  return (
    <header className="mb-8 text-center">
      <p className="font-display text-[0.7rem] uppercase tracking-[0.35em] text-gold-dim">
        Dungeons &amp; Dragons · Reglas 2024
      </p>
      <h1 className="mt-2 bg-gradient-to-b from-gold-soft to-gold-dim bg-clip-text font-display text-4xl font-bold tracking-wide text-transparent sm:text-5xl">
        {title}
      </h1>
      {subtitle ? <p className="mx-auto mt-2 max-w-xl text-sm text-parch-dim">{subtitle}</p> : null}
    </header>
  );
}
