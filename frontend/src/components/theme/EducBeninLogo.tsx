// Wordmark: the brand mark plus the name as real text. The name used to be
// inside an <img> SVG, where the site's fonts are unavailable, so it fell back
// to a system serif. As text it uses the heading font and follows the theme.
export function EducBeninLogo({ height = 32 }: { height?: number }) {
  return (
    <span className="eb-logo" style={{ fontSize: Math.round(height * 0.62) }}>
      <img src="/logo/mark.svg" alt="" width={height} height={height} />
      Educ Bénin
    </span>
  );
}
