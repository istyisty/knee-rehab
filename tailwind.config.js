const v = name => `rgb(var(--${name}) / <alpha-value>)`

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      // Every colour is a token defined in index.css, so light and dark are one
      // set of classes. `plate*` resolves to whichever workout is in scope.
      colors: {
        ground: v('ground'), surface: v('surface'), raised: v('raised'), lift: v('lift'), line: v('line'),
        ink: v('ink'), muted: v('muted'), faint: v('faint'),
        good: v('good'), warn: v('warn'), bad: v('bad'),
        'good-tint': v('good-tint'), 'warn-tint': v('warn-tint'), 'bad-tint': v('bad-tint'),
        plate: v('plate'), 'on-plate': v('on-plate'), 'plate-ink': v('plate-ink'), 'plate-tint': v('plate-tint'),
      },
      fontFamily: {
        sans: ['Archivo Variable', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      borderRadius: { card: '20px' },
      boxShadow: { sheet: '0 -12px 40px -12px rgb(0 0 0 / .35)', dock: '0 -1px 0 rgb(var(--line))' },
    },
  },
  plugins: [],
}
