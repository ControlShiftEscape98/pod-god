import os
from supabase import create_client, Client
from dotenv import load_dotenv

load_dotenv()

url: str = os.getenv("SUPABASE_URL")
key: str = os.getenv("SUPABASE_SERVICE_ROLE_KEY")

supabase: Client = create_client(url, key)

def log_cost(step, provider, model, cost_eur, tokens_in=0, tokens_out=0, images_count=0):
    """
    Logs every API call to the cost_log table.
    """
    data = {
        "step": step,
        "provider": provider,
        "model": model,
        "tokens_in": tokens_in,
        "tokens_out": tokens_out,
        "images_count": images_count,
        "cost_eur": cost_eur
    }
    return supabase.table("cost_log").insert(data).execute()

def create_session():
    """Starts a new pipeline session."""
    return supabase.table("sessions").insert({"status": "active"}).execute()

def save_niches(session_id, niches):
    """Saves proposed niches to the database."""
    data = [
        {"session_id": session_id, "title": n["title"], "market_data": n, "approval_status": "pending"}
        for n in niches
    ]
    return supabase.table("niches").insert(data).execute()
