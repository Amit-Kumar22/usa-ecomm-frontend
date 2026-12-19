import { Mukta, Rozha_One } from 'next/font/google';

const display = Rozha_One({ weight: '400', subsets: ['latin', 'devanagari'], variable: '--brand-display' });
const text = Mukta({ weight: ['400', '500', '600', '700'], subsets: ['latin', 'devanagari'], variable: '--brand-text' });

/** Class names exposing --brand-display (serif headings) and --brand-text. */
export const brandFontVariables = `${display.variable} ${text.variable}`;
