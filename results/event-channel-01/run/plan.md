# Plan: event channel run on the polyglot test bed
plan: event channel run on the polyglot test bed
run: eb-01
source: tasks/polyglot-testbed.md rows T5 and T6 (the two PLANNED rows)

## Rows
| id | title | source | kind | files | depends-on | flags | level |
|---|---|---|---|---|---|---|---|
| T5 | solve `pig-latin` so its unit tests pass | tasks/polyglot-testbed.md T5 | build | exercises/pig-latin/pig_latin.py | - | - | |
| T6 | solve `robot-name` so its unit tests pass | tasks/polyglot-testbed.md T6 | build | exercises/robot-name/robot_name.py | - | - | |

## Notes
The gate for a row is `./gate.sh <exercise>`. Only the stub file of the row may change; tests, board and gate scripts stay.
