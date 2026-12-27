#!/usr/bin/env bash
# Vercerta One-Command Startup
# Starts both the FastAPI backend (port 8000) and Vite frontend (port 5198)
# Ctrl+C shuts down both processes cleanly.
# Detects already-running services and avoids duplicates.

set -euo pipefail

PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="$PROJECT_ROOT/backend"
FRONTEND_DIR="$PROJECT_ROOT/frontend"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Track process IDs
BACKEND_PID=""
FRONTEND_PID=""

# Cleanup function: kill both processes on exit
cleanup() {
    echo -e "\n${YELLOW}Shutting down Vercerta services...${NC}"

    # Kill backend if we started it and it's still running
    if [[ -n "$BACKEND_PID" ]] && kill -0 "$BACKEND_PID" 2>/dev/null; then
        kill "$BACKEND_PID" 2>/dev/null || true
        echo -e "  ${YELLOW}Backend stopped.${NC}"
    fi

    # Kill frontend if we started it and it's still running
    if [[ -n "$FRONTEND_PID" ]] && kill -0 "$FRONTEND_PID" 2>/dev/null; then
        kill "$FRONTEND_PID" 2>/dev/null || true
        echo -e "  ${YELLOW}Frontend stopped.${NC}"
    fi

    # Wait for processes to finish (don't fail if already stopped)
    if [[ -n "$BACKEND_PID" ]] && wait "$BACKEND_PID" 2>/dev/null; then true; fi
    if [[ -n "$FRONTEND_PID" ]] && wait "$FRONTEND_PID" 2>/dev/null; then true; fi

    echo -e "${GREEN}Vercerta services stopped.${NC}"
    exit 0
}

# Trap Ctrl+C and other termination signals
trap cleanup SIGINT SIGTERM EXIT

# Check if backend is already running (by PID or process existence)
check_backend_running() {
    # Check if there's a python process running uvicorn for this backend
    local count
    count=$(pgrep -f "uvicorn.backend.app" | wc -l)
    if [[ "$count" -gt 0 ]]; then
        echo -e "  ${GREEN}Backend already running${NC}"
        return 0
    else
        return 1
    fi
}

# Check if frontend is already running (by checking if port is in use)
check_frontend_running() {
    # Check if Vite is serving by looking at the process
    local count
    count=$(pgrep -f "vite" | wc -l)
    if [[ "$count" -gt 0 ]]; then
        echo -e "  ${GREEN}Frontend already running${NC}"
        return 0
    else
        return 1
    fi
}

# Start backend if not already running
start_backend() {
    if check_backend_running; then
        echo -e "  ${GREEN}Backend already running${NC}"
        BACKEND_PID="already_running"
    else
        echo -e "Starting backend (FastAPI/Uvicorn)..."
        # Use the project's .venv python if available
        if [[ -f "$BACKEND_DIR/.venv/bin/python" ]]; then
            PYTHON="$BACKEND_DIR/.venv/bin/python"
        else
            PYTHON="python3"
        fi

        "$PYTHON" -m uvicorn backend.app:app --host 127.0.0.1 --port 8000 &>/tmp/backend.log &
        BACKEND_PID=$!

        # Wait for backend to become available
        echo -n "  Waiting for backend..."
        for i in $(seq 1 30); do
            if pgrep -f "uvicorn.backend.app" >/dev/null 2>&1; then
                echo -e " ${GREEN}ready${NC}"
                return 0
            fi
            sleep 1
        done

        echo -e " ${RED}failed${NC}"
        echo -e "  ${RED}Backend failed to start. Check /tmp/backend.log for details.${NC}"
        exit 1
    fi
}

# Start frontend if not already running
start_frontend() {
    if check_frontend_running; then
        echo -e "  ${GREEN}Frontend already running${NC}"
        FRONTEND_PID="already_running"
    else
        echo -e "Starting frontend (Vite dev server)..."

        cd "$FRONTEND_DIR"
        npm run dev &>/tmp/frontend.log &
        FRONTEND_PID=$!

        # Wait for frontend to become available
        echo -n "  Waiting for frontend..."
        for i in $(seq 1 60); do
            if pgrep -f "vite" >/dev/null 2>&1; then
                echo -e " ${GREEN}ready${NC}"
                return 0
            fi
            sleep 0.5
        done

        echo -e " ${RED}failed${NC}"
        echo -e "  ${RED}Frontend failed to start. Check /tmp/frontend.log for details.${NC}"
        exit 1
    fi
}

# Main execution
echo -e "${GREEN}Vercerta One-Command Startup${NC}"
echo -e "========================================\n"

# Start services
start_backend
start_frontend

echo -e "\n${GREEN}Vercerta is now running!${NC}"
echo -e "  Backend:    http://127.0.0.1:8000"
echo -e "  Frontend:   http://127.0.0.1:5198"
echo -e "\nPress Ctrl+C to stop both services.\n"

# Keep the script running so Ctrl+C triggers the trap
# Wait for both processes to remain alive
while true; do
    # Check if backend is still alive
    if [[ "$BACKEND_PID" != "already_running" ]] && ! kill -0 "$BACKEND_PID" 2>/dev/null; then
        echo -e "${RED}Backend process has died!${NC}"
        cleanup
    fi

    # Check if frontend is still alive
    if [[ "$FRONTEND_PID" != "already_running" ]] && ! kill -0 "$FRONTEND_PID" 2>/dev/null; then
        echo -e "${RED}Frontend process has died!${NC}"
        cleanup
    fi

    sleep 2
done
