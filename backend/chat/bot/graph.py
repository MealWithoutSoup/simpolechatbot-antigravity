from langgraph.graph import StateGraph, START, END
from langgraph.prebuilt import ToolNode
from chat.bot.state import AgentState
from chat.bot.nodes import agent_node, tools

# Define the graph
workflow = StateGraph(AgentState)

# Add nodes
workflow.add_node("agent", agent_node)
workflow.add_node("tools", ToolNode(tools))

# Add edges
workflow.add_edge(START, "agent")

def should_continue(state: AgentState):
    messages = state["messages"]
    last_message = messages[-1]
    if last_message.tool_calls:
        return "tools"
    return END

workflow.add_conditional_edges(
    "agent",
    should_continue,
    ["tools", END]
)

workflow.add_edge("tools", "agent")

# We compile the graph WITHOUT a checkpointer here.
# It will be compiled WITH a checkpointer at runtime in the view.
graph = workflow.compile()
