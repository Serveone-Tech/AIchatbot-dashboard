# --- app.py (RAG Edition) ---
import os
from dotenv import load_dotenv  # <--- ADD THIS
load_dotenv()
import asyncio
import re
import shutil
from typing import Optional, List

from fastapi import FastAPI, HTTPException, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import requests

# --- LangChain & Chroma Imports ---
from langchain_openai import ChatOpenAI, OpenAIEmbeddings
from langchain_chroma import Chroma
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_core.prompts import ChatPromptTemplate
from langchain_core.output_parsers import StrOutputParser
from langchain_core.documents import Document

# --- 1. Configuration ---
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY")
MAPS_API_KEY = os.getenv("MAPS_API_KEY")
NODE_SERVER_URL = os.getenv("NODE_SERVER_URL", "http://localhost:3000")
CHROMA_PATH = "chroma_db"  # Folder where vector data will be saved

if not OPENAI_API_KEY:
    print("FATAL ERROR: OPENAI_API_KEY not found.")
    exit()

# Initialize Vector Store (Persistent)
embeddings = OpenAIEmbeddings(openai_api_key=OPENAI_API_KEY)
vector_store = Chroma(
    persist_directory=CHROMA_PATH,
    embedding_function=embeddings,
    collection_name="zalgo_websites"
)

app = FastAPI()
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- 2. Request Models ---
class TrainRequest(BaseModel):
    userKey: str
    scrapedData: str

class GenerateRequest(BaseModel):
    contents: str
    userKey: str
    userName: str = "Anonymous"
    userEmail: str = "Not Provided"
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    history: Optional[list] = []

# --- 3. Helper Functions ---
def reverse_geocode(lat, lon):
    if not lat or not lon or not MAPS_API_KEY: return None
    try:
        url = "https://geocode.maps.co/reverse"
        res = requests.get(url, params={"lat": lat, "lon": lon, "api_key": MAPS_API_KEY}, timeout=5)
        if res.status_code == 200: return res.json().get('display_name')
    except: pass
    return f"{lat}, {lon}"

def extract_image_from_chunks(chunks: List[Document]):
    """Scans retrieved chunks for image URLs to show the user."""
    for doc in chunks:
        # Look for Markdown images ![alt](url)
        match = re.search(r'!\[.*?\]\((https?://.*?)\)', doc.page_content)
        if match: return match.group(1)
        # Look for raw image links ending in jpg/png
        match_raw = re.search(r'(https?://[^\s]+\.(?:jpg|jpeg|png|gif|webp))', doc.page_content)
        if match_raw: return match_raw.group(1)
    return None

def log_interaction_to_mongo(user_key, payload):
    try:
        requests.post(f"{NODE_SERVER_URL}/internal/log-interaction", json={"userKey": user_key, **payload}, timeout=5)
    except: pass

async def get_bot_name(user_key):
    try:
        res = requests.get(f"{NODE_SERVER_URL}/internal/user-info/{user_key}", timeout=5)
        if res.status_code == 200: return res.json().get('botName', 'AI Assistant')
    except: pass
    return "AI Assistant"

# --- 4. API Routes ---

@app.post("/api/train")
async def train_website(req: TrainRequest):
    """
    Receives website text, chunks it, and saves it to Vector DB.
    This runs ONLY when the user clicks 'Save' in the dashboard.
    """
    print(f"--- Training Request for {req.userKey} ---")
    
    # 1. Delete old data for this user (to avoid duplicates)
    # We retrieve existing IDs for this userKey and delete them
    try:
        existing_docs = vector_store.get(where={"userKey": req.userKey})
        if existing_docs['ids']:
            vector_store.delete(ids=existing_docs['ids'])
            print(f"Deleted {len(existing_docs['ids'])} old documents.")
    except Exception as e:
        print(f"Warning during deletion: {e}")

    # 2. Split text into chunks
    splitter = RecursiveCharacterTextSplitter(chunk_size=1000, chunk_overlap=200)
    
    # Correct way to assign metadata to all chunks
    final_docs = []
    text_chunks = splitter.split_text(req.scrapedData)
    for chunk in text_chunks:
        final_docs.append(Document(page_content=chunk, metadata={"userKey": req.userKey}))

    if not final_docs:
        return {"status": "error", "message": "No text to index"}

    # 3. Add to ChromaDB
    # This automatically computes embeddings (costs a tiny amount of OpenAI money)
    vector_store.add_documents(final_docs)
    
    print(f"Successfully indexed {len(final_docs)} chunks for {req.userKey}")
    return {"status": "success", "chunks": len(final_docs)}

@app.post("/api/generate")
async def generate_api(req: GenerateRequest, background_tasks: BackgroundTasks):
    print(f"\n--- RAG Chat Request: {req.userKey} ---")
    
    try:
        # 1. Resolve Location
        loc_str = "Unknown"
        if req.latitude and req.longitude:
            loc_str = await asyncio.to_thread(reverse_geocode, req.latitude, req.longitude)

        # 2. Retrieve Relevant Context (The RAG Magic)
        # We filter by userKey so we ONLY see this client's data
        retriever = vector_store.as_retriever(
            search_type="similarity",
            search_kwargs={"k": 4, "filter": {"userKey": req.userKey}} 
        )
        relevant_docs = await retriever.ainvoke(req.contents)
        
        # Combine chunks into a single text block
        context_text = "\n\n".join([d.page_content for d in relevant_docs])
        
        if not context_text:
            context_text = "No relevant website information found."

        # 3. Extract Image (from the retrieved chunks)
        image_url = extract_image_from_chunks(relevant_docs)

        # 4. Generate Answer
        bot_name = await get_bot_name(req.userKey)
        llm = ChatOpenAI(openai_api_key=OPENAI_API_KEY, model="gpt-4o-mini")
        
        prompt = ChatPromptTemplate.from_template(f"""
        You are {bot_name}, a helpful AI assistant.
        User: {req.userName} | Location: {loc_str}
        
        Strictly answer based on this context:
        {context_text}
        
        Question: {{input}}
        
        - Be concise (under 200 chars).
        - If the answer is not in the context, politely say you don't know.
        """)
        
        chain = prompt | llm | StrOutputParser()
        response_text = await chain.ainvoke({"input": req.contents})

        # 5. Log
        background_tasks.add_task(log_interaction_to_mongo, req.userKey, {
            "userName": req.userName, "userEmail": req.userEmail,
            "location": loc_str, "question": req.contents, "answer": response_text
        })

        return {"text": response_text, "image_url": image_url}

    except Exception as e:
        print(f"RAG Error: {e}")
        raise HTTPException(status_code=500, detail="AI Service Error")

if __name__ == '__main__':
    import uvicorn
    # 0.0.0.0 allows external access (required for almost all hosting providers)
    uvicorn.run(app, host="0.0.0.0", port=5000)