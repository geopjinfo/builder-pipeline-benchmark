# Harbor agents

`builder_bench.py` is loaded by Harbor as `builder_bench:BuilderBenchClaudeCode` with this folder on `PYTHONPATH`.
It extends Harbor's built-in `claude-code` agent and keeps its run, trajectory and cost reading. It needs Harbor
0.31 or later (`uv tool install harbor`). The commands are in `batches/public-01.LAUNCH.md`.
