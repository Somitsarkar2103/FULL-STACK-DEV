function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function wrapTitle(title: string, maxChars = 18): string[] {
  const words = title.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    if ((current + ' ' + word).trim().length <= maxChars) {
      current = (current + ' ' + word).trim();
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, 4);
}

export function createAcademicCoverSvg(options: {
  title: string;
  author: string;
  publisher: string;
  category: string;
  primaryColor: string;
  accentColor: string;
  edition?: string;
}): string {
  const {
    title,
    author,
    publisher,
    category,
    primaryColor,
    accentColor,
    edition = 'Academic Edition',
  } = options;

  const lines = wrapTitle(title, 17);
  const titleSvg = lines
    .map(
      (line, idx) =>
        `<text x="26" y="${96 + idx * 24}" fill="#FFFFFF" font-family="Plus Jakarta Sans, Inter, sans-serif" font-size="18" font-weight="700">${escapeXml(line)}</text>`
    )
    .join('');

  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="240" height="330" viewBox="0 0 240 330">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${primaryColor}" />
          <stop offset="100%" stop-color="#091124" />
        </linearGradient>
      </defs>
      <rect width="240" height="330" rx="10" fill="url(#bg)" />
      <rect x="0" y="0" width="14" height="330" fill="#000000" fill-opacity="0.22" />
      <circle cx="205" cy="65" r="56" fill="${accentColor}" fill-opacity="0.2" />
      <circle cx="215" cy="285" r="70" fill="${accentColor}" fill-opacity="0.14" />
      <rect x="26" y="26" width="188" height="22" rx="4" fill="${accentColor}" fill-opacity="0.22" />
      <text x="34" y="41" fill="#E0E7FF" font-family="Inter, sans-serif" font-size="10" font-weight="600" letter-spacing="0.8">${escapeXml(category.toUpperCase())}</text>
      <text x="26" y="68" fill="#94A3B8" font-family="Inter, sans-serif" font-size="10" font-weight="500">${escapeXml(edition)}</text>
      ${titleSvg}
      <line x1="26" y1="205" x2="110" y2="205" stroke="${accentColor}" stroke-width="3" stroke-linecap="round" />
      <text x="26" y="232" fill="#E2E8F0" font-family="Inter, sans-serif" font-size="12" font-weight="600">${escapeXml(author.length > 26 ? author.slice(0, 24) + '...' : author)}</text>
      <rect x="26" y="274" width="188" height="30" rx="5" fill="#FFFFFF" fill-opacity="0.09" />
      <text x="36" y="293" fill="#CBD5E1" font-family="Inter, sans-serif" font-size="10" font-weight="600">${escapeXml(publisher)}</text>
    </svg>
  `.trim();

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
