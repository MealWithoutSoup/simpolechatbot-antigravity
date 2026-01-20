import json
import asyncio
import aiosqlite
from django.http import StreamingHttpResponse, JsonResponse, HttpRequest
from django.views.decorators.csrf import csrf_exempt
from asgiref.sync import sync_to_async
from langchain_core.messages import HumanMessage, AIMessage, BaseMessage, ToolMessage, AIMessageChunk
from chat.bot import graph as compiled_graph 
from chat.bot.graph import workflow 
from langgraph.checkpoint.sqlite.aio import AsyncSqliteSaver

DB_PATH = "entry_db.sqlite3"

@csrf_exempt
async def stream_chat(request: HttpRequest):
    if request.method == "POST":
        try:
            body = json.loads(request.body)
            user_message = body.get("message")
            thread_id = body.get("thread_id", "default_thread") 
            
            if not user_message:
                 return StreamingHttpResponse(json.dumps({"error": "Message is required"}), status=400)
        except json.JSONDecodeError:
            return StreamingHttpResponse(json.dumps({"error": "Invalid JSON"}), status=400)

        async def event_stream():
            inputs = {"messages": [HumanMessage(content=user_message)]}
            config = {"configurable": {"thread_id": thread_id}}
            started_nodes = set()
            completed_nodes = set()
            saw_task_events = False
            
            # Initial Status
            yield f"data: {json.dumps({'type': 'status', 'content': '응답생성중'})}\n\n"
            
            try:
                async with AsyncSqliteSaver.from_conn_string(DB_PATH) as checkpointer:
                    app = workflow.compile(checkpointer=checkpointer)
                    
                    async for event in app.astream(inputs, config=config, stream_mode=["updates", "tasks"]):
                         mode = None
                         payload = None

                         if isinstance(event, tuple):
                             if len(event) == 2:
                                 mode, payload = event
                             elif len(event) == 3:
                                 _, mode, payload = event
                         else:
                             mode = "updates"
                             payload = event

                         if mode == "tasks":
                             saw_task_events = True
                             task_name = payload.get("name") if isinstance(payload, dict) else None
                             if task_name:
                                 is_result = isinstance(payload, dict) and ("result" in payload or "error" in payload)
                                 if not is_result:
                                     if task_name not in started_nodes:
                                         started_nodes.add(task_name)
                                         yield f"data: {json.dumps({'type': 'node_start', 'node': task_name})}\n\n"
                                 else:
                                     if task_name not in completed_nodes:
                                         completed_nodes.add(task_name)
                                         yield f"data: {json.dumps({'type': 'node_end', 'node': task_name})}\n\n"
                             continue

                         if mode != "updates" or not isinstance(payload, dict):
                             continue

                         for node_name, state_update in payload.items():
                              if not saw_task_events and node_name not in started_nodes:
                                  started_nodes.add(node_name)
                                  yield f"data: {json.dumps({'type': 'node_start', 'node': node_name})}\n\n"

                              # 1. Determine and Emit Status
                              # Check if the node explicitly set a status (AgentNode does this)
                              current_status = state_update.get("status")
                              
                              # Fallback/Override for Tools node which doesn't set status
                              if node_name == "tools":
                                  current_status = "도구응답"
                              
                              if current_status:
                                  yield f"data: {json.dumps({'type': 'status', 'content': current_status})}\n\n"
                                  # CRITICAL: Sleep to ensure user sees the status change
                                  await asyncio.sleep(0.5)

                                  # Logic to show 'Thinking' again after tool response
                                  if current_status == "도구응답":
                                      yield f"data: {json.dumps({'type': 'status', 'content': '응답생성중'})}\n\n"
                              
                              
                              # 2. Emit Data Payloads (Tool Calls, Results, Deltas)
                              if node_name == "agent":
                                  messages = state_update.get("messages", [])
                                  if messages:
                                      last_msg = messages[-1]
                                      if isinstance(last_msg, AIMessage):
                                          if last_msg.tool_calls:
                                              for tc in last_msg.tool_calls:
                                                  tool_call_data = json.dumps({
                                                      "type": "tool_call",
                                                      "tool_call": {
                                                          "name": tc['name'],
                                                          "args": tc.get('args', {})
                                                      }
                                                  })
                                                  yield f"data: {tool_call_data}\n\n"
                                          else:
                                              # Content Delta
                                              content = last_msg.content
                                              if content:
                                                  delta_data = json.dumps({
                                                      "type": "delta",
                                                      "content": content
                                                  })
                                                  yield f"data: {delta_data}\n\n"

                              elif node_name == "tools":
                                  tool_outputs = state_update.get("messages", [])
                                  for msg in tool_outputs:
                                     if hasattr(msg, "name"):
                                         tool_result_data = json.dumps({
                                             "type": "tool_result",
                                             "message": {
                                                 "role": "tool",
                                                 "name": msg.name,
                                                 "content": msg.content
                                             }
                                         })
                                         yield f"data: {tool_result_data}\n\n"
                              
                              if not saw_task_events and node_name not in completed_nodes:
                                  completed_nodes.add(node_name)
                                  yield f"data: {json.dumps({'type': 'node_end', 'node': node_name})}\n\n"

                              await asyncio.sleep(0.01)

                    yield f"data: {json.dumps({'type': 'done'})}\n\n"

            except Exception as e:
                yield f"data: {json.dumps({'type': 'error', 'content': str(e)})}\n\n"

        response = StreamingHttpResponse(event_stream(), content_type="text/event-stream")
        response['X-Accel-Buffering'] = 'no'
        response['Cache-Control'] = 'no-cache'
        return response

    return StreamingHttpResponse("Method Not Allowed", status=405)

@csrf_exempt
async def get_threads(request):
    try:
        async with aiosqlite.connect(DB_PATH) as db:
            async with db.execute("SELECT DISTINCT thread_id FROM checkpoints ORDER BY thread_id DESC") as cursor:
                 rows = await cursor.fetchall()
                 thread_ids = [row[0] for row in rows]
                 return JsonResponse({"threads": thread_ids})
    except Exception as e:
        if "no such table" in str(e):
             return JsonResponse({"threads": []})
        return JsonResponse({"error": str(e)}, status=500)

async def get_history(request, thread_id):
    try:
        async with AsyncSqliteSaver.from_conn_string(DB_PATH) as checkpointer:
            app = workflow.compile(checkpointer=checkpointer)
            config = {"configurable": {"thread_id": thread_id}}
            state = await app.aget_state(config)
            
            serialized_messages = []
            if state.values and "messages" in state.values:
                for msg in state.values["messages"]:
                    role = "unknown"
                    content = msg.content
                    tool_calls = []
                    tool_call_id = None
                    name = None

                    if isinstance(msg, HumanMessage):
                        role = "user"
                    elif isinstance(msg, AIMessage):
                        role = "assistant"
                        tool_calls = msg.tool_calls
                    elif isinstance(msg, ToolMessage):
                        role = "tool"
                        tool_call_id = msg.tool_call_id
                        name = msg.name

                    serialized_messages.append({
                        "role": role,
                        "content": content,
                        "tool_calls": tool_calls,
                        "tool_call_id": tool_call_id,
                        "name": name
                    })
            
            return JsonResponse({"messages": serialized_messages})

    except Exception as e:
        return JsonResponse({"error": str(e)}, status=500)
