/* The NSBudget logo: the emblem, NS, and a gold tag with a wallet. Each has a light and a dark version. */
export function Logo({ height }: { height: number }) {
  const mark = Math.round(height * 1.41);
  const words = Math.round(height * 2.16);
  return (
    <span className="nslogo" role="img" aria-label="NSBudget">
      {(['light', 'dark'] as const).map((mode) => (
        <span key={mode} className={'on-' + mode} aria-hidden="true">
          <img src={`./brand/mark-${mode}.webp`} alt="" width={mark} height={height} />
          <img src={`./brand/words-${mode}.svg`} alt="" width={words} height={height} />
        </span>
      ))}
    </span>
  );
}
