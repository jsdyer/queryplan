# Query Plan Lab

A local browser workbench for MySQL and MariaDB `EXPLAIN FORMAT=JSON` plans. Published at https://coolcode.ca/queryplan/.

<!-- coolcode:guide -->
Try the fictional shop. Both paths find 3,000 paid B.C. orders, but one checks 62,000 customer and order rows while the other checks 4,000. Make everyone match both conditions to see why that advantage can disappear. Open the matching plans to inspect the per-customer estimates.
The illustrative Before and After plans open with a completed comparison. Start with the worked MySQL table-scan/index example, then replace the JSON or choose Clear plans. Paste a MySQL or MariaDB JSON execution plan, or open a local JSON file, then choose **Visualize plan**. Add a second plan to compare access types, chosen indexes, row estimates, filtering and reported cost. Select any tree node to inspect the source JSON and any available MariaDB `r_rows` / `r_loops` measurements. The built-in comparison is an explicitly hand-written illustration, not a benchmark. Plans stay in memory in your browser; JSON and CSV downloads are optional. No account, API key or database connection is needed. Supports the traditional `query_block` JSON layout, including EXPLAIN-column exports; text/TREE output and MySQL JSON format version 2 are not supported.
<!-- /coolcode:guide -->

## Model a search without a database

[Open the B.C. shop](https://coolcode.ca/queryplan/?bc=2&paid=3#shop). The toy store has 50,000 customers with 12 orders each. Change the percentage in B.C. and the number paid per customer. Every matching customer has the same number of paid orders. Expect 1,000 customers and 3,000 paid orders for the opening settings.

- A full customer scan and a customer ID lookup for all 12 orders examine 50,000 + 1,000 × 12 rows.
- A region lookup and a customer ID plus status lookup examine 1,000 + 1,000 × 3 rows.
- The two bars share the first total as their scale. These are modelled logical row counts. Index traversal, building and maintaining indexes, caching, physical reads, timing and the optimizer’s actual decision are outside this example.

The inspection link opens hand-written MySQL-style plan fragments for the current settings in a new tab. The original editors and loaded files stay intact. In the orders node, multiply the rows per lookup by the number of matching customers to reproduce the bars. Costs are omitted. Filtering percentages are rounded for display. See the [MySQL EXPLAIN fields](https://dev.mysql.com/doc/refman/8.4/en/explain-output.html). The separate fixed example below the simulation includes a sort and illustrative costs.

Edit presets in `web/shop-model.mjs`. The link carries only B.C. percentage (1–100) and paid orders per customer (0–12). On the worked example subpage the original plan remains prefilled. Nothing runs against a real database.

## Navigate the comparison

**Inspect example** jumps straight to the prefilled tree. Choose a node or a flagged operation to see its evidence, then use **Back to tree** to return to the same node. For a matched table, **View after** and **View before** switch between the two plans at the same table occurrence. **Compare tables** opens the side-by-side changes. Each row links to the available Before and After details, including tables that occur in just one plan. Changing either input hides the old report until you visualize it again.

## Interpretation

- `ALL` is a full table scan; `index` is a full index scan. These can be reasonable choices. Filesort does not imply disk I/O.
- Root optimizer cost is displayed on its own, never added to nested costs. It is not elapsed time and is not comparable across engines, versions, data or settings.
- Estimates and MariaDB runtime `r_` observations have separate labels. `ANALYZE` executes a query; this tool never executes SQL.
- Table comparisons match name plus occurrence order. Review repeated names or reorganized subqueries manually.
- The original JSON remains inspectable, including fields the visualizer does not interpret. A lack of recognized warning flags is not a performance guarantee.
- Each input is limited to 2 MB, 1,000 nodes and a bounded traversal depth.

## Privacy

No pasted plan, SQL or local file is uploaded, stored in browser storage, or retained by the application. Refreshing or clearing the page discards input. CoolCode's independent aggregate visit counter does not receive plan contents. Explicitly downloaded reports contain potentially private schema names and expressions. Source and related-tool links are ordinary external navigations.

## Development

Source lives in `web/`. Build uses Python standard library, works offline and produces untracked `dist/`.

```sh
node --test tests/*.test.mjs
python3 -m unittest discover -s tests -v
python3 scripts/build.py
```

GitHub Actions runs these checks plus `tests/browser_smoke.py` in Chromium and deploys successful main builds to GitHub Pages. There is no scheduled data collection because the application operates only on user-provided plans.

References: [MySQL EXPLAIN output](https://dev.mysql.com/doc/refman/8.4/en/explain-output.html), [MariaDB EXPLAIN FORMAT=JSON](https://mariadb.com/docs/server/reference/sql-statements/administrative-sql-statements/analyze-and-explain-statements/explain-format-json).


## Worked examples and first visit

The illustrative Before and After plans open with a completed comparison. Start with the worked MySQL table-scan/index example, then replace the JSON or choose Clear plans. Examples are identified as captured, illustrative, reference-based or modelled. User input is never published as an example.

- [MySQL EXPLAIN JSON example: table scan and index lookup](https://coolcode.ca/queryplan/mysql-explain-index-comparison/)

The offline build uses Node.js to run the same model as the browser and Python to publish its result table alongside the prefilled workbench. The answer, inputs, source details, canonical URL and links are present in the initial HTML. Each build generates a sitemap from those pages. It does not assign a new source date to an unchanged capture or illustration.

Edit `web/worked-examples.json` to change the explanations and sources or add another supported example. Keep its slug stable. The corresponding calculation and input fields are prepared in `scripts/example_data.mjs`; add a new example kind there when needed. Run the documented model tests, `python3 -m unittest discover -s tests -v`, and `python3 scripts/build.py`, then push to publish. Register a newly published route in the hub’s `use_cases` so it enters the main sitemap and relevant topic guides.
