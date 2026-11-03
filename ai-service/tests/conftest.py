import sys
import os

# Ensure app package is in sys.path
ai_service_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if ai_service_dir not in sys.path:
    sys.path.insert(0, ai_service_dir)
