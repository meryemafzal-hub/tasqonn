#!/bin/bash
set -e

echo "============================================================"
echo "  Starting TasqOn Setup & Launch"
echo "============================================================"
echo ""

# Auto-restore .env files if missing
if [ ! -f backend/.env ] && [ -f backend/env.txt ]; then
    cp backend/env.txt backend/.env
fi

if [ ! -f frontend/.env.local ] && [ -f frontend/env.txt ]; then
    cp frontend/env.txt frontend/.env.local
fi

echo "[1/2] Setting up Backend..."
cd backend
npm install
npx prisma generate
npm run dev &
BACKEND_PID=$!
cd ..

echo ""
echo "[2/2] Setting up Frontend..."
cd frontend
npm install
npm run dev &
FRONTEND_PID=$!
cd ..

echo ""
echo "============================================================"
echo "  Both Servers are Launching!"
echo "  Frontend: http://localhost:3000"
echo "  Backend:  http://localhost:5001"
echo "============================================================"

trap "kill $BACKEND_PID $FRONTEND_PID 2>/dev/null; exit" SIGINT SIGTERM
wait
