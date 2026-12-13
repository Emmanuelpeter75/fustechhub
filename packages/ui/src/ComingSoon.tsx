type ComingSoonProps = {
  title: string;
  description?: string;
};

export function ComingSoon({ title, description }: ComingSoonProps) {
  return (
    <section className="flex min-h-screen flex-col items-center justify-center gap-3 p-6 text-center">
      <p className="text-sm font-medium uppercase tracking-wide text-gray-500">Coming soon</p>
      <h1 className="text-3xl font-semibold text-gray-900">{title}</h1>
      {description ? <p className="max-w-md text-gray-600">{description}</p> : null}
    </section>
  );
}
