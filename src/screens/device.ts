/** Gli occhiali sono 600 × 600: ogni altro schermo è un telefono o un computer, si usa con le dita e ha più spazio. */
export const isPhone = () => window.innerWidth !== 600 || window.innerHeight !== 600;
