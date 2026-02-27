import os
import json
import vertexai
import warnings
from vertexai.generative_models import GenerativeModel
from vertexai.preview.vision_models import ImageGenerationModel
from dotenv import load_dotenv
from pathlib import Path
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
a_model_name = "gemini-2.0-flash-001"
i_model_name = "imagen-3.0-fast-generate-001"

def generate_design_concepts(niche_title, constraints="minimalist, high resolution, white background"):
    """
    1. Uses Gemini 2.0 Flash (Vertex) to expand a niche title into 6 image prompts.
    2. Uses Imagen 3.0 (Vertex) to generate images and saves them locally.
    """
    system_prompt = (
        "You are a creative director for a print-on-demand shop. "
        "Your goal is to take a niche market title and expand it into 6 diverse, "
        "highly detailed image generation prompts for an AI artist. "
        "Prompts should be specific, avoid text inside the image, and follow the provided constraints. "
        "Return ONLY a JSON object with a 'prompts' key containing a list of strings."
    )
    
    user_prompt = f"{system_prompt}\n\nNiche: {niche_title}\nConstraints: {constraints}"
    
    try:
        # Step 1: Expand Prompts with Gemini 2.0 Flash (Vertex AI)
        print(f"Expanding niche '{niche_title}' with {a_model_name}...")
        model = GenerativeModel(a_model_name)
        response = model.generate_content(user_prompt)
        
        content = response.text
        # Clean up markdown if any
        if "```json" in content:
            content = content.split("```json")[1].split("```")[0].strip()
        elif "```" in content:
            content = content.split("```")[1].split("```")[0].strip()
            
        prompts = json.loads(content).get("prompts", [])
        
        # Step 2: Generate Images (Imagen 3.0 on Vertex AI)
        print(f"Initializing Imagen model: {i_model_name}")
        image_model = ImageGenerationModel.from_pretrained(i_model_name)
        
        # Use robust path resolution
        output_dir = paths.get_output_dir() / "designs"
        output_dir.mkdir(parents=True, exist_ok=True)
        
        results = []
        for i, p in enumerate(prompts[:3]): # Generating 3 samples
            print(f"Generating image {i+1}/3 for prompt: {p[:50]}...")
            
            # Use Imagen 3 to generate
            images = image_model.generate_images(
                prompt=p,
                number_of_images=1,
                aspect_ratio="1:1",
                add_watermark=False # For production assets
            )
            
            # Save the image
            safe_title = "".join([c if c.isalnum() else "_" for c in niche_title]).lower()[:30]
            file_name = f"{safe_title}_{i+1}.png"
            file_path = output_dir / file_name
            
            images[0].save(location=str(file_path), include_generation_parameters=False)
            
            results.append({
                "niche": niche_title,
                "prompt": p,
                "file_path": str(file_path),
                "status": "success",
                "engine": i_model_name
            })
            
        return results
    except Exception as e:
        print(f"Error in design generation: {e}")
        return []

def generate_from_proposals():
    """
    Reads output/proposals.json and generates designs for all approved items.
    """
    # Use robust path resolution
    proposals_path = paths.get_output_dir() / "proposals.json"
    if not proposals_path.exists():
        print(f"No proposals.json found at {proposals_path}. Run research.py first.")
        return

    with open(proposals_path, "r") as f:
        proposals = json.load(f)

    approved = [p for p in proposals if p.get("approved")]
    if not approved:
        print("No approved designs found in proposals.json. Run select.py first.")
        return

    print(f"Found {len(approved)} approved designs. Starting generation...")
    all_designs = []
    for p in approved:
        title = p["title"]
        # Use niche and design elements to build a rich search prompt
        elements = ", ".join(p["design_elements"])
        constraints = f"minimalist, professional print-on-demand design, {elements}, white background, high resolution"
        
        print(f"\n--- Generating for: {title} ---")
        designs = generate_design_concepts(title, constraints=constraints)
        if designs:
            all_designs.extend(designs)
    
    # Save a unified designs.json for the next step (copywriter)
    if all_designs:
        designs_file = paths.get_output_dir() / "designs.json"
        with open(designs_file, "w") as f:
            json.dump(all_designs, f, indent=4)
        print(f"\n✅ Saved design metadata for {len(all_designs)} images to {designs_file}")

if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser()
    parser.add_argument("--niche", type=str, help="Specific niche to generate for")
    parser.add_argument("--auto", action="store_true", help="Generate all approved items from proposals.json")
    args = parser.parse_args()

    if args.auto:
        generate_from_proposals()
    elif args.niche:
        generate_design_concepts(args.niche)
    else:
        # Default test
        test_niche = "Retro 80s Synthwave Cat on a Skateboard"
        generate_design_concepts(test_niche)
