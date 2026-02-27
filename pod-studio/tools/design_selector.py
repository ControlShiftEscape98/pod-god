import json
import argparse
import os
import paths

def get_proposals_file():
    return paths.get_output_dir() / "proposals.json"

def list_proposals():
    proposals_file = get_proposals_file()
    if not proposals_file.exists():
        print(f"No proposals found at {proposals_file}. Run research.py first.")
        return
    
    with open(proposals_file, "r") as f:
        proposals = json.load(f)
    
    print("\n" + "="*50)
    print("DESIGN PROPOSALS")
    print("="*50)
    for i, p in enumerate(proposals):
        status = "[x] APPROVED" if p.get("approved") else "[ ] PENDING"
        print(f"{i+1}. {status} | {p['title']} ({p['product_type']})")
        print(f"   Niche: {p['niche']}")
        print(f"   Elements: {', '.join(p['design_elements'])}")
        print("-" * 50)

def approve_proposal(index):
    proposals_file = get_proposals_file()
    if not proposals_file.exists():
        print(f"No proposals found at {proposals_file}.")
        return

    with open(proposals_file, "r") as f:
        proposals = json.load(f)
    
    if 0 <= index < len(proposals):
        proposals[index]["approved"] = True
        with open(proposals_file, "w") as f:
            json.dump(proposals, f, indent=2)
        print(f"\n✅ Approved: {proposals[index]['title']}")
        print(f"This concept is now ready for generation!")
    else:
        print(f"Invalid index {index+1}. Please choose 1-{len(proposals)}")

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="POD Studio Selection Tool")
    parser.add_argument("--list", action="store_true", help="List all proposals")
    parser.add_argument("--approve", type=int, help="Approve a proposal by its index (e.g., 1)")
    args = parser.parse_args()
    
    if args.list:
        list_proposals()
    elif args.approve is not None:
        approve_proposal(args.approve - 1)
    else:
        parser.print_help()
        print("\nPro-tip: Run 'python3 tools/select.py --list' to see options.")
