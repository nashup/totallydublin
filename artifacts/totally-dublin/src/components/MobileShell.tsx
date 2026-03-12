import { ReactNode } from "react";
import { BottomNav } from "./BottomNav";

interface MobileShellProps {
  children: ReactNode;
  hideNav?: boolean;
}

export function MobileShell({ children, hideNav }: MobileShellProps) {
  return (
    <div className="flex items-center justify-center min-h-screen w-full bg-[#0a1220]">
      <div className="relative w-full max-w-[430px] h-screen md:h-[calc(100vh-2rem)] md:my-4 flex flex-col bg-gradient-to-b from-[#0c1829] via-[#122238] to-[#153a3a] md:rounded-3xl md:shadow-2xl overflow-hidden">
        <div className="flex-1 overflow-y-auto overflow-x-hidden scrollbar-hide">
          {children}
        </div>
        {!hideNav && <BottomNav />}
      </div>
    </div>
  );
}
