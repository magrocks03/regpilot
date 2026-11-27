import os
import json
import time
from dotenv import load_dotenv
from google import genai
from google.genai import types

load_dotenv()

client = genai.Client(api_key=os.getenv("GEMINI_API_KEY"))
MODEL = os.getenv("GEMINI_MODEL", "gemini-flash-latest")


def call_llm_json(prompt, retries=3):
    for attempt in range(retries):
        try:
            resp = client.models.generate_content(
                model=MODEL,
                contents=prompt,
                config=types.GenerateContentConfig(
                    response_mime_type="application/json",
                    temperature=0.1,
                ),
            )
            return json.loads(resp.text)
        except Exception as e:
            print(f"LLM error (attempt {attempt + 1}): {e}")
            if attempt < retries - 1:
                time.sleep(20)  # free tier rate limit - wait and retry
            else:
                raise