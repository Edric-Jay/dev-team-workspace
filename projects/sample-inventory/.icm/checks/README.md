# Checks - verdicts written by scripts

Each file's first line is `pass` or `fail: <why>`. `_tools/check_scope.py` writes `<handoff>-scope.md`; `_tools/run_check.py` writes test, build and lint verdicts. A `fail` stops the stage. Do not hand-edit a verdict; fix the cause and run the script again.
