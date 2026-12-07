import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';

type Tip = { x: number; y: number; content: ReactNode } | null;
const Ctx = createContext<{ show: (x: number, y: number, content: ReactNode) => void; hide: () => void }>({ show: () => {}, hide: () => {} });

export function TooltipProvider({ children }: { children: ReactNode }) {
  const [tip, setTip] = useState<Tip>(null);
  const show = useCallback((x: number, y: number, content: ReactNode) => setTip({ x, y, content }), []);
  const hide = useCallback(() => setTip(null), []);
  return (
    <Ctx.Provider value={{ show, hide }}>
      {children}
      {tip && (
        <div className="tooltip" role="status" style={{ left: tip.x, top: tip.y }}>
          {tip.content}
        </div>
      )}
    </Ctx.Provider>
  );
}

/** Props to spread on any element (SVG or HTML) for hover + keyboard-focus tooltips. */
export function useTip() {
  const { show, hide } = useContext(Ctx);
  return (content: ReactNode) => ({
    onPointerEnter: (e: React.PointerEvent) => show(e.clientX, e.clientY, content),
    onPointerMove: (e: React.PointerEvent) => show(e.clientX, e.clientY, content),
    onPointerLeave: hide,
    onFocus: (e: React.FocusEvent) => {
      const r = (e.target as Element).getBoundingClientRect();
      show(r.left + r.width / 2, r.top, content);
    },
    onBlur: hide,
  });
}
