import { Search, Bell, MoreHorizontal } from "lucide-react";

const pageConfig: Record<string, { icon: any; title: string; description: string }> = {
  search: {
    icon: Search,
    title: "Search",
    description: "Search Dublin transport, places and events",
  },
  alerts: {
    icon: Bell,
    title: "Alerts",
    description: "Real-time transport and weather alerts",
  },
  more: {
    icon: MoreHorizontal,
    title: "More",
    description: "Settings, preferences and more",
  },
};

export default function PlaceholderPage({ page }: { page: string }) {
  const config = pageConfig[page] || pageConfig.search;
  const Icon = config.icon;

  return (
    <div className="flex flex-col items-center justify-center h-full px-8 text-center py-20">
      <div className="w-16 h-16 rounded-2xl bg-white/10 flex items-center justify-center mb-4">
        <Icon className="w-8 h-8 text-teal-400" />
      </div>
      <h2 className="font-display font-bold text-xl text-white mb-2">{config.title}</h2>
      <p className="text-white/50 text-sm">{config.description}</p>
      <p className="text-white/30 text-xs mt-4">Coming soon</p>
    </div>
  );
}
