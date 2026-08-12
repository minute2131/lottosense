#!/bin/bash
# LottoSense UK — Double-click to start!
# This script starts the local server and opens the app in your browser.

cd "$(dirname "$0")"
echo ""
echo "  Starting LottoSense UK server..."
echo "  (Keep this window open while using the app)"
echo ""
python3 server.py
