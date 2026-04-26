/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Inter"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        display: ['"Poppins"', 'ui-sans-serif', 'system-ui', 'sans-serif']
      },
      colors: {
        canvas: {
          DEFAULT: '#f5f3ef',
          subtle: '#faf8f5',
          elevated: '#ffffff'
        },
        brand: {
          pink: '#ec4899',
          purple: '#8b5cf6',
          violet: '#7c3aed'
        },
        emphasis: {
          orange: '#f97316',
          red: '#ef4444',
          yellow: '#eab308',
          green: '#22c55e'
        }
      },
      backgroundImage: {
        'mesh':
          'radial-gradient(ellipse 90% 70% at 0% 0%, rgba(236, 72, 153, 0.12), transparent 50%),' +
            'radial-gradient(ellipse 80% 60% at 100% 0%, rgba(139, 92, 246, 0.1), transparent 45%),' +
            'radial-gradient(ellipse 60% 50% at 50% 100%, rgba(124, 58, 237, 0.06), transparent 50%)',
        'mesh-soft': 'linear-gradient(180deg, #faf8f5 0%, #f5f3ef 40%, #f0ede8 100%)',
        'grad-cta': 'linear-gradient(135deg, #ec4899 0%, #8b5cf6 50%, #7c3aed 100%)',
        'grad-text': 'linear-gradient(135deg, #db2777 0%, #8b5cf6 50%, #7c3aed 100%)',
        'grad-line': 'linear-gradient(90deg, #ec4899, #8b5cf6, #7c3aed)'
      },
      boxShadow: {
        soft: '0 1px 2px rgba(15, 23, 42, 0.04), 0 4px 16px rgba(15, 23, 42, 0.06)',
        'soft-md': '0 2px 4px rgba(15, 23, 42, 0.04), 0 8px 24px rgba(15, 23, 42, 0.08)',
        'glow-pink': '0 0 0 1px rgba(236, 72, 153, 0.12), 0 8px 32px -4px rgba(236, 72, 153, 0.25)',
        'glow-purple': '0 0 0 1px rgba(139, 92, 246, 0.12), 0 8px 32px -4px rgba(139, 92, 246, 0.2)',
        'card-hover': '0 4px 12px rgba(15, 23, 42, 0.08), 0 0 0 1px rgba(139, 92, 246, 0.08), 0 20px 40px -12px rgba(139, 92, 246, 0.12)'
      }
    }
  },
  plugins: []
};
