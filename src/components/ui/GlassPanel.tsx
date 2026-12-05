import { useId, type ComponentType, type ReactNode, type SVGProps } from "react";

interface GlassPanelProps {
  title: string;
  icon?: ComponentType<SVGProps<SVGSVGElement>>;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
  id?: string;
}

export function GlassPanel({
  title,
  icon: Icon,
  action,
  children,
  className = "",
  bodyClassName = "",
  id,
}: GlassPanelProps) {
  const headingId = useId();
  return (
    <section
      id={id}
      aria-labelledby={headingId}
      className={`glass hud-corners flex min-h-0 flex-col ${className}`}
    >
      <header className="flex items-center justify-between gap-3 border-b border-cyan-300/10 px-4 py-3">
        <h2
          id={headingId}
          className="flex items-center gap-2 font-display text-[11px] font-semibold uppercase tracking-[0.22em] text-cyan-200/80"
        >
          {Icon && <Icon className="h-3.5 w-3.5 text-cyan-300" aria-hidden />}
          {title}
        </h2>
        {action}
      </header>
      <div className={`min-h-0 flex-1 p-4 ${bodyClassName}`}>{children}</div>
    </section>
  );
}
