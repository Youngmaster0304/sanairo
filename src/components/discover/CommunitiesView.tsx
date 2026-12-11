import React from 'react';
import { Users, Check } from 'lucide-react';
import { useCommunities, useToggleJoinCommunity } from '../../hooks/useSupabase';
import { Button } from '../ui/Button';

export const CommunitiesView: React.FC = () => {
  const { data: communities = [] } = useCommunities();
  const toggleJoin = useToggleJoinCommunity();

  return (
    <div className="grid grid-cols-2 gap-3 py-3">
      {communities.map((c) => (
        <div
          key={c.id}
          className="bg-[#1A1A1A] border border-white/5 rounded-card overflow-hidden flex flex-col justify-between group hover:border-[#0095F6]/30 transition-all shadow-md"
        >
          {/* Cover Image */}
          <div className="relative h-28 w-full bg-[#0D0D0D] overflow-hidden">
            <img
              src={c.cover_url || 'https://images.unsplash.com/photo-1499750310107-5fef28a66643?auto=format&fit=crop&w=600&q=80'}
              alt={c.name}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#1A1A1A] via-transparent to-transparent" />
            <span className="absolute top-2 right-2 text-[10px] uppercase font-bold tracking-wider bg-black/60 backdrop-blur-sm text-[#0095F6] px-2 py-0.5 rounded-full border border-white/10">
              {c.category}
            </span>
          </div>

          {/* Info */}
          <div className="p-3 flex-1 flex flex-col justify-between">
            <div>
              <h4 className="text-sm font-bold text-[#F5F5F5] font-display line-clamp-1 group-hover:text-[#0095F6] transition-colors">
                {c.name}
              </h4>
              <p className="text-[11px] text-[#9A9A9A] mt-1 line-clamp-2 leading-relaxed">
                {c.description}
              </p>
            </div>

            <div className="mt-3 pt-2 border-t border-white/5 flex items-center justify-between">
              <div className="flex items-center gap-1 text-[11px] text-[#9A9A9A]">
                <Users className="w-3.5 h-3.5 text-[#0095F6]" />
                <span>{c.member_count} members</span>
              </div>

              <Button
                variant={c.is_joined ? 'surface' : 'gold'}
                size="sm"
                onClick={() => toggleJoin.mutate({ communityId: c.id, isJoined: !!c.is_joined })}
                className="py-1 px-2.5 text-xs"
              >
                {c.is_joined ? (
                  <>
                    <Check className="w-3 h-3 text-[#3DDC84]" />
                    <span>Joined</span>
                  </>
                ) : (
                  <span>Join</span>
                )}
              </Button>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};
