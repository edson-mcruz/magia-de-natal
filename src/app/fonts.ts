import { Cormorant_Garamond, Manrope, Pinyon_Script } from "next/font/google";

const serif = Cormorant_Garamond({
  subsets: ["latin", "latin-ext"],
  weight: ["500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-serif",
});

const sans = Manrope({ subsets: ["latin", "latin-ext"], variable: "--font-sans" });

const script = Pinyon_Script({ subsets: ["latin", "latin-ext"], weight: "400", variable: "--font-script" });

export const fontVariables = `${serif.variable} ${sans.variable} ${script.variable}`;
