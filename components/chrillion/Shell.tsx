import { Backdrop } from "./Backdrop";

/** Night sky and the content column. `wide` is for the TV page. */
export function Shell({ children, wide = false }: { children: React.ReactNode; wide?: boolean }) {
  return (
    <div className={`chr${wide ? " wide" : ""}`}>
      <Backdrop />
      <div className="chr-col">{children}</div>
    </div>
  );
}
