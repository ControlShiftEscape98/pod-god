import os
import sys
from pathlib import Path

def get_project_root():
    """
    Returns the root directory of the project.
    In development, this is the folder containing the tools.
    In production (Electron app), this is the app's resource directory.
    """
    # This file is in tools/paths.py
    current_file = Path(__file__).resolve()
    return current_file.parent.parent

def get_output_dir():
    """
    Returns a writable output directory.
    If the project root is writable (development), uses root/output.
    If the project root is read-only (production app bundle), uses ~/Documents/NovaLogicStudio/output.
    """
    root = get_project_root()
    dev_output = root / "output"
    
    # Check if we can write to the project root
    try:
        test_file = root / ".write_test"
        test_file.touch()
        test_file.unlink()
        return dev_output
    except (OSError, IOError):
        # Fallback to User Documents for production
        home = Path.home()
        prod_output = home / "Documents" / "NovaLogicStudio" / "output"
        prod_output.mkdir(parents=True, exist_ok=True)
        return prod_output

def get_config_dir():
    """
    Returns a writable configuration directory.
    If the project root is writable (development), uses root.
    If the project root is read-only (production app bundle), uses ~/Documents/NovaLogicStudio/config.
    """
    root = get_project_root()
    
    # Check if we can write to the project root
    try:
        test_file = root / ".write_test"
        test_file.touch()
        test_file.unlink()
        return root
    except (OSError, IOError):
        # Fallback to User Documents for production
        home = Path.home()
        prod_config = home / "Documents" / "NovaLogicStudio" / "config"
        prod_config.mkdir(parents=True, exist_ok=True)
        return prod_config

def resolve_path(relative_path):
    """
    Resolves a path relative to the writable output directory.
    """
    return get_output_dir() / relative_path

if __name__ == "__main__":
    print(f"Project Root: {get_project_root()}")
    print(f"Output Dir: {get_output_dir()}")
