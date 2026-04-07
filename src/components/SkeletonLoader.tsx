import React from 'react';

export function JobCardSkeleton() {
  return (
    <div className="bg-white/[0.03] border border-white/5 rounded-[2.5rem] p-8 shadow-2xl space-y-8">
      <div className="flex justify-between items-start">
        <div className="space-y-4 flex-1">
          <div className="h-8 skeleton w-3/4"></div>
          <div className="flex gap-4">
            <div className="h-5 skeleton w-24"></div>
            <div className="h-5 skeleton w-24"></div>
          </div>
        </div>
        <div className="h-8 skeleton w-24 rounded-full"></div>
      </div>
      <div className="space-y-3">
        <div className="h-4 skeleton w-full"></div>
        <div className="h-4 skeleton w-5/6"></div>
        <div className="h-4 skeleton w-4/6"></div>
      </div>
      <div className="flex gap-3">
        <div className="h-6 skeleton w-20 rounded-full"></div>
        <div className="h-6 skeleton w-20 rounded-full"></div>
        <div className="h-6 skeleton w-20 rounded-full"></div>
      </div>
      <div className="flex gap-4 pt-4">
        <div className="h-14 skeleton rounded-2xl flex-1"></div>
        <div className="h-14 skeleton rounded-2xl flex-1"></div>
      </div>
    </div>
  );
}

export function ApplicationCardSkeleton() {
  return (
    <div className="bg-white/[0.03] border border-white/5 rounded-[2rem] p-6 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-6">
      <div className="flex items-center gap-6 flex-1">
        <div className="w-16 h-16 skeleton rounded-2xl"></div>
        <div className="space-y-3 flex-1">
          <div className="h-6 skeleton w-1/2"></div>
          <div className="flex gap-4">
            <div className="h-4 skeleton w-24"></div>
            <div className="h-4 skeleton w-24"></div>
          </div>
        </div>
      </div>
      <div className="h-10 skeleton w-32 rounded-xl"></div>
    </div>
  );
}
