import type { APIRoute } from 'astro';
import sharp from 'sharp';

export const prerender = true;

// The header uses a typographic wordmark rather than a separate bitmap.
// Preserve its lettering, proportions, white background and teal period.
// Outlined glyphs avoid dependence on fonts installed on the build machine.
const wordmark = `<g transform="translate(0 0)">
  <g fill="#101010" transform="scale(.1 -.1)">
    <path d="M91 0H239V208L336 333L528 0H690L424 449L650 741H487L242 419H239V741H91Z"/>
    <path transform="translate(616 0)" d="M385 -14C581 -14 716 133 716 374C716 614 581 754 385 754C189 754 54 614 54 374C54 133 189 -14 385 -14ZM385 114C275 114 206 216 206 374C206 532 275 627 385 627C495 627 565 532 565 374C565 216 495 114 385 114Z"/>
    <path transform="translate(1316 0)" d="M239 397V623H335C430 623 482 596 482 516C482 437 430 397 335 397ZM494 0H659L486 303C571 336 627 405 627 516C627 686 504 741 348 741H91V0H239V280H342Z"/>
    <path transform="translate(1928 0)" d="M91 0H556V124H239V322H498V446H239V617H545V741H91Z"/>
    <path fill="#0d9488" transform="translate(2473 0)" d="M163 -14C215 -14 254 28 254 82C254 137 215 178 163 178C110 178 71 137 71 82C71 28 110 -14 163 -14Z"/>
  </g>
  <g fill="#606060" transform="translate(292 0) scale(.047 -.047)">
    <path d="M239 -196 295 -171C209 -29 168 141 168 311C168 480 209 649 295 792L239 818C147 668 92 507 92 311C92 114 147 -47 239 -196Z"/>
    <path transform="translate(313 0)" d="M148 739V671H687V653C687 612 687 569 685 521L122 498L135 426L681 458C676 395 666 324 649 243L731 234C769 419 768 543 768 653V739ZM368 348V114H50V45H867V114H450V348Z"/>
    <path transform="translate(1208 0)" d="M291 683C378 683 438 588 438 442C438 295 378 200 291 200C205 200 145 295 145 442C145 588 205 683 291 683ZM712 827V482H515C503 651 414 757 291 757C159 757 66 634 66 442C66 249 159 126 291 126C417 126 507 238 515 415H712V-79H794V827Z"/>
    <path transform="translate(2103 0)" d="M99 -196C191 -47 246 114 246 311C246 507 191 668 99 818L42 792C128 649 171 480 171 311C171 141 128 -29 42 -171Z"/>
  </g>
</g>`;

export const GET: APIRoute = async () => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
    <rect width="1200" height="630" fill="#ffffff"/>
    <g transform="translate(150 387) scale(2.2)">${wordmark}</g>
  </svg>`;
  const png = await sharp(Buffer.from(svg)).png().toBuffer();
  return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png' } });
};
