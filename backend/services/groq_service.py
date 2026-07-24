import os
import json
import re

from dotenv import load_dotenv
from groq import Groq


load_dotenv()


client = Groq(
    api_key=os.getenv("GROQ_API_KEY")
)



def summarize_text(text: str) -> dict:
    """
    Extract complaint information from PDF text using Groq.
    Returns structured JSON.
    """

    MAX_CHARS = 6000

    if len(text) > MAX_CHARS:
        text = text[:MAX_CHARS]


    response = client.chat.completions.create(

        model="llama-3.3-70b-versatile",

        messages=[

            {
                "role": "system",

                "content": """
You are a pharmaceutical complaint analysis AI.

Extract complaint details.

Return ONLY JSON.
No markdown.
No explanation.

Required format:

{
 "source": "",
 "customer": "",
 "product": "",
 "batch": "",
 "quantity": "",
 "description": "",
 "severity": ""
}

If information is missing keep empty string.
"""
            },


            {
                "role": "user",

                "content": f"""
Analyze this complaint document:

{text}
"""
            }

        ],

        temperature=0.1,
        max_tokens=500,
    )


    result = response.choices[0].message.content.strip()


    # Remove markdown if Groq returns it
    result = re.sub(
        r"```json|```",
        "",
        result
    ).strip()


    try:

        data = json.loads(result)

        return {

            "source": data.get("source",""),

            "customer": data.get("customer",""),

            "product": data.get("product",""),

            "batch": data.get("batch",""),

            "quantity": data.get("quantity",""),

            "description": data.get("description",""),

            "severity": data.get("severity","")

        }


    except Exception as e:

        print("JSON ERROR:", e)
        print("RAW GROQ OUTPUT:")
        print(result)


        return {

            "source":"",
            "customer":"",
            "product":"",
            "batch":"",
            "quantity":"",
            "description":result,
            "severity":""

        }