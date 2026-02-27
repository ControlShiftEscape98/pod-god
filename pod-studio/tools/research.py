import os
import json
import vertexai
import warnings
from vertexai.generative_models import GenerativeModel
from dotenv import load_dotenv
import paths

# Suppress Python 3.9 deprecation warnings from Google SDKs
warnings.filterwarnings("ignore", category=FutureWarning, module="google.api_core")
warnings.filterwarnings("ignore", category=FutureWarning, module="google.auth")

load_dotenv()

# Initialize Vertex AI
vertexai.init(
    project=os.getenv("GCP_PROJECT_ID"),
    location="us-central1"
)

# Use Gemini 2.0 Flash for high-speed research
MODEL_NAME = "gemini-2.0-flash-001"

def get_niche_proposals(seed_query="popular print on demand niches 2026"):
    """
    Calls Gemini on Vertex AI to research and propose 5 POD niches.
    """
    system_prompt = (
        "You are a market research expert for print-on-demand businesses. "
        "Analyze current trends (Feb 2026) focusing on most profitable and high-volume items. "
        "Consider categories like Personalized Jewelry, Aesthetic Home Decor (Mugs, Blankets), "
        "and Niche Apparel (Embroidered Hats, All-over Print Hoodies). "
        "Identify 5 high-potential, low-competition design concepts. "
        "Return ONLY a JSON list of objects with: "
        "'title' (Catchy name), "
        "'niche' (Target audience), "
        "'product_type' (e.g., T-shirt, Mug, Blanket), "
        "'market_score' (1-100), "
        "'design_elements' (list of visual elements), "
        "'tags' (SEO keywords)."
    )
    
    prompt = f"{system_prompt}\n\nPropose 5 POD niches based on: {seed_query}"
    
    try:
        model = GenerativeModel(MODEL_NAME)
        response = model.generate_content(prompt)
        
        content = response.text
        # Clean up markdown if any
        if "```json" in content:
            content = content.split("```json")[1].split("```")[0].strip()
        elif "```" in content:
            content = content.split("```")[1].split("```")[0].strip()
            
        proposals = json.loads(content)
        return proposals
    except Exception as e:
        print(f"Error calling Vertex AI or parsing response: {e}")
        return []

if __name__ == "__main__":
    # Ensure output directory exists using robust path utility
    output_dir = paths.get_output_dir()
    output_dir.mkdir(parents=True, exist_ok=True)
    
    proposals_file = output_dir / "proposals.json"
    
    # Test run
    results = get_niche_proposals()
    if results:
        with open(proposals_file, "w") as f:
            json.dump(results, f, indent=2)
        print(f"Successfully generated 5 proposals in {proposals_file}")
        for i, p in enumerate(results):
            print(f"{i+1}. {p['title']} ({p['product_type']}) - {p['niche']}")
    else:
        print("Could not retrieve proposals.")
