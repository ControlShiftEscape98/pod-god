import os
import json
import sys
import warnings
import vertexai
from typing import Dict, List
from pathlib import Path
from vertexai.generative_models import GenerativeModel
from dotenv import load_dotenv

# Suppress annoying Google warnings
warnings.filterwarnings("ignore", category=FutureWarning, module="google.api_core")
warnings.filterwarnings("ignore", category=FutureWarning, module="google.auth")

load_dotenv()

# Add project root to path for local imports
project_root = str(Path(__file__).parent.parent)
if project_root not in sys.path:
    sys.path.append(project_root)

try:
    from tools import paths
except ImportError:
    import paths

# Initialize Vertex AI
vertexai.init(
    project=os.getenv("GCP_PROJECT_ID"),
    location="us-central1"
)
MODEL_NAME = "gemini-2.0-flash-001"

def generate_listing_copy(niche_data: Dict, design_data: Dict) -> Dict:
    """
    Calls Gemini on Vertex AI to generate Etsy-optimized SEO copy.
    """
    niche_title = niche_data.get("title", "Unknown Niche")
    design_prompt = design_data.get("prompt", "Graphic Tee")
    product_type = niche_data.get("product_type", "T-shirt")
    
    system_prompt = (
        "You are an expert Etsy SEO copywriter. "
        "Generate a professional, high-converting product listing for a Print-on-Demand item. "
        "Character limits are STRICT: "
        "- Title: Max 140 chars. Include high-volume keywords. "
        "- Tags: Exactly 13 tags, each max 20 chars. "
        "- Description: Persuasive, includes benefits (material, fit, style). "
        "Return ONLY a JSON object with 'title', 'description', and 'tags' (list of 13)."
    )
    
    user_context = (
        f"Product: {product_type}\n"
        f"Niche: {niche_title}\n"
        f"Design Concept: {design_prompt}\n"
        f"Target Audience: {niche_data.get('niche', 'General')}"
    )
    
    prompt = f"{system_prompt}\n\nContext:\n{user_context}"
    
    try:
        model = GenerativeModel(MODEL_NAME)
        response = model.generate_content(prompt)
        
        content = response.text
        if "```json" in content:
            content = content.split("```json")[1].split("```")[0].strip()
        elif "```" in content:
            content = content.split("```")[1].split("```")[0].strip()
            
        return json.loads(content)
    except Exception as e:
        print(f"Error generating copy for {niche_title}: {e}")
        # Robust fallback
        return {
            "title": f"Artistic {niche_title} {product_type} - Premium Quality",
            "description": f"Unique {niche_title} themed {product_type}. Great gift!",
            "tags": ["gift", niche_title.lower(), product_type.lower()]
        }

def main():
    print("🚀 Starting Production Copywriter AI (Vertex)...")
    
    # Resolve paths
    output_dir = paths.get_output_dir()
    designs_file = output_dir / "designs.json"
    proposals_file = output_dir / "proposals.json"
    listings_file = output_dir / "listings.json"
    
    if not designs_file.exists() or not proposals_file.exists():
        print(f"❌ Error: {designs_file} or {proposals_file} not found.")
        return

    with open(proposals_file, "r") as f:
        proposals = json.load(f)
    
    with open(designs_file, "r") as f:
        designs_data = json.load(f)

    # Filter proposals to only those that were approved (generated)
    # Note: In generate.py, the designs carry the niche title
    listings = []
    
    for design in designs_data:
        # Find the matching proposal
        niche_title = design.get("niche")
        parent_proposal = next((p for p in proposals if p["title"] == niche_title), None)
        
        if not parent_proposal:
            print(f"⚠️ Warning: No matching proposal found for design in '{niche_title}'.")
            continue

        print(f"📝 Generating Etsy SEO copy for: {niche_title} ({design.get('engine')})...")
        copy = generate_listing_copy(parent_proposal, design)
        
        listings.append({
            "design_id": design.get("file_path"), # Using file path as ID for now
            "niche_id": parent_proposal.get("title"),
            "image_url": design.get("file_path"),
            "product_type": parent_proposal.get("product_type"),
            **copy
        })

    # Save output
    with open(listings_file, "w") as f:
        json.dump(listings, f, indent=4)
    
    print(f"✅ Successfully generated {len(listings)} SEO-optimized listings.")
    print(f"📂 Saved to: {listings_file}")

if __name__ == "__main__":
    main()
