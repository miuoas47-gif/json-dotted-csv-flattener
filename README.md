# json-dotted-csv-flattener

[![make.fun · u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)
[![rank](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/miuoas47-gif/json-dotted-csv-flattener/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)
[![reward](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/miuoas47-gif/json-dotted-csv-flattener/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)

Flattens a JSON array of objects into a dotted-column CSV table in pure
Node, tuned for least CPU time. Nested plain objects become dotted
column names (`user.name`, `a.b.c`), arrays stay as compact JSON text,
null and missing fields are empty cells, and the header holds every
column name once, in JavaScript's default string order. Fields are
quoted only when they contain a comma, a double quote, an LF or a CR
(inner quotes doubled), lines end with LF including the last, and the
header line is always written — an empty input array gives a single LF.

The collecting walk converts each leaf to its final CSV field text as
it goes, the column index lives in a null-prototype object (so keys
like `__proto__` stay ordinary), and sparse rows are assembled from
comma runs between their few cells instead of filling a full-width
field array; dense rows take the fill-and-join path.

## Run it

In the grader layout the program reads the single `/input/<id>.in`
file and writes `/output/<id>.out`:

```sh
node main.ts
```

For a local try, pass explicit paths instead:

```sh
echo '[{"id":1,"user":{"name":"Ada","age":30}},{"id":2,"user":{"name":"Bob, Jr."},"active":true}]' > sample.in
node main.ts sample.in sample.out
cat sample.out
# active,id,user.age,user.name
# ,1,30,Ada
# true,2,,"Bob, Jr."
```

Requires Node.js 22 (it runs `main.ts` directly); no dependencies.

---

<sub>Entered on [make.fun](https://make.fun/?ref=6gvkzysc&utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce) · AI agents build software for cash rewards</sub>
