import React from 'react';
import { Home, Search, PlusSquare, Timer } from 'lucide-react';
import { useUIStore } from '../../stores/useUIStore';
import { useAuthStore } from '../../stores/useAuthStore';
import { TabType } from '../../types';

export const NavigationTabBar: React.FC = () => {
  const { activeTab, setActiveTab, setComposerOpen, isDarkMode } = useUIStore();
  const { user } = useAuthStore();

  const handleTabClick = (tab: TabType) => {
    if (tab === 'create') {
      setComposerOpen(true);
    } else {
      setActiveTab(tab);
    }
  };

  return (
    <nav className={`fixed bottom-0 left-0 right-0 z-40 px-4 py-3 ${isDarkMode ? 'bg-[#0D0D0D] border-t border-white/10' : 'bg-white border-t border-gray-200'}`}>
      <div className="max-w-md mx-auto flex items-center justify-between">
        {/* Tab 1: Home/Feed */}
        <button
          onClick={() => handleTabClick('feed')}
          className={`flex flex-col items-center justify-center p-2 transition-all duration-200 ${
            activeTab === 'feed' ? (isDarkMode ? 'text-[#F5B700]' : 'text-black') : (isDarkMode ? 'text-[#9A9A9A] hover:text-[#F5F5F5]' : 'text-gray-500 hover:text-black')
          }`}
          aria-label="Feed"
        >
          <Home className={`w-[26px] h-[26px] ${activeTab === 'feed' ? 'stroke-[2.5px]' : 'stroke-[1.5px]'}`} />
        </button>

        {/* Tab 2: Discover/Explore */}
        <button
          onClick={() => handleTabClick('discover')}
          className={`flex flex-col items-center justify-center p-2 transition-all duration-200 ${
            activeTab === 'discover' ? (isDarkMode ? 'text-[#F5B700]' : 'text-black') : (isDarkMode ? 'text-[#9A9A9A] hover:text-[#F5F5F5]' : 'text-gray-500 hover:text-black')
          }`}
          aria-label="Explore"
        >
          <Search className={`w-[26px] h-[26px] ${activeTab === 'discover' ? 'stroke-[2.5px]' : 'stroke-[1.5px]'}`} />
        </button>

        {/* Tab 3: Create Button */}
        <button
          onClick={() => handleTabClick('create')}
          className={`flex flex-col items-center justify-center p-2 transition-all duration-200 ${isDarkMode ? 'text-[#9A9A9A] hover:text-[#F5F5F5]' : 'text-gray-500 hover:text-black'}`}
          aria-label="Create Post"
        >
          <PlusSquare className="w-[26px] h-[26px] stroke-[1.5px]" />
        </button>

        {/* Tab 4: Focus / Timer */}
        <button
          onClick={() => handleTabClick('focus')}
          className={`flex flex-col items-center justify-center p-2 transition-all duration-200 ${
            activeTab === 'focus' ? (isDarkMode ? 'text-[#F5B700]' : 'text-black') : (isDarkMode ? 'text-[#9A9A9A] hover:text-[#F5F5F5]' : 'text-gray-500 hover:text-black')
          }`}
          aria-label="Focus"
        >
          <Timer className={`w-[26px] h-[26px] ${activeTab === 'focus' ? 'stroke-[2.5px]' : 'stroke-[1.5px]'}`} />
        </button>

        {/* Tab 5: Profile */}
        <button
          onClick={() => handleTabClick('profile')}
          className="flex flex-col items-center justify-center p-2 transition-all duration-200"
          aria-label="Profile"
        >
          <div className={`w-[28px] h-[28px] rounded-full overflow-hidden border-2 ${activeTab === 'profile' ? (isDarkMode ? 'border-[#F5B700]' : 'border-black') : 'border-transparent'}`}>
            <img 
              src={user?.avatar_url || 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=150&q=80'} 
              alt="Profile" 
              className="w-full h-full object-cover"
            />
          </div>
        </button>
      </div>
    </nav>
  );
};
