from langgraph.graph import MessagesState
from typing import Optional

# We can reuse the built-in MessagesState directly
# but we define it here for clarity or extension
class AgentState(MessagesState):
    status: Optional[str] = None  # Current operation status for UI display
