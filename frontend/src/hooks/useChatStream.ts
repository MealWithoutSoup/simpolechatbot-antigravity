import { useState, useCallback, useEffect } from "react";
import type { Message, GraphStep } from "../types";

type StreamStatus = "idle" | "streaming" | "error";

export function useChatStream() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [status, setStatus] = useState<StreamStatus>("idle");
  const [currentThought, setCurrentThought] = useState<string>("");
  const [threadId, setThreadId] = useState<string>("");
  const [graphSteps, setGraphSteps] = useState<GraphStep[]>([]);
  const [currentNode, setCurrentNode] = useState<string>("");

  // Initialize or maintain thread context
  useEffect(() => {
    let storedThreadId = localStorage.getItem("chat_thread_id");
    if (!storedThreadId) {
      storedThreadId = crypto.randomUUID();
      localStorage.setItem("chat_thread_id", storedThreadId);
    }
    setThreadId(storedThreadId);
    if(storedThreadId) fetchHistory(storedThreadId);
  }, []);

  const selectThread = useCallback((tid: string) => {
      setThreadId(tid);
      localStorage.setItem("chat_thread_id", tid);
      fetchHistory(tid);
  }, []);

  const createNewThread = useCallback(() => {
      const newId = crypto.randomUUID();
      setThreadId(newId);
      localStorage.setItem("chat_thread_id", newId);
      setMessages([]);
  }, []);

  const fetchHistory = async (tid: string) => {
      try {
          const res = await fetch(`http://localhost:8000/api/chat/history/${tid}/`);
          if (res.ok) {
              const data = await res.json();
              setMessages(data.messages || []);
          }
      } catch (e) {
          console.error("Failed to fetch history:", e);
      }
  };

  const sendMessage = useCallback(async (content: string) => {
    setStatus("streaming");
    setMessages((prev) => [...prev, { role: "user", content }]);
    setCurrentThought("응답생성중");
    setGraphSteps([]);
    setCurrentNode("");

    try {
      const response = await fetch("http://localhost:8000/api/chat/stream/", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ message: content, thread_id: threadId }),
      });

      if (!response.ok) {
        throw new Error("Network response was not ok");
      }

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();

      if (!reader) {
        throw new Error("No reader available");
      }

      let assistantMessage = "";
      
      // Initialize valid assistant message bubble immediately
      setMessages((prev) => [...prev, { role: "assistant", content: "" }]);

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value);
        const lines = chunk.split("\n\n");

        for (const line of lines) {
          if (line.startsWith("data: ")) {
            const dataStr = line.slice(6);
            if (dataStr === "[DONE]") continue;

            try {
              const data = JSON.parse(dataStr);
              
              if (data.type === "node_start") {
                // Node execution started
                setCurrentNode(data.node);
                setGraphSteps((prev) => [...prev, {
                  node: data.node,
                  status: 'running',
                  timestamp: Date.now()
                }]);
              } else if (data.type === "node_end") {
                // Node execution completed
                setGraphSteps((prev) => prev.map(step => 
                  step.node === data.node && step.status === 'running'
                    ? { ...step, status: 'completed' }
                    : step
                ));
                setCurrentNode("");
              } else if (data.type === "status") {
                setCurrentThought(data.content);
              } else if (data.type === "result") {
                  // Legacy/Fallback: full replace if backend sends "result"
                assistantMessage = data.content;
                setMessages((prev) => {
                    const newMsgs = [...prev];
                    const lastMsg = newMsgs[newMsgs.length - 1];
                    if (lastMsg.role === "assistant") {
                        return [...newMsgs.slice(0, -1), { ...lastMsg, content: assistantMessage }];
                    }
                    return newMsgs;
                });
              } else if (data.type === "delta") {
                // Revised delta logic:
                setMessages((prev) => {
                   const newMsgs = [...prev];
                   const lastMsg = newMsgs[newMsgs.length - 1];
                   
                   if (lastMsg.role === "assistant") {
                       // Append to existing
                        return [...newMsgs.slice(0, -1), { ...lastMsg, content: lastMsg.content + data.content }];
                   } else {
                       // Create new assistant bubble
                       return [...newMsgs, { role: "assistant", content: data.content }];
                   }
               });
              } else if (data.type === "tool_call") {
                  // Update current assistant message to include tool call
                  setMessages((prev) => {
                      const newMsgs = [...prev];
                      const lastMsg = newMsgs[newMsgs.length - 1];
                      if (lastMsg.role === "assistant") {
                          const existingCalls = lastMsg.tool_calls || [];
                          return [...newMsgs.slice(0, -1), { 
                              ...lastMsg, 
                              tool_calls: [...existingCalls, { 
                                name: data.tool_call.name, 
                                args: data.tool_call.args || {},
                                id: "temp" 
                              }] 
                          }];
                      }
                      return newMsgs;
                  });
              } else if (data.type === "tool_result") {
                  // Append tool result message
                  setMessages((prev) => [...prev, data.message]);
              } else if (data.type === "done") {
                // Stream completed
                break;
              } else if (data.type === "error") {
                console.error("Stream error:", data.content);
              }
            } catch (e) {
              console.error("Error parsing JSON:", e);
            }
          }
        }
      }

      // Final update not strictly necessary if we updated in loop, but good for safety
      // setMessages((prev) => { ... });
      
      // Refresh to get full structure (tools etc)
      fetchHistory(threadId);

      setCurrentThought("");
      setGraphSteps([]);
      setCurrentNode("");
      setStatus("idle");

    } catch (error) {
      console.error("Error sending message:", error);
      setStatus("error");
    }
  }, [threadId]);

  return { messages, status, currentThought, sendMessage, threadId, selectThread, createNewThread, graphSteps, currentNode };
}
