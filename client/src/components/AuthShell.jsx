/** Two-column auth layout: form on the left, dark slate panel on the right. */
export default function AuthShell({ title, subtitle, children, panelTitle, panelText }) {
  return (
    <div className="grid min-h-[calc(100vh-56px)] md:grid-cols-2">
      <div className="flex items-center justify-center px-5 py-12">
        <div className="w-full max-w-sm">
          <h1 className="display text-4xl">{title}</h1>
          <p className="mt-2 text-sm text-muted">{subtitle}</p>
          <div className="mt-8">{children}</div>
        </div>
      </div>
      <div className="hidden flex-col justify-end bg-gradient-to-br from-[#1e2a2e] to-[#4a5558] p-12 text-white md:flex">
        <p className="eyebrow mb-3 text-white/60">Sahulat</p>
        <h2 className="display max-w-md text-4xl">{panelTitle}</h2>
        <p className="mt-4 max-w-sm text-sm text-white/70">{panelText}</p>
      </div>
    </div>
  );
}
