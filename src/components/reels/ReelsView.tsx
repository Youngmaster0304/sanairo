import React from 'react';
import { Heart, MessageCircle, Send, MoreVertical, Camera } from 'lucide-react';

export const ReelsView: React.FC = () => {
  return (
    <div className="fixed inset-0 z-50 bg-black flex flex-col font-sans">
      {/* Background Video */}
      <div className="absolute inset-0">
        <img 
          src="https://images.unsplash.com/photo-1542224566-6e85f2e6772f?auto=format&fit=crop&w=800&q=80" 
          alt="Reel background" 
          className="w-full h-full object-cover opacity-90"
        />
        {/* Dark gradient overlay for text readability */}
        <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-transparent to-black/60"></div>
      </div>

      {/* Top Header */}
      <div className="relative z-10 flex items-center justify-between px-4 pt-12 pb-4">
        <h1 className="text-2xl font-bold text-white tracking-wide shadow-black drop-shadow-md">Reels</h1>
        <Camera className="w-7 h-7 text-white stroke-[1.5] drop-shadow-md" />
      </div>

      {/* Main Content Overlay */}
      <div className="relative z-10 flex-1 flex items-end pb-24 px-4">
        
        {/* Left Side: Info */}
        <div className="flex-1 pb-4 pr-12">
          <div className="flex items-center gap-2 mb-3">
            <div className="w-9 h-9 rounded-full overflow-hidden border border-white/50">
              <img src="https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=150&q=80" alt="Avatar" className="w-full h-full object-cover" />
            </div>
            <span className="text-white font-semibold text-sm drop-shadow-md">maya_lens</span>
            <button className="px-3 py-1 border border-white rounded-lg text-white text-xs font-semibold ml-2 backdrop-blur-sm bg-black/20">
              Follow
            </button>
          </div>
          <p className="text-white text-sm leading-tight drop-shadow-md mb-2">
            Lost in the Swiss Alps 🏔️✨ The view from up here is unreal. #travel #nature
          </p>
          <div className="flex items-center gap-2 text-white text-xs font-semibold drop-shadow-md bg-black/20 self-start px-2 py-1 rounded-full w-max backdrop-blur-sm">
            <span>♫</span>
            <span>Original Audio</span>
          </div>
        </div>

        {/* Right Side: Action Buttons */}
        <div className="absolute right-4 bottom-28 flex flex-col items-center gap-6">
          <div className="flex flex-col items-center gap-1">
            <Heart className="w-8 h-8 text-white fill-transparent stroke-[1.5] drop-shadow-md hover:scale-110 transition-transform cursor-pointer" />
            <span className="text-white text-xs font-semibold drop-shadow-md">2.4M</span>
          </div>
          
          <div className="flex flex-col items-center gap-1">
            <MessageCircle className="w-8 h-8 text-white stroke-[1.5] drop-shadow-md hover:scale-110 transition-transform cursor-pointer transform -scale-x-100" />
            <span className="text-white text-xs font-semibold drop-shadow-md">183</span>
          </div>

          <div className="flex flex-col items-center gap-1">
            <Send className="w-8 h-8 text-white stroke-[1.5] drop-shadow-md hover:scale-110 transition-transform cursor-pointer transform -rotate-45 -mt-1" />
            <span className="text-white text-xs font-semibold drop-shadow-md">12K</span>
          </div>

          <MoreVertical className="w-7 h-7 text-white stroke-[1.5] drop-shadow-md cursor-pointer mt-2" />
          
          <div className="w-8 h-8 rounded-lg overflow-hidden border-2 border-white mt-4 cursor-pointer">
            <img src="https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=150&q=80" alt="Audio track" className="w-full h-full object-cover" />
          </div>
        </div>
      </div>
    </div>
  );
};
