'use client';

interface SidebarProps {
  activeTab?: string;
  onTabChange?: (tab: string) => void;
}

export default function Sidebar({ activeTab = 'upload', onTabChange }: SidebarProps) {
  const tabs = [
    { id: 'upload', label: 'Upload' },
    { id: 'recents', label: 'Recents' },
    { id: 'settings', label: 'Settings' },
  ];

  return (
    <div className="w-64 bg-gray-100 min-h-screen p-4">
      <div className="space-y-2">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => onTabChange?.(tab.id)}
            className={`w-full text-left px-4 py-2 rounded-md transition-colors ${
              activeTab === tab.id
                ? 'bg-blue-600 text-white'
                : 'text-gray-700 hover:bg-gray-200'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>
    </div>
  );
}

