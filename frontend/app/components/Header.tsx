'use client';

export default function Header() {
  return (
    <div className="bg-gray-50 border-b border-gray-200 px-6 py-3 flex justify-between items-center">
      <div className="text-sm text-gray-500">dragging, or use the hand tool</div>
      <div className="flex gap-4">
        <button className="text-gray-700 hover:text-gray-900 px-3 py-1 rounded hover:bg-gray-100">
          Share
        </button>
        <button className="text-gray-700 hover:text-gray-900 px-3 py-1 rounded hover:bg-gray-100">
          Library
        </button>
      </div>
    </div>
  );
}

