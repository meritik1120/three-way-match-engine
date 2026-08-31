'use client';

import { useRouter } from 'next/navigation';
import { clearToken } from '@/lib/api';

const ICONS = ['📄', '📦', '🧾', '📊'];

export default function IconRail() {
  const router = useRouter();

  function handleLogout() {
    clearToken();
    router.push('/login');
  }

  return (
    <div className="w-14 shrink-0 bg-slate-900 h-screen flex flex-col items-center py-4 justify-between">
      <div className="flex flex-col items-center gap-4">
        <div className="w-8 h-8 rounded-md bg-brand-600 flex items-center justify-center text-white text-sm font-bold">
          3W
        </div>
        {ICONS.map((icon, i) => (
          <div
            key={i}
            className="w-9 h-9 rounded-md flex items-center justify-center text-slate-300 hover:bg-slate-800 hover:text-white cursor-default text-base"
          >
            {icon}
          </div>
        ))}
        <button
          title="SKU Master"
          onClick={() => router.push('/masters')}
          className="w-9 h-9 rounded-md flex items-center justify-center text-slate-300 hover:bg-slate-800 hover:text-white text-base"
        >
          🗂️
        </button>
      </div>
      <button
        onClick={handleLogout}
        title="Log out"
        className="w-9 h-9 rounded-md flex items-center justify-center text-slate-400 hover:bg-slate-800 hover:text-white text-sm"
      >
        ⎋
      </button>
    </div>
  );
}
