/**
 * 孩子端首页、两种听写和书页舞台共用的纸色与纸边。舞台在单独的 iframe 里，不能从首页继承。
 * 只定义变量，不改原件、字格和笔迹。纸张厚度用阴影画，不占书写区域。
 */
export const PAPER_CSS = String.raw`
  :root {
    --ctl-paper:#fffefa; --ctl-mint:#e7f5ee; --ctl-ink:#173e4b; --ctl-pine:#126960;
    --ctl-cream:#fff4cf; --ctl-gold:#f2bd4e; --ctl-rule:#bad3c6;
    --ctl-edge:0 1px 0 #fffefa,0 3px 0 #decfae,0 5px 0 #fffefa,0 7px 0 #d9cba9,0 11px 21px #54442c22;
    --ctl-stack:0 0 0 1px #c9ded2,0 3px 0 #bad3c6,0 6px 12px #21463821;
    --ctl-key:inset 0 1px 0 #ffffff52,inset 0 -1px 0 #082c311f,0 3px 0 #153e46,0 6px 10px #18443b24;
    --ctl-desk:radial-gradient(#89795417 1px,transparent 1px) 0 0/16px 16px,linear-gradient(125deg,#f9f3e6,#f3eddf 65%,#ece1cd);
  }
`;
