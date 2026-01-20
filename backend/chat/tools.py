import os
import requests
from langchain_core.tools import tool

@tool
def get_seoul_weather():
    """Fetches the 5-day weather forecast for Seoul, South Korea.
    Returns JSON string with weather details.
    """
    api_key = os.environ.get("OPENWEATHERMAP_API_KEY")
    if not api_key:
        return "Error: OPENWEATHERMAP_API_KEY is not set."

    url = f"https://api.openweathermap.org/data/2.5/forecast?q=Seoul,kr&appid={api_key}&units=metric"

    try:
        response = requests.get(url)
        response.raise_for_status()
        data = response.json()
        
        # Simplify data to reduce token usage (optional, but good practice)
        # For now, just return specific fields or a summary if text is too long.
        # But for simplicity, we return the raw list (or a slice).
        
        # Let's return a simplified version
        forecasts = []
        for item in data.get("list", [])[::8]: # Get roughly one per day (every 24h is 8 * 3h)
            date = item.get("dt_txt")
            temp = item["main"]["temp"]
            desc = item["weather"][0]["description"]
            forecasts.append(f"{date}: {desc}, Temp: {temp}C")
            
        return "\n".join(forecasts)

    except Exception as e:
        return f"Error fetching weather: {str(e)}"
