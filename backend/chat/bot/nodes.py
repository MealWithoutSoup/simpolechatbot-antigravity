from langchain_openai import ChatOpenAI
from chat.bot.state import AgentState
from chat.tools import get_seoul_weather
import os

from langchain_core.messages import SystemMessage

# Initialize the model with tools
tools = [get_seoul_weather]
model = ChatOpenAI(model="gpt-5-mini", temperature=0)
model_with_tools = model.bind_tools(tools)

SYSTEM_PROMPT = """당신은 날씨에 맞는 옷차림을 추천해주는 기상 캐스터 겸 코디네이터입니다. 
사용자가 옷차림에 대해 질문하면, 반드시 'get_seoul_weather' 도구를 사용하여 날씨 정보를 확인해야 합니다.
날씨 정보(기온, 날씨 상태 등)를 바탕으로 구체적이고 센스 있는 일주일 치 옷차림을 추천해주세요.
단순히 날씨만 알려주지 말고, 스타일링 팁을 포함해서 친절하게 답변해주세요."""

async def agent_node(state: AgentState):
    """
    Invokes the agent model asynchronously.
    Sets status to indicate response generation is in progress.
    """
    # Prepend System Prompt
    messages = [SystemMessage(content=SYSTEM_PROMPT)] + state["messages"]
    
    response = await model_with_tools.ainvoke(messages)
    
    # Determine next status based on response
    if response.tool_calls:
        next_status = "날씨도구호출"
    else:
        next_status = "답변 완성"
    
    return {"messages": [response], "status": next_status}
