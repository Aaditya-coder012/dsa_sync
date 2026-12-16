/** Design tokens live here: one place to change the look. */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        paper: '#F2F4EF',
        surface: '#FFFFFF',
        ink: '#18212B',
        muted: '#56616B',
        line: '#D8DDD3',
        pine: { DEFAULT: '#17695B', dark: '#0F4E43', soft: '#E1EFEA' },
        live: '#C8362B',
        amber: { DEFAULT: '#9A5B00', soft: '#FBF0DC' },
        cf: '#2F6FDB',
        lc: '#D98E04',
        cc: '#7A4E2D',
      },
      fontFamily: { sans: ['"Schibsted Grotesk"', 'ui-sans-serif', 'system-ui', 'sans-serif'] },
      boxShadow: { card: '0 1px 0 rgba(24,33,43,.04), 0 6px 18px -10px rgba(24,33,43,.25)' },
    },
  },
  plugins: [],
};
