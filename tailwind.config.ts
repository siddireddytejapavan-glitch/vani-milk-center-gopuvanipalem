import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        milk: {
          blue: '#1E5FA8',
          'blue-dark': '#164A85',
          'blue-light': '#EAF2FB',
          green: '#2E9E5B',
          'green-dark': '#237D47',
          'green-light': '#E9F7EF',
          cream: '#FFF8E7',
          ink: '#1F2933',
        },
      },
      fontFamily: {
        sans: ['var(--font-noto-telugu)', 'var(--font-poppins)', 'sans-serif'],
        poppins: ['var(--font-poppins)', 'sans-serif'],
        telugu: ['var(--font-noto-telugu)', 'sans-serif'],
      },
    },
  },
  plugins: [],
};

export default config;
