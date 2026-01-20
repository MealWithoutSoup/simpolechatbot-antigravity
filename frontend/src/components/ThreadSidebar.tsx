import { useEffect, useState } from "react";

type ThreadSidebarProps = {
  currentThreadId: string;
  onSelectThread: (threadId: string) => void;
  onNewChat: () => void;
};

export function ThreadSidebar({ currentThreadId, onSelectThread, onNewChat }: ThreadSidebarProps) {
  const [threads, setThreads] = useState<string[]>([]);

  const fetchThreads = async () => {
    try {
      const res = await fetch("http://localhost:8000/api/chat/threads/");
      if (res.ok) {
        const data = await res.json();
        setThreads(data.threads || []);
      }
    } catch (e) {
      console.error("Failed to fetch threads:", e);
    }
  };

  useEffect(() => {
    fetchThreads();
    // primitive way to refresh threads list, better would be a global state
    const interval = setInterval(fetchThreads, 10000); 
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="w-64 bg-gray-900 border-r border-gray-800 flex flex-col h-screen text-white">
      <div className="p-4">
        <button
          onClick={onNewChat}
          className="w-full bg-blue-600 hover:bg-blue-700 text-white rounded-lg py-2 px-4 transition-colors font-medium text-sm"
        >
          + New Chat
        </button>
      </div>
      
      <div className="flex-1 overflow-y-auto">
        <h3 className="px-4 py-2 text-xs font-semibold text-gray-400 uppercase tracking-wider">
          History
        </h3>
        {threads.map((tid) => (
          <button
            key={tid}
            onClick={() => onSelectThread(tid)}
            className={`w-full text-left px-4 py-3 text-sm truncate transition-colors ${
              tid === currentThreadId
                ? "bg-gray-800 text-white border-l-4 border-blue-500"
                : "text-gray-400 hover:bg-gray-800 hover:text-gray-200"
            }`}
          >
            {tid}
          </button>
        ))}
      </div>
    </div>
  );
}
