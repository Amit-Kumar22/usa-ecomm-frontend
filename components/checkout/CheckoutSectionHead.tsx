import type { ReactNode } from 'react';

/** Numbered heading shared by every checkout section; `children` sit on the right. */
export default function CheckoutSectionHead({ step, title, hint, children }: {
  step: number;
  title: string;
  hint?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="ck-head">
      <span className="ck-num" aria-hidden="true">{step}</span>
      <div className="ck-head-text">
        <h2>{title}</h2>
        {hint && <p>{hint}</p>}
      </div>
      {children}
    </div>
  );
}
