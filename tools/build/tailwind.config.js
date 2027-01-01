// Tailwind settings for node tools/build/build_css.js (tailwindcss 3.4.17). The theme is the one that used to sit inline in
// the page (Obsidian Black + Champagne Gold Luxury Theme), moved here unchanged.
// Classes are found by scanning frontend\ (app.html, html\, js\; not vendor\) for class names. The app writes every class as a whole word (no 'bg-' + colour
// pieces; checked in 1.59), so no safelist is needed. If a class is ever built from pieces, add it to `safelist`.
const path = require('path');
module.exports = {
  content: [
    path.join(__dirname, '..', '..', 'frontend', 'app.html'),
    path.join(__dirname, '..', '..', 'frontend', 'html', '**', '*.html'),
    path.join(__dirname, '..', '..', 'frontend', 'js', '**', '*.js')
  ].map(p => p.replace(/\\/g, '/')),
  safelist: [],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', '"IBM Plex Sans Thai"', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
      },
      colors: {
        canvas: '#FAFAFA',
        obsidian: {
          DEFAULT: '#121212',
          soft: '#1A1A1A',
          muted: '#262626',
        },
        gold: {
          DEFAULT: '#C59B47',
          satin: '#D4AF37',
          deep: '#85651F',
          tint: '#FBF7EE',
          border: '#EADBC0',
        },
        bronze: '#8C5A2B',
      },
      boxShadow: {
        // 1.62: shadow-xs is used in frontend (Tailwind 4 name) but Tailwind 3 has no such class, so it never drew anything
        xs: '0 1px 2px 0 rgba(18, 18, 18, 0.05)',
        soft: '0 10px 30px -6px rgba(18, 18, 18, 0.08)',
        card: '0 2px 12px -2px rgba(18, 18, 18, 0.04)',
        float: '0 12px 28px -4px rgba(18, 18, 18, 0.38)',
        goldGlow: '0 8px 24px -4px rgba(197, 155, 71, 0.22)',
      },
    },
  },
};
