import { useState, useRef, useEffect } from "react";
import { useChatStream } from "../hooks/useChatStream";
import { ThreadSidebar } from "./ThreadSidebar";
import type { Message } from "../types";

export function ChatInterface() {
  const { messages, status, currentThought, sendMessage, threadId, selectThread, createNewThread, graphSteps, currentNode } = useChatStream();
  const [inputCallback, setInputCallback] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, currentThought]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputCallback.trim() || status === "streaming") return;
    sendMessage(inputCallback);
    setInputCallback("");
  };

  const renderMessage = (msg: Message, idx: number) => {
      // User Message
      if (msg.role === "user") {
          return (
            <div key={idx} className="mb-6 flex justify-end">
              <div className="max-w-[80%] rounded-2xl px-5 py-3 bg-blue-600 text-white shadow-sm">
                <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>
              </div>
            </div>
          );
      }
      
      // Assistant Message
      if (msg.role === "assistant") {
          const hasTools = msg.tool_calls && msg.tool_calls.length > 0;
          return (
            <div key={idx} className="mb-6 flex justify-start">
               <div className="max-w-[85%] space-y-2">
                 {hasTools && (
                     <div className="bg-gray-100 rounded-lg p-3 text-xs text-gray-500 font-mono mb-1 border border-gray-200">
                         {msg.tool_calls?.map((tc, i) => (
                             <div key={i} className="mb-2 last:mb-0">
                                 <div className="flex items-center gap-1 mb-1">
                                     <span>🔧 Calling:</span>
                                     <span className="font-bold text-gray-700">{tc.name}</span>
                                 </div>
                                 {tc.args && Object.keys(tc.args).length > 0 && (
                                     <div className="ml-4 text-gray-600 bg-white rounded p-2 mt-1">
                                         <div className="text-[10px] text-gray-400 mb-1">Arguments:</div>
                                         <pre className="text-[11px] whitespace-pre-wrap">
                                             {JSON.stringify(tc.args, null, 2)}
                                         </pre>
                                     </div>
                                 )}
                             </div>
                         ))}
                     </div>
                 )}
                 {msg.content && (
                    <div className="rounded-2xl px-5 py-3 bg-white text-gray-800 border border-gray-100 shadow-sm">
                        <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                    </div>
                 )}
               </div>
            </div>
          );
      }

      // Tool Message
      if (msg.role === "tool") {
          return (
             <div key={idx} className="mb-6 flex justify-start w-full">
                 <div className="ml-2 max-w-[90%] bg-slate-50 border border-slate-200 rounded-md p-3 text-xs w-full">
                     <div className="flex items-center justify-between mb-1 text-slate-400">
                         <span className="font-semibold uppercase tracking-wider">Tool Output ({msg.name})</span>
                     </div>
                     <pre className="whitespace-pre-wrap text-slate-600 overflow-x-auto font-mono">
                         {msg.content}
                     </pre>
                 </div>
             </div>
          );
      }
      
      return null;
  };

  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden">
      <ThreadSidebar 
        currentThreadId={threadId} 
        onSelectThread={selectThread} 
        onNewChat={createNewThread}
      />
      
      <div className="flex-1 flex flex-col h-full relative">
        <header className="px-6 py-4 bg-white border-b border-gray-100 flex items-center justify-between shadow-sm z-10">
            <div>
                <h1 className="text-xl font-bold text-gray-800">Weather Bot</h1>
                <p className="text-xs text-gray-400 font-mono mt-0.5">Thread: {threadId}</p>
            </div>
        </header>

        <div className="flex-1 overflow-y-auto p-6 scroll-smooth">
            {messages.length === 0 && (
            <div className="h-full flex items-center justify-center">
                <div className="text-center text-gray-400 max-w-sm">
                    <div className="text-4xl mb-4">👋</div>
                    <p>Start a new conversation about the weather in Seoul!</p>
                </div>
            </div>
            )}
            
            {messages.map((msg, idx) => renderMessage(msg, idx))}

            {graphSteps.length > 0 && (
            <div className="mb-6 flex justify-start animate-fade-in">
                <div className="max-w-[85%] rounded-lg px-4 py-3 bg-gradient-to-r from-purple-50 to-blue-50 border border-purple-200 shadow-sm">
                    <div className="text-xs font-semibold text-purple-700 mb-2 flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-purple-500 animate-pulse"/>
                        Graph Execution Timeline
                    </div>
                    <div className="space-y-2">
                        {graphSteps.map((step, idx) => (
                            <div key={idx} className="flex items-center gap-2 text-sm">
                                {step.status === 'running' ? (
                                    <div className="w-4 h-4 rounded-full border-2 border-blue-500 border-t-transparent animate-spin"/>
                                ) : (
                                    <div className="w-4 h-4 rounded-full bg-green-500 flex items-center justify-center">
                                        <span className="text-white text-xs">✓</span>
                                    </div>
                                )}
                                <span className={`font-mono ${step.status === 'running' ? 'text-blue-700 font-semibold' : 'text-gray-600'}`}>
                                    {step.node === 'agent' ? '🤖 Agent' : '🔧 Tools'}
                                </span>
                                {step.status === 'running' && (
                                    <span className="text-xs text-blue-600 italic">executing...</span>
                                )}
                            </div>
                        ))}
                    </div>
                </div>
            </div>
            )}

            {currentThought && (
            <div className="mb-6 flex justify-start animate-fade-in">
                <div className="max-w-[80%] rounded-lg px-4 py-2 bg-yellow-50 text-yellow-700 text-sm border border-yellow-100 flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-yellow-500 animate-pulse"/>
                    {currentThought}
                </div>
            </div>
            )}
            
            <div ref={messagesEndRef} />
        </div>

        <div className="p-4 bg-white border-t border-gray-100">
            <form onSubmit={handleSubmit} className="max-w-4xl mx-auto flex gap-3">
            <input
                type="text"
                value={inputCallback}
                onChange={(e) => setInputCallback(e.target.value)}
                placeholder="Ask something..."
                className="flex-1 p-3.5 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all font-medium"
                disabled={status === "streaming"}
            />
            <button
                type="submit"
                disabled={status === "streaming" || !inputCallback.trim()}
                className="bg-blue-600 text-white px-6 rounded-xl hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed font-semibold shadow-sm shadow-blue-200 transition-all active:scale-95"
            >
                Send
            </button>
            </form>
        </div>
      </div>
    </div>
  );
}
