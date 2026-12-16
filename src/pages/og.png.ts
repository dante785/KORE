import type { APIRoute } from 'astro';
import sharp from 'sharp';

export const prerender = true;

export const GET: APIRoute = async () => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
    <rect width="1200" height="630" fill="#112c2a"/>
    <path d="M0 530H1200M1000 0V630" stroke="#2b4e49" stroke-width="2"/>
    <circle cx="1030" cy="118" r="44" fill="#5eead4"/>
    <g fill="none" stroke="#fff" stroke-width="22" stroke-linecap="square" stroke-linejoin="miter">
      <path d="M120 220V380M220 220L120 308L230 380"/>
      <rect x="284" y="220" width="132" height="160" rx="28"/>
      <path d="M480 380V220H563Q610 220 610 265Q610 310 563 310H480M550 310L620 380"/>
      <path d="M800 220H680V380H800M680 300H780"/>
    </g>
    <circle cx="853" cy="369" r="13" fill="#5eead4"/>
    <path d="M120 455H475" stroke="#5eead4" stroke-width="5"/>
    <text x="120" y="500" font-family="sans-serif" font-size="24" letter-spacing="4" fill="#d5e5e1">SEARCH, WORK AND LIFE.</text>
  </svg>`;
  const png = await sharp(Buffer.from(svg)).png().toBuffer();
  return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png' } });
};
