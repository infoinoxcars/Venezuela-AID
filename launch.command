#!/bin/bash
# Change directory to the folder where the script is located
cd "$(dirname "$0")"

echo "========================================="
echo "  Starting Alertave Local Server "
echo "========================================="
# Check if port 8000 is already in use
if lsof -i :8000 >/dev/null 2>&1; then
    echo "Notice: A server is already running on port 8000."
    echo "Opening your browser at http://localhost:8000 ..."
    open "http://localhost:8000"
    echo "If the page fails to load, another application may be using port 8000."
    echo "To stop whatever is running on port 8000, run in terminal: kill \$(lsof -ti :8000)"
    read -p "Press [Enter] to exit..."
    exit 0
fi

# Launch browser after a 1-second delay in background so the server has time to start
(sleep 1 && open "http://localhost:8000") &

if command -v python3 &>/dev/null; then
    echo "Using Python 3 to serve files..."
    echo "Server running at http://localhost:8000"
    echo "Press Ctrl+C to stop the server."
    python3 -m http.server 8000
elif command -v npx &>/dev/null; then
    echo "Using http-server via npx..."
    echo "Server running at http://localhost:8000"
    echo "Press Ctrl+C to stop the server."
    npx http-server . -p 8000
elif command -v python &>/dev/null; then
    echo "Using Python to serve files..."
    echo "Server running at http://localhost:8000"
    echo "Press Ctrl+C to stop the server."
    python -m http.server 8000
else
    echo "Error: Could not find Python 3, Python, or Node.js/npx."
    echo "Please install Python or Node.js to run the server."
    read -p "Press [Enter] to exit..."
fi
