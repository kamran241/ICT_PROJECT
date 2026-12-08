#!/usr/bin/env bash
# Start the chatbot and the presentation with ONE command:
#
#     bash run.sh
#
#   SmartBot      -> http://localhost:5000
#   Presentation  -> http://localhost:5173
#
# Press Ctrl+C once to stop both.

cd "$(dirname "$0")" # always work from the SmartBot folder

# Where the Python of our virtual environment lives (Windows and Mac/Linux differ)
find_python() {
    if [ -f venv/Scripts/python.exe ]; then
        PYTHON=venv/Scripts/python.exe
    else
        PYTHON=venv/bin/python
    fi
}
find_python

# First run only: create the virtual environment and install the Python packages
if [ ! -f "$PYTHON" ]; then
    echo "First run: installing Python packages, this takes a few minutes..."
    python -m venv venv || python3 -m venv venv
    find_python
    "$PYTHON" -m pip install -r requirements.txt
fi

# First run only: install the presentation's packages
if [ ! -d presentation/node_modules ]; then
    echo "First run: installing presentation packages..."
    (cd presentation && npm install)
fi

# Start both programs in the background
"$PYTHON" app.py &
BOT=$!
(cd presentation && npm run dev -- --port 5173) &
SLIDES=$!

# Stop both programs (and everything they started)
stop_all() {
    echo
    echo "Stopping SmartBot and the presentation..."
    for pid in $BOT $SLIDES; do
        if [ -f "/proc/$pid/winpid" ]; then
            # Windows (Git Bash): close the program and all its child programs
            taskkill //F //T //PID "$(cat "/proc/$pid/winpid")" > /dev/null 2>&1
        else
            # Mac/Linux
            pkill -P "$pid" 2> /dev/null
            kill "$pid" 2> /dev/null
        fi
    done
    exit 0
}
trap stop_all INT TERM # run stop_all when Ctrl+C is pressed

echo
echo "  SmartBot:      http://localhost:5000"
echo "  Presentation:  http://localhost:5173"
echo "  (the chatbot needs a few seconds to load; press Ctrl+C to stop both)"
echo

wait # keep running until Ctrl+C
