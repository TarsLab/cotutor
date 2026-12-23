/**
 * 乘法表、从大表截取的两张小表和由乘法写除法共用一张答卷。
 * 原书已印的积始终留在图中，附卷只列乘数，孩子可以自行决定两道除法的先后。
 */
import type { ReactNode } from 'react';
import { productPairs, productRows } from '../../schema/book-connections.ts';
import './book-product-paper.css';

const axis = Array.from({ length: 9 }, (_, i) => i + 1);
const pairs = productPairs();

export function ProductPaper({ field }: { field(group: number, index: number): ReactNode }) {
  return <div className="bk-product-paper">
    <div className="bk-product-main">
      <div className="bk-product-table" data-paper-table>
        <div className="bk-product-line" data-paper-head><span className="bk-study-cell">×</span>
          {axis.map(c => <span key={c} className="bk-study-cell">{c}</span>)}
        </div>
        {axis.map(row => <div key={row} className="bk-product-line bk-paper-row" data-group={row - 1}>
          <span className="bk-study-cell">{row}</span>
          {axis.map(col => <div className="bk-study-cell" key={col}>
            {row === col ? row * col : field(row - 1, col < row ? col - 1 : col - 2)}
          </div>)}
        </div>)}
      </div>
      <div className="bk-product-notes">
        <div>（1）任意指一个积，说出所用的乘法口诀。</div>
        <div>（2）观察每行或每列数，你能发现什么？</div>
        <div>（3）这两张小表是大表的一部分，请把它们填完整。</div>
        <div className="bk-product-pieces">
          {[[field(9, 0), 24, field(9, 1), 30], [field(10, 0), field(10, 1), field(10, 2), 63]].map((block, i) =>
            <div key={i} className="bk-product-line bk-paper-row" data-group={9 + i}>
              {block.map((item, j) => <div key={j} className="bk-study-cell">{item}</div>)}
            </div>)}
        </div>
      </div>
    </div>
    <div className="bk-product-heading">（4）请写出每道乘法算式对应的除法算式。</div>
    <div className="bk-product-pairs">
      {pairs.map(([a, b], i) => <div key={i} className="bk-paper-row" data-group={productRows + i}>
        <span>{a} × {b}</span>
        {field(productRows + i, 0)}
        {a !== b && field(productRows + i, 1)}
      </div>)}
    </div>
  </div>;
}
