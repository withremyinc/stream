/**
 * Build script: generates the docs site (guide, API reference, agent skill).
 * Run via: node scripts/build-docs.mjs
 */

import { mkdirSync, readFileSync, writeFileSync } from "fs";
import { createHighlighter } from "shiki";

const PACKAGE_VERSION = JSON.parse(readFileSync("package.json", "utf8")).version;

// Syntax colors drawn from the Remy atomic kit ramps (remy-ts packages/theme).
const remyLight = {
  name: "remy-light",
  type: "light",
  colors: { "editor.background": "#ffffff", "editor.foreground": "#1e1b1c" },
  tokenColors: [
    { scope: ["comment", "punctuation.definition.comment"], settings: { foreground: "#8c8884", fontStyle: "italic" } },
    { scope: ["keyword", "storage", "storage.type", "storage.modifier", "keyword.operator.new", "keyword.operator.expression"], settings: { foreground: "#87288a" } },
    { scope: ["string", "string.template", "punctuation.definition.string"], settings: { foreground: "#547000" } },
    { scope: ["constant.numeric", "constant.language", "constant.character.escape"], settings: { foreground: "#196784" } },
    { scope: ["entity.name.function", "support.function", "meta.function-call entity.name.function"], settings: { foreground: "#8f6600" } },
    { scope: ["entity.name.type", "support.type", "support.class", "entity.other.inherited-class", "meta.type.parameters entity.name.type"], settings: { foreground: "#007d75" } },
    { scope: ["variable.parameter", "string.unquoted.argument"], settings: { foreground: "#1e1b1c" } },
    { scope: ["keyword.operator", "punctuation", "meta.brace"], settings: { foreground: "#74706d" } },
  ],
};

const highlighter = await createHighlighter({
  themes: [remyLight],
  langs: ["typescript", "tsx", "bash"],
});

function highlight(code, lang = "typescript") {
  return highlighter.codeToHtml(code, { lang, theme: "remy-light" });
}

// Wraps occurrences of known type names in shiki-rendered HTML with anchor links
// pointing at their #type-Foo entries in the sidebar. Operates on text nodes only
// (the segment between `>` and `<`), so it won't disturb tag attributes.
function linkifyTypes(html, linkableTypes) {
  return html.replace(/>([^<>]+)</g, (_match, text) => {
    const replaced = text.replace(/[A-Za-z_][A-Za-z0-9_]*/g, (name) => {
      if (linkableTypes.has(name)) {
        return `<a class="type-link" href="#type-${name}">${name}</a>`;
      }
      return name;
    });
    return `>${replaced}<`;
  });
}

// ─── API Definitions ────────────────────────────────────────────────────────

const categories = [
  {
    id: "sources",
    title: "Sources",
    subtitle: "Create ReadableStreams from data",
    apis: [
      {
        name: "arrayStream",
        signature: "arrayStream<T>(array: T[]): ReadableStream<T>",
        description: "Create a ReadableStream from an array of items.",
        marble: {
          type: "source",
          output: [
            { value: "1", color: "orange", x: 15 },
            { value: "2", color: "blue", x: 40 },
            { value: "3", color: "green", x: 65 },
          ],
        },
        example: `import { arrayStream, collect } from "@withremyinc/stream";

const stream = arrayStream([1, 2, 3]);
const result = await collect(stream);
// [1, 2, 3]`,
      },
    ],
  },
  {
    id: "transforms",
    title: "Transforms",
    subtitle: "TransformStreams that process chunks",
    apis: [
      {
        name: "map",
        signature:
          "map<T, U>(mapper: (chunk: T, index: number) => U | Promise<U>): TransformStream<T, U>",
        description:
          "Applies a synchronous or asynchronous mapper to each chunk.",
        marble: {
          type: "transform",
          input: [
            { value: "1", color: "orange", x: 15 },
            { value: "2", color: "blue", x: 40 },
            { value: "3", color: "orange", x: 65 },
          ],
          label: "map(x => x * 10)",
          output: [
            { value: "10", color: "orange", x: 15 },
            { value: "20", color: "blue", x: 40 },
            { value: "30", color: "orange", x: 65 },
          ],
        },
        example: `import { arrayStream, collect, map } from "@withremyinc/stream";

const result = await collect(
  arrayStream([1, 2, 3]).pipeThrough(map(x => x * 10))
);
// [10, 20, 30]`,
      },
      {
        name: "filter",
        signature:
          "filter<T>(predicate: (chunk: T, index: number) => boolean | Promise<boolean>): TransformStream<T, T>",
        description:
          "Filters chunks based on a synchronous or asynchronous predicate.",
        marble: {
          type: "transform",
          input: [
            { value: "1", color: "orange", x: 10 },
            { value: "2", color: "blue", x: 30 },
            { value: "3", color: "orange", x: 50 },
            { value: "4", color: "green", x: 70 },
          ],
          label: "filter(x => x % 2 === 0)",
          output: [
            { value: "2", color: "blue", x: 30 },
            { value: "4", color: "green", x: 70 },
          ],
        },
        example: `import { arrayStream, collect, filter } from "@withremyinc/stream";

const result = await collect(
  arrayStream([1, 2, 3, 4]).pipeThrough(filter(x => x % 2 === 0))
);
// [2, 4]`,
      },
      {
        name: "filterMap",
        signature:
          "filterMap<T, U>(mapper: (chunk: T, index: number) => U | null | undefined | Promise<U | null | undefined>): TransformStream<T, NonNullable<U>>",
        description:
          "Maps each chunk to a value and drops only nullish results.",
        marble: {
          type: "transform",
          input: [
            { value: "1", color: "orange", x: 10 },
            { value: "2", color: "blue", x: 30 },
            { value: "3", color: "orange", x: 50 },
            { value: "4", color: "green", x: 70 },
          ],
          label: "filterMap(x => x > 2 ? x * 10 : null)",
          output: [
            { value: "30", color: "orange", x: 50 },
            { value: "40", color: "green", x: 70 },
          ],
        },
        example: `import { arrayStream, collect, filterMap } from "@withremyinc/stream";

const result = await collect(
  arrayStream([1, 2, 3, 4]).pipeThrough(filterMap(x => x > 2 ? x * 10 : null))
);
// [30, 40]`,
      },
      {
        name: "flatMap",
        signature:
          "flatMap<T, U>(mapper: (chunk: T, index: number) => Iterable<U> | AsyncIterable<U> | U | Promise<…>): TransformStream<T, U>",
        description: "Maps each chunk to an (async) iterable then flattens.",
        marble: {
          type: "transform",
          input: [
            { value: "1", color: "orange", x: 15 },
            { value: "2", color: "blue", x: 55 },
          ],
          label: "flatMap(x => [x, x * 10])",
          output: [
            { value: "1", color: "orange", x: 10 },
            { value: "10", color: "orange", x: 30 },
            { value: "2", color: "blue", x: 50 },
            { value: "20", color: "blue", x: 70 },
          ],
        },
        example: `import { arrayStream, collect, flatMap } from "@withremyinc/stream";

const result = await collect(
  arrayStream([1, 2]).pipeThrough(flatMap(x => [x, x * 10]))
);
// [1, 10, 2, 20]`,
      },
      {
        name: "scan",
        signature:
          "scan<T, U>(reducer: (acc: U, chunk: T, index: number) => U | Promise<U>, initialValue: U): TransformStream<T, U>",
        description:
          "Accumulates chunks and emits each intermediate accumulator value (rolling reduce).",
        marble: {
          type: "transform",
          input: [
            { value: "1", color: "orange", x: 15 },
            { value: "3", color: "blue", x: 45 },
            { value: "5", color: "orange", x: 75 },
          ],
          label: "scan((acc, curr) => acc + curr, 0)",
          output: [
            { value: "1", color: "orange", x: 15 },
            { value: "4", color: "green", x: 45 },
            { value: "9", color: "orange", x: 75 },
          ],
        },
        example: `import { arrayStream, collect, scan } from "@withremyinc/stream";

const result = await collect(
  arrayStream([1, 3, 5]).pipeThrough(scan((acc, x) => acc + x, 0))
);
// [1, 4, 9]`,
      },
      {
        name: "reduce",
        signature:
          "reduce<T, U>(reducer: (acc: U, chunk: T, index: number) => U | Promise<U>, initialValue: U): TransformStream<T, U>",
        description:
          "Accumulates chunks into a single result, emitting it on completion.",
        marble: {
          type: "transform",
          input: [
            { value: "1", color: "orange", x: 15 },
            { value: "3", color: "blue", x: 45 },
            { value: "5", color: "orange", x: 75 },
          ],
          label: "reduce((acc, curr) => acc + curr, 0)",
          output: [{ value: "9", color: "green", x: 75, flush: true }],
        },
        example: `import { arrayStream, collectFirst, reduce } from "@withremyinc/stream";

const result = await collectFirst(
  arrayStream([1, 3, 5]).pipeThrough(reduce((acc, x) => acc + x, 0))
);
// 9`,
      },
      {
        name: "take",
        signature: "take<T>(limit?: number): TransformStream<T, T>",
        description: "Emits up to limit chunks then closes the stream.",
        marble: {
          type: "transform",
          input: [
            { value: "1", color: "orange", x: 10 },
            { value: "2", color: "blue", x: 30 },
            { value: "3", color: "orange", x: 50 },
            { value: "4", color: "green", x: 70 },
          ],
          label: "take(2)",
          output: [
            { value: "1", color: "orange", x: 10 },
            { value: "2", color: "blue", x: 30 },
          ],
          earlyClose: true,
        },
        example: `import { arrayStream, collect, take } from "@withremyinc/stream";

const result = await collect(
  arrayStream([1, 2, 3, 4]).pipeThrough(take(2))
);
// [1, 2]`,
      },
      {
        name: "takeLast",
        signature: "takeLast<T>(count?: number): TransformStream<T, T>",
        description:
          "Buffers the last count chunks and emits them on completion.",
        marble: {
          type: "transform",
          input: [
            { value: "1", color: "orange", x: 10 },
            { value: "2", color: "blue", x: 30 },
            { value: "3", color: "orange", x: 50 },
            { value: "4", color: "green", x: 70 },
          ],
          label: "takeLast(2)",
          output: [
            { value: "3", color: "orange", x: 50, flush: true },
            { value: "4", color: "green", x: 70, flush: true },
          ],
        },
        example: `import { arrayStream, collect, takeLast } from "@withremyinc/stream";

const result = await collect(
  arrayStream([1, 2, 3, 4]).pipeThrough(takeLast(2))
);
// [3, 4]`,
      },
      {
        name: "drop",
        signature: "drop<T>(limit: number): TransformStream<T, T>",
        description: "Skips the first limit chunks, then emits the rest.",
        marble: {
          type: "transform",
          input: [
            { value: "1", color: "orange", x: 10 },
            { value: "2", color: "blue", x: 30 },
            { value: "3", color: "orange", x: 50 },
            { value: "4", color: "green", x: 70 },
          ],
          label: "drop(2)",
          output: [
            { value: "3", color: "orange", x: 50 },
            { value: "4", color: "green", x: 70 },
          ],
        },
        example: `import { arrayStream, collect, drop } from "@withremyinc/stream";

const result = await collect(
  arrayStream([1, 2, 3, 4]).pipeThrough(drop(2))
);
// [3, 4]`,
      },
      {
        name: "forEach",
        signature:
          "forEach<T>(fn: (chunk: T, index: number) => void | Promise<void>): TransformStream<T, T>",
        description:
          "Executes a side-effect function for each chunk, re-emitting the chunk unchanged.",
        marble: {
          type: "transform",
          input: [
            { value: "1", color: "orange", x: 15 },
            { value: "2", color: "blue", x: 45 },
            { value: "3", color: "orange", x: 75 },
          ],
          label: "forEach(x => console.log(x))",
          output: [
            { value: "1", color: "orange", x: 15 },
            { value: "2", color: "blue", x: 45 },
            { value: "3", color: "orange", x: 75 },
          ],
        },
        example: `import { arrayStream, collect, forEach } from "@withremyinc/stream";

const result = await collect(
  arrayStream([1, 2, 3]).pipeThrough(forEach(x => console.log(x)))
);
// logs: 1, 2, 3  →  result: [1, 2, 3]`,
      },
      {
        name: "some",
        signature:
          "some<T>(predicate: (chunk: T, index: number) => boolean | Promise<boolean>): TransformStream<T, boolean>",
        description:
          "Emits true if any chunk satisfies predicate, else false.",
        marble: {
          type: "transform",
          input: [
            { value: "1", color: "orange", x: 15 },
            { value: "4", color: "green", x: 45 },
            { value: "2", color: "blue", x: 75 },
          ],
          label: "some(x => x > 3)",
          output: [{ value: "true", color: "green", x: 45 }],
          earlyClose: true,
        },
        example: `import { arrayStream, collectFirst, some } from "@withremyinc/stream";

const result = await collectFirst(
  arrayStream([1, 4, 2]).pipeThrough(some(x => x > 3))
);
// true`,
      },
      {
        name: "every",
        signature:
          "every<T>(predicate: (chunk: T, index: number) => boolean | Promise<boolean>): TransformStream<T, boolean>",
        description:
          "Emits false if any chunk fails predicate, else true.",
        marble: {
          type: "transform",
          input: [
            { value: "2", color: "blue", x: 15 },
            { value: "4", color: "green", x: 45 },
            { value: "1", color: "orange", x: 75 },
          ],
          label: "every(x => x > 1)",
          output: [{ value: "false", color: "red", x: 75 }],
        },
        example: `import { arrayStream, collectFirst, every } from "@withremyinc/stream";

const result = await collectFirst(
  arrayStream([2, 4, 1]).pipeThrough(every(x => x > 1))
);
// false`,
      },
      {
        name: "find",
        signature:
          "find<T>(predicate: (chunk: T, index: number) => boolean | Promise<boolean>): TransformStream<T, T | undefined>",
        description:
          "Finds the first chunk satisfying a predicate, emits it or undefined.",
        marble: {
          type: "transform",
          input: [
            { value: "1", color: "orange", x: 15 },
            { value: "4", color: "green", x: 45 },
            { value: "2", color: "blue", x: 75 },
          ],
          label: "find(x => x > 3)",
          output: [{ value: "4", color: "green", x: 45 }],
          earlyClose: true,
        },
        example: `import { arrayStream, collectFirst, find } from "@withremyinc/stream";

const result = await collectFirst(
  arrayStream([1, 4, 2]).pipeThrough(find(x => x > 3))
);
// 4`,
      },
      {
        name: "toArray",
        signature: "toArray<T>(): TransformStream<T, T[]>",
        description:
          "Collects all chunks into an array and emits it on completion.",
        marble: {
          type: "transform",
          input: [
            { value: "1", color: "orange", x: 15 },
            { value: "2", color: "blue", x: 45 },
            { value: "3", color: "orange", x: 75 },
          ],
          label: "toArray()",
          output: [{ value: "[1,2,3]", color: "green", x: 75, flush: true }],
        },
        example: `import { arrayStream, collectFirst, toArray } from "@withremyinc/stream";

const result = await collectFirst(
  arrayStream([1, 2, 3]).pipeThrough(toArray())
);
// [1, 2, 3]`,
      },
      {
        name: "toString",
        signature: "toString(): TransformStream<string, string>",
        description:
          "Concatenates string chunks into one string, emits on completion.",
        marble: {
          type: "transform",
          input: [
            { value: "he", color: "orange", x: 10 },
            { value: "ll", color: "blue", x: 40 },
            { value: "o", color: "orange", x: 70 },
          ],
          label: "toString()",
          output: [
            { value: "hello", color: "green", x: 70, flush: true },
          ],
        },
        example: `import { arrayStream, collectFirst, toString } from "@withremyinc/stream";

const result = await collectFirst(
  arrayStream(["he", "ll", "o"]).pipeThrough(toString())
);
// "hello"`,
      },
      {
        name: "extractDelimiter",
        signature:
          "extractDelimiter(options?: ExtractDelimiterOptions): TransformStream<string, string>",
        description:
          "Extracts the body of the first matching fenced block (e.g. markdown code fences) as a string stream. Opening and closing fence lines are removed.",
        marble: {
          type: "transform",
          input: [
            { value: "```", color: "muted", x: 8 },
            { value: "{…}", color: "blue", x: 35 },
            { value: "```", color: "muted", x: 62 },
          ],
          label: "extractDelimiter()",
          output: [{ value: "{…}", color: "blue", x: 35 }],
        },
        example: `import { arrayStream, collectToString, extractDelimiter } from "@withremyinc/stream";

const md = \`Here is some JSON:
\\\`\\\`\\\`json
{"name": "stream"}
\\\`\\\`\\\`
\`;
const result = await collectToString(
  arrayStream([md]).pipeThrough(extractDelimiter({ allowLanguages: ["json"] }))
);
// '{"name": "stream"}\\n'`,
      },
      {
        name: "extractFrontmatter",
        signature:
          "extractFrontmatter(options?: ExtractFrontmatterOptions): TransformStream<string, FrontmatterExtractOutput>",
        description:
          "Splits a Markdown-style frontmatter header from the body that follows it. Emits onFrontmatter as soon as the closing delimiter line is complete, then forwards body text as onBody deltas without buffering the whole body. Delimiters are recognized only as complete lines and may be split across any number of chunks; end of input counts as a line boundary, so a closing delimiter in the final bytes needs no trailing newline. The header arrives as raw text — parse it however you like, so no YAML dependency is implied.",
        marble: {
          type: "parser",
          input: [
            { value: "---", color: "muted", x: 5 },
            { value: "k: v", color: "blue", x: 28 },
            { value: "---", color: "muted", x: 51 },
            { value: "hi", color: "green", x: 74 },
          ],
          label: "extractFrontmatter()",
          events: ['onFrontmatter "k: v"', 'onBody "hi"'],
        },
        example: `import { arrayStream, collect, extractFrontmatter } from "@withremyinc/stream";

const events = await collect(
  arrayStream(["---\\nbehav", "ior: reply\\n---\\nHel", "lo"]).pipeThrough(
    extractFrontmatter()
  )
);
// [
//   { type: "onFrontmatter", raw: "behavior: reply" },
//   { type: "onBody", value: "Hel" },
//   { type: "onBody", value: "lo" },
// ]

// Parse the header however you like:
for (const event of events) {
  if (event.type === "onFrontmatter") meta = YAML.parse(event.raw);
}`,
      },
      {
        name: "tee",
        signature:
          "tee<T0, T1>(callback: (branch1: ReadableStream<T0>, branch2: ReadableStream<T0>) => ReadableStream<T1>): TransformStream<T0, T1>",
        description:
          "Duplicates the stream into two branches, processes them with a callback, and emits the results.",
        marble: {
          type: "tee",
          input: [
            { value: "1", color: "orange", x: 15 },
            { value: "2", color: "blue", x: 45 },
            { value: "3", color: "orange", x: 75 },
          ],
          label: "tee((a, b) => merge([a, b]))",
          output: [
            { value: "1", color: "orange", x: 10 },
            { value: "1", color: "orange", x: 25 },
            { value: "2", color: "blue", x: 40 },
            { value: "2", color: "blue", x: 55 },
            { value: "3", color: "orange", x: 70 },
            { value: "3", color: "orange", x: 85 },
          ],
        },
        example: `import { arrayStream, collect, tee, merge } from "@withremyinc/stream";

const result = await collect(
  arrayStream([1, 2, 3]).pipeThrough(
    tee((a, b) => merge([a, b]))
  )
);
// [1, 1, 2, 2, 3, 3] (order may vary)`,
      },
    ],
  },
  {
    id: "combinators",
    title: "Combinators",
    subtitle: "Merge and compose streams",
    apis: [
      {
        name: "merge",
        signature:
          "merge<T>(streams: ReadableStream<T>[]): ReadableStream<T>",
        description:
          "Merges multiple ReadableStreams as chunks arrive. Sources are pulled on downstream demand, and pending reads are raced so an idle source does not block ready sources.",
        marble: {
          type: "merge",
          inputs: [
            [
              { value: "a", color: "orange", x: 10 },
              { value: "b", color: "orange", x: 50 },
            ],
            [
              { value: "1", color: "blue", x: 25 },
              { value: "2", color: "blue", x: 70 },
            ],
          ],
          output: [
            { value: "a", color: "orange", x: 10 },
            { value: "1", color: "blue", x: 25 },
            { value: "b", color: "orange", x: 50 },
            { value: "2", color: "blue", x: 70 },
          ],
        },
        example: `import { arrayStream, collect, merge } from "@withremyinc/stream";

const result = await collect(
  merge([arrayStream(["a", "b"]), arrayStream(["1", "2"])])
);
// ["a", "b", "1", "2"] (order may vary)`,
      },
      {
        name: "mergeKeyed",
        signature:
          'mergeKeyed<V>(streamsObj: { [K in keyof V]: ReadableStream<V[K]> }): ReadableStream<Partial<V>>',
        description:
          "Merges an object of ReadableStreams into keyed chunks while preserving downstream backpressure.",
        marble: {
          type: "merge",
          inputs: [
            [
              { value: "a:1", color: "orange", x: 10 },
              { value: "a:2", color: "orange", x: 55 },
            ],
            [
              { value: "b:x", color: "blue", x: 30 },
              { value: "b:y", color: "blue", x: 75 },
            ],
          ],
          output: [
            { value: "{a:1}", color: "orange", x: 10 },
            { value: "{b:x}", color: "blue", x: 30 },
            { value: "{a:2}", color: "orange", x: 55 },
            { value: "{b:y}", color: "blue", x: 75 },
          ],
        },
        example: `import { arrayStream, collect, mergeKeyed } from "@withremyinc/stream";

const result = await collect(
  mergeKeyed({
    letters: arrayStream(["a", "b"]),
    numbers: arrayStream([1, 2]),
  })
);
// [{ letters: "a" }, { numbers: 1 }, …]`,
      },
      {
        name: "concat",
        signature:
          "concat<T>(streams: ReadableStream<T>[]): ReadableStream<T>",
        description:
          "Concatenates multiple ReadableStreams into a single stream, in order.",
        marble: {
          type: "merge",
          inputs: [
            [
              { value: "a", color: "orange", x: 10 },
              { value: "b", color: "orange", x: 30 },
            ],
            [
              { value: "1", color: "blue", x: 55 },
              { value: "2", color: "blue", x: 75 },
            ],
          ],
          output: [
            { value: "a", color: "orange", x: 10 },
            { value: "b", color: "orange", x: 30 },
            { value: "1", color: "blue", x: 55 },
            { value: "2", color: "blue", x: 75 },
          ],
        },
        example: `import { arrayStream, collect, concat } from "@withremyinc/stream";

const result = await collect(
  concat([arrayStream(["a", "b"]), arrayStream(["1", "2"])])
);
// ["a", "b", "1", "2"]`,
      },
      {
        name: "pipeThrough",
        signature:
          "pipeThrough<In, Out>(...streams: TransformStream[]): TransformStream<In, Out>",
        description:
          "Composes TransformStreams with native piping so backpressure, cancellation, and thrown errors propagate through the full pipeline.",
        marble: {
          type: "transform",
          input: [
            { value: "hi", color: "orange", x: 15 },
            { value: "ok", color: "blue", x: 55 },
          ],
          label: "pipeThrough(upper, bracket)",
          output: [
            { value: "[HI]", color: "orange", x: 15 },
            { value: "[OK]", color: "blue", x: 55 },
          ],
        },
        example: `import { pipeThrough, map } from "@withremyinc/stream";

const upper = map(s => s.toUpperCase());
const bracket = map(s => \`[\${s}]\`);
const composed = pipeThrough(upper, bracket);`,
      },
    ],
  },
  {
    id: "collectors",
    title: "Collectors",
    subtitle: "Consume streams into values",
    apis: [
      {
        name: "collect",
        signature: "collect<T>(stream: ReadableStream<T>): Promise<T[]>",
        description:
          "Consumes a ReadableStream and returns an array of all chunks.",
        marble: {
          type: "collect",
          input: [
            { value: "1", color: "orange", x: 15 },
            { value: "2", color: "blue", x: 45 },
            { value: "3", color: "orange", x: 75 },
          ],
          result: "[1, 2, 3]",
        },
        example: `import { arrayStream, collect } from "@withremyinc/stream";

const result = await collect(arrayStream([1, 2, 3]));
// [1, 2, 3]`,
      },
      {
        name: "collectToString",
        signature:
          "collectToString(stream: ReadableStream<string>): Promise<string>",
        description:
          "Consumes a ReadableStream of strings and concatenates them.",
        marble: {
          type: "collect",
          input: [
            { value: "he", color: "orange", x: 15 },
            { value: "ll", color: "blue", x: 45 },
            { value: "o", color: "orange", x: 75 },
          ],
          result: "hello",
        },
        example: `import { arrayStream, collectToString } from "@withremyinc/stream";

const result = await collectToString(arrayStream(["he", "ll", "o"]));
// "hello"`,
      },
      {
        name: "collectFirst",
        signature:
          "collectFirst<T>(stream: ReadableStream<T>): Promise<T | undefined>",
        description: "Retrieves the first chunk from a ReadableStream.",
        marble: {
          type: "collect",
          input: [
            { value: "1", color: "green", x: 15 },
            { value: "2", color: "muted", x: 45 },
            { value: "3", color: "muted", x: 75 },
          ],
          result: "1",
        },
        example: `import { arrayStream, collectFirst } from "@withremyinc/stream";

const result = await collectFirst(arrayStream([1, 2, 3]));
// 1`,
      },
      {
        name: "collectLast",
        signature:
          "collectLast<T>(stream: ReadableStream<T>): Promise<T | undefined>",
        description: "Retrieves the last chunk from a ReadableStream.",
        marble: {
          type: "collect",
          input: [
            { value: "1", color: "muted", x: 15 },
            { value: "2", color: "muted", x: 45 },
            { value: "3", color: "green", x: 75 },
          ],
          result: "3",
        },
        example: `import { arrayStream, collectLast } from "@withremyinc/stream";

const result = await collectLast(arrayStream([1, 2, 3]));
// 3`,
      },
    ],
  },
  {
    id: "parsers",
    title: "Parsers",
    subtitle: "Streaming JSON & XML parsing",
    apis: [
      {
        name: "parseJSON",
        signature:
          "parseJSON(options?: JSONParserOptions): TransformStream<string, JSONParserOutput>",
        description:
          "Streaming JSON/JSONC parser. Emits SAX-style events (onObjectBegin, onObjectEnd, onArrayBegin, onArrayEnd, onLiteralValue, onObjectProperty, onError) with full JSONPath tracking. Pass `{ emitPartialStrings: true }` to also emit onPartialLiteralValue events for open strings at chunk boundaries (useful for LLM token streams).",
        marble: {
          type: "parser",
          input: [
            { value: "{", color: "orange", x: 5 },
            { value: "na", color: "blue", x: 22 },
            { value: "me", color: "blue", x: 39 },
            { value: ":", color: "muted", x: 52 },
            { value: "s", color: "green", x: 69 },
            { value: "}", color: "orange", x: 86 },
          ],
          label: "parseJSON()",
          events: [
            "onObjectBegin",
            'onObjectProperty "name"',
            'onLiteralValue "s"',
            "onObjectEnd",
          ],
        },
        example: `import { arrayStream, collect, parseJSON } from "@withremyinc/stream";

const events = await collect(
  arrayStream(['{"na', 'me":"', 'stream"}']).pipeThrough(parseJSON())
);
// [
//   { type: "onObjectBegin", path: [] },
//   { type: "onObjectProperty", name: "name", path: [] },
//   { type: "onLiteralValue", value: "stream", path: ["name"] },
//   { type: "onObjectEnd", path: [] },
// ]`,
      },
      {
        name: "jsonToJSObject",
        signature:
          "jsonToJSObject(): TransformStream<JSONParserOutput, any>",
        description:
          "Folds a stream of JSONParserOutput events back into a JavaScript value, emitting the value reconstructed so far every time it changes — including the partial strings from `parseJSON({ emitPartialStrings: true })`. Add `takeLast(1)` for just the completed document. Every emission is the same live accumulator rather than a copy, which is what makes emitting on every event free; copy anything you retain and treat emitted values as read-only.",
        marble: {
          type: "parser",
          input: [
            { value: "{…", color: "orange", x: 5 },
            { value: "prop", color: "blue", x: 28 },
            { value: "val", color: "green", x: 51 },
            { value: "…}", color: "orange", x: 74 },
          ],
          label: "jsonToJSObject()",
          events: ["→ {}", '→ {name: "str"}', '→ {name: "stream"}'],
        },
        example: `import { arrayStream, collect, collectLast, jsonToJSObject, map, parseJSON } from "@withremyinc/stream";

// Every change, as it arrives.
const snapshots = await collect(
  arrayStream(['{"name":"str', 'eam"}'])
    .pipeThrough(parseJSON({ emitPartialStrings: true }))
    .pipeThrough(jsonToJSObject())
    .pipeThrough(map((value) => structuredClone(value)))
);
// [{}, { name: "str" }, { name: "stream" }]

// Just the completed document.
const result = await collectLast(
  arrayStream(['{"name":"stream"}'])
    .pipeThrough(parseJSON())
    .pipeThrough(jsonToJSObject())
);
// { name: "stream" }`,
      },
      {
        name: "parseXML",
        signature:
          "parseXML(options?: XMLParserOptions): TransformStream<string, XMLParserOutput>",
        description:
          "Tolerant streaming XML parser. Emits SAX-style events (onDocumentBegin, onElementBegin, onAttribute, onText, onElementEnd, onComment, onProcessingInstruction, onCDATA, onDocumentEnd, onError).",
        marble: {
          type: "parser",
          input: [
            { value: "<r", color: "orange", x: 5 },
            { value: "oo", color: "orange", x: 22 },
            { value: "t>", color: "orange", x: 39 },
            { value: "hi", color: "green", x: 56 },
            { value: "</", color: "orange", x: 73 },
            { value: ">", color: "orange", x: 90 },
          ],
          label: "parseXML()",
          events: [
            'onElementBegin "root"',
            'onText "hi"',
            'onElementEnd "root"',
          ],
        },
        example: `import { arrayStream, collect, parseXML } from "@withremyinc/stream";

const events = await collect(
  arrayStream(["<root>", "hello", "</root>"]).pipeThrough(parseXML())
);`,
      },
      {
        name: "extractXML",
        signature:
          "extractXML(options: XMLExtractOptions): TransformStream<string, XMLExtractOutput>",
        description:
          "Extracts a flat stream of allowlisted XML tags from mixed text. Nested markup inside allowed tags is surfaced as a single onText payload.",
        marble: {
          type: "parser",
          input: [
            { value: "Hi", color: "muted", x: 5 },
            { value: "<a>", color: "orange", x: 28 },
            { value: "ok", color: "green", x: 51 },
            { value: "</a>", color: "orange", x: 74 },
          ],
          label: 'extractXML({ allowTags: ["a"] })',
          events: [
            'onElementBegin "a"',
            'onText "ok"',
            'onElementEnd "a"',
          ],
        },
        example: `import { arrayStream, collect, extractXML } from "@withremyinc/stream";

const events = await collect(
  arrayStream(["Hello <code>world</code>"])
    .pipeThrough(extractXML({ allowTags: ["code"] }))
);`,
      },
    ],
  },
];

// ─── Types ──────────────────────────────────────────────────────────────────

const typeDefinitions = [
  {
    name: "JSONParserOutput",
    definition: `type JSONParserOutput =
  | { type: "onObjectBegin"; path: JSONPath }
  | { type: "onObjectProperty"; name: string | number; path: JSONPath }
  | { type: "onObjectEnd"; path: JSONPath }
  | { type: "onArrayBegin"; path: JSONPath }
  | { type: "onArrayEnd"; path: JSONPath }
  | { type: "onLiteralValue"; value: any; path: JSONPath }
  | { type: "onPartialLiteralValue"; value: string; path: JSONPath }
  | { type: "onError"; error: ParseErrorCode }`,
  },
  {
    name: "JSONParserOptions",
    definition: `type JSONParserOptions = {
  /** Emit onPartialLiteralValue events for unterminated string literals at chunk boundaries. */
  emitPartialStrings?: boolean;
}`,
  },
  {
    name: "JSONPath",
    definition: `type Segment = string | number;
type JSONPath = Segment[];`,
  },
  {
    name: "XMLParserOutput",
    definition: `type XMLParserOutput =
  | { type: "onDocumentBegin" }
  | { type: "onDocumentEnd" }
  | { type: "onElementBegin"; name: string; attributes: XMLAttribute[] }
  | { type: "onElementEnd"; name: string }
  | { type: "onText"; text: string }
  | { type: "onComment"; text: string }
  | { type: "onProcessingInstruction"; name: string; body: string }
  | { type: "onCDATA"; text: string }
  | { type: "onError"; message: string }`,
  },
  {
    name: "XMLExtractOutput",
    definition: `type XMLExtractOutput = Extract<
  XMLParserOutput,
  { type: "onElementBegin" | "onElementEnd" | "onText" | "onError" }
>`,
  },
  {
    name: "XMLParserOptions",
    definition: `type XMLParserOptions = {
  /** Tags whose contents should be treated as opaque foreign text. */
  foreignTags?: readonly string[];
  /** "coalesced" (default) buffers text runs; "delta" emits text as it streams. */
  textMode?: XMLTextMode;
}`,
  },
  {
    name: "XMLExtractOptions",
    definition: `type XMLExtractOptions = {
  /** Tag names to extract from mixed text. Contents are surfaced as opaque onText. */
  allowTags: readonly string[];
  /** "coalesced" (default) buffers text runs; "delta" emits text as it streams. */
  textMode?: XMLTextMode;
}`,
  },
  {
    name: "XMLTextMode",
    definition: `type XMLTextMode = "coalesced" | "delta";`,
  },
  {
    name: "XMLAttribute",
    definition: `type XMLAttribute = { name: string; value: string }`,
  },
  {
    name: "ExtractDelimiterOptions",
    definition: `type ExtractDelimiterOptions = {
  /** Fence marker. Defaults to triple backticks. */
  delimiter?: string;
  /** Allowed fence labels (e.g. "json", "xml"). Case-insensitive. */
  allowLanguages?: readonly string[];
}`,
  },
  {
    name: "FrontmatterExtractOutput",
    definition: `type FrontmatterExtractOutput =
  | { type: "onFrontmatter"; raw: string }
  | { type: "onBody"; value: string }`,
  },
  {
    name: "ExtractFrontmatterOptions",
    definition: `type ExtractFrontmatterOptions = {
  /** Line marker used for both delimiters. Defaults to "---". */
  delimiter?: string;
  /** Cap on characters buffered while waiting for the closing delimiter. Defaults to 65536. */
  maxHeaderChars?: number;
}`,
  },
];

// ─── HTML Builder ───────────────────────────────────────────────────────────

function escapeHtml(s) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// Remy atomic kit palette (remy-ts packages/theme/src/tokens/colors.ts).
const INK = "#1E1B1C";
const INK_TINT_1 = "#464443";
const INK_TINT_2 = "#74706D";
const SUNKEN = "#E4E1D9";
const MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, 'Liberation Mono', monospace";
const TEXT = "'Polymath Text', 'Polymath Text Fallback', sans-serif";

const MARBLE_COLORS = {
  orange: { fill: "#FFBA09", stroke: "#C38D00" },
  blue: { fill: "#96D0E4", stroke: "#398CAF" },
  green: { fill: "#BEDA6E", stroke: "#75990D" },
  red: { fill: "#EA8A78", stroke: "#B1372F" },
  muted: { fill: SUNKEN, stroke: "#C9C5BC" },
};

function renderMarbleSVG(marble) {
  if (!marble) return "";

  const W = 520;
  const H_LINE = 48;
  const R = 16;
  const GUTTER = 60;  // left label area
  const PAD_R = 24;   // right padding

  function railLabel(text, y) {
    return `<text x="${GUTTER - 12}" y="${y + 1}" text-anchor="end" dominant-baseline="central" font-size="12" font-family="${TEXT}" fill="${INK_TINT_2}" font-weight="500">${escapeHtml(text)}</text>`;
  }

  function arrowLine(y, earlyClose, earlyCloseX) {
    const lineStart = GUTTER;
    const endX = earlyClose ? Math.min((earlyCloseX / 100) * (W - GUTTER - PAD_R) + GUTTER + 30, W - PAD_R) : W - PAD_R;
    const arrowEnd = earlyClose ? "" : `<polygon points="${endX},${y - 5} ${endX + 8},${y} ${endX},${y + 5}" fill="${INK_TINT_2}"/>`;
    const completeBar = earlyClose
      ? `<line x1="${endX}" y1="${y - 10}" x2="${endX}" y2="${y + 10}" stroke="${INK_TINT_2}" stroke-width="2" stroke-linecap="round"/>
         <line x1="${endX + 6}" y1="${y - 8}" x2="${endX + 6}" y2="${y + 8}" stroke="${INK_TINT_2}" stroke-width="1.5" stroke-linecap="round"/>`
      : `<line x1="${endX + 10}" y1="${y - 10}" x2="${endX + 10}" y2="${y + 10}" stroke="${INK_TINT_2}" stroke-width="2" stroke-linecap="round"/>`;
    return `<line x1="${lineStart}" y1="${y}" x2="${endX}" y2="${y}" stroke="${INK_TINT_2}" stroke-width="1.5"/>${arrowEnd}${completeBar}`;
  }

  function marble_circle(item, y) {
    const cx = (item.x / 100) * (W - GUTTER - PAD_R) + GUTTER;
    const { fill, stroke } = MARBLE_COLORS[item.color] ?? { fill: item.color, stroke: item.color };
    const fontSize = item.value.length > 4 ? 9 : item.value.length > 3 ? 10 : 12;
    return `<g class="marble-item">
      <circle cx="${cx}" cy="${y}" r="${R}" fill="${fill}" stroke="${stroke}" stroke-width="1.5"/>
      <text x="${cx}" y="${y + 1}" text-anchor="middle" dominant-baseline="central" fill="${INK}" font-size="${fontSize}" font-weight="600" font-family="${TEXT}">${escapeHtml(item.value)}</text>
    </g>`;
  }

  function labelBox(text, y, h) {
    return `<rect x="${GUTTER}" y="${y}" width="${W - GUTTER - PAD_R}" height="${h}" rx="10" fill="#fff" stroke="${SUNKEN}" stroke-width="1.5"/>
      <text x="${(W + GUTTER - PAD_R) / 2}" y="${y + h / 2 + 1}" text-anchor="middle" dominant-baseline="central" font-size="12.5" font-family="${MONO}" fill="${INK}">${escapeHtml(text)}</text>`;
  }

  if (marble.type === "source") {
    const totalH = H_LINE + 8;
    const y = H_LINE / 2 + 4;
    let svg = `<svg viewBox="0 0 ${W} ${totalH}" class="marble-svg">`;
    svg += railLabel("output", y);
    svg += arrowLine(y, false);
    marble.output.forEach((item) => {
      svg += marble_circle(item, y);
    });
    svg += `</svg>`;
    return svg;
  }

  if (marble.type === "transform") {
    const totalH = H_LINE * 3 + 20;
    const y1 = H_LINE / 2;
    const yBox = H_LINE + 4;
    const boxH = 36;
    const y2 = H_LINE * 2 + 16 + H_LINE / 2 - 20;

    const earlyCloseX = marble.earlyClose && marble.output.length > 0
      ? marble.output[marble.output.length - 1].x
      : 0;

    let svg = `<svg viewBox="0 0 ${W} ${totalH}" class="marble-svg">`;
    svg += railLabel("input", y1);
    svg += arrowLine(y1, false);
    marble.input.forEach((item) => {
      svg += marble_circle(item, y1);
    });
    svg += labelBox(marble.label, yBox, boxH);
    svg += railLabel("output", y2);
    svg += arrowLine(y2, marble.earlyClose, earlyCloseX);
    marble.output.forEach((item) => {
      svg += marble_circle(item, y2);
    });
    svg += `</svg>`;
    return svg;
  }

  if (marble.type === "merge") {
    const nInputs = marble.inputs.length;
    const inputLabels = marble.inputLabels || marble.inputs.map((_, i) => String.fromCharCode(97 + i)); // a, b, c…
    const totalH = (nInputs + 1) * H_LINE + 30;
    let svg = `<svg viewBox="0 0 ${W} ${totalH}" class="marble-svg">`;
    marble.inputs.forEach((line, li) => {
      const y = H_LINE / 2 + li * H_LINE;
      svg += railLabel(inputLabels[li], y);
      svg += arrowLine(y, false);
      line.forEach((item) => {
        svg += marble_circle(item, y);
      });
    });
    const yOut = nInputs * H_LINE + 20 + H_LINE / 2 - 10;
    svg += railLabel("output", yOut);
    svg += arrowLine(yOut, false);
    marble.output.forEach((item) => {
      svg += marble_circle(item, yOut);
    });
    svg += `</svg>`;
    return svg;
  }

  if (marble.type === "collect") {
    const totalH = H_LINE + 36;
    const y = H_LINE / 2;
    let svg = `<svg viewBox="0 0 ${W} ${totalH}" class="marble-svg">`;
    svg += railLabel("stream", y);
    svg += arrowLine(y, false);
    marble.input.forEach((item) => {
      svg += marble_circle(item, y);
    });
    svg += `<text x="${GUTTER - 12}" y="${H_LINE + 22}" text-anchor="end" font-size="12" font-family="${TEXT}" fill="${INK_TINT_2}" font-weight="500">result</text>`;
    svg += `<text x="${GUTTER + 8}" y="${H_LINE + 22}" font-size="14" font-family="${MONO}" fill="${INK}" font-weight="600">${escapeHtml(marble.result)}</text>`;
    svg += `</svg>`;
    return svg;
  }

  if (marble.type === "parser") {
    const evtH = marble.events.length * 20 + 28;
    const totalH = H_LINE + 8 + evtH + 8;
    const y = H_LINE / 2;
    let svg = `<svg viewBox="0 0 ${W} ${totalH}" class="marble-svg">`;
    svg += railLabel("chunks", y);
    svg += arrowLine(y, false);
    marble.input.forEach((item) => {
      svg += marble_circle(item, y);
    });
    svg += `<text x="${GUTTER - 12}" y="${H_LINE + 10 + evtH / 2}" text-anchor="end" font-size="12" font-family="${TEXT}" fill="${INK_TINT_2}" font-weight="500">events</text>`;
    svg += `<rect x="${GUTTER}" y="${H_LINE + 2}" width="${W - GUTTER - PAD_R}" height="${evtH}" rx="10" fill="#fff" stroke="${SUNKEN}" stroke-width="1.5"/>`;
    svg += `<text x="${GUTTER + 12}" y="${H_LINE + 20}" font-size="11" font-family="${MONO}" fill="${INK_TINT_2}" font-weight="600">${escapeHtml(marble.label)}</text>`;
    marble.events.forEach((evt, i) => {
      svg += `<text x="${GUTTER + 12}" y="${H_LINE + 38 + i * 20}" font-size="12" font-family="${MONO}" fill="${INK_TINT_1}">→ ${escapeHtml(evt)}</text>`;
    });
    svg += `</svg>`;
    return svg;
  }

  if (marble.type === "tee") {
    return renderMarbleSVG({ ...marble, type: "transform" });
  }

  return "";
}

const linkableTypes = new Set(typeDefinitions.map((t) => t.name));

/** Escape HTML, then render Markdown `inline code` spans. */
function renderProse(s) {
  return escapeHtml(s).replace(/`([^`]+)`/g, "<code>$1</code>");
}

function renderApi(api) {
  const marble = api.marble
    ? `<div class="marble-diagram">${renderMarbleSVG(api.marble)}</div>`
    : "";
  return `
    <div class="api-item" id="${api.name}">
      <h3 class="api-name"><a href="#${api.name}">${escapeHtml(api.name)}</a></h3>
      <p class="api-description">${renderProse(api.description)}</p>
      <div class="api-signature">${linkifyTypes(highlight(api.signature), linkableTypes)}</div>
      <div class="api-visual">${marble}<div class="code-preview">${highlight(api.example)}</div></div>
    </div>`;
}

function renderCategory(cat) {
  return `
    <section class="api-section" id="cat-${cat.id}">
      <div class="section-header">
        <h2 class="section-title">${escapeHtml(cat.title)}</h2>
        <p class="section-subtitle">${escapeHtml(cat.subtitle)}</p>
      </div>
      ${cat.apis.map(renderApi).join("\n")}
    </section>`;
}

function renderTypes() {
  // Don't link a type to itself in its own definition.
  let html = ``;
  for (const t of typeDefinitions) {
    const others = new Set(linkableTypes);
    others.delete(t.name);
    html += `
        <div class="api-item" id="type-${t.name}">
          <h3 class="api-name"><a href="#type-${t.name}">${escapeHtml(t.name)}</a></h3>
          <div class="code-preview">${linkifyTypes(highlight(t.definition), others)}</div>
        </div>`;
  }
  return html;
}

// The Remy brandmark tile from remy-ts apps/landing-site Brandmark.astro.
const BRAND_TILE_SVG = `<svg viewBox="0 0 38.38 38.24" aria-hidden="true" focusable="false"><rect width="38.38" height="38.24" rx="5.5" fill="#FFBA09"/><g transform="translate(8.497 7.596)"><path d="M 3.515 7.056 C 5.456 7.056 7.029 5.476 7.029 3.528 C 7.029 1.579 5.457 0 3.515 0 C 1.573 0 0 1.581 0 3.528 C 0 5.474 1.573 7.056 3.515 7.056 Z" fill="#FFBA09" transform="translate(11.751 4.576)"/><path d="M 15.882 15.666 C 16.767 15.376 17.584 14.933 18.303 14.37 C 20.277 12.826 21.512 10.368 21.376 7.624 C 21.287 5.823 20.598 4.195 19.513 2.91 C 18.007 1.124 15.742 0 13.26 0 L 12.648 0 C 8.211 0 4.371 3.109 3.416 7.477 C 2.432 11.988 1.148 17.765 0.012 22.533 C -0.05 22.792 0.144 23.041 0.408 23.041 L 8.385 23.041 C 8.58 23.041 8.748 22.902 8.785 22.707 C 9.203 20.531 9.854 16.695 9.854 16.695 L 10.978 16.695 L 10.052 22.569 C 10.012 22.819 10.203 23.045 10.454 23.045 L 19.484 23.045 C 19.8 23.045 19.995 22.699 19.834 22.424 L 15.881 15.667 Z M 15.265 11.633 C 13.324 11.633 11.75 10.052 11.75 8.104 C 11.75 6.156 13.323 4.576 15.265 4.576 C 17.207 4.576 18.78 6.157 18.78 8.104 C 18.78 10.051 17.207 11.633 15.265 11.633 Z" fill="#1E1B1C"/></g></svg>`;

const FAVICON_HREF = `data:image/svg+xml,${encodeURIComponent(
  BRAND_TILE_SVG.replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" '),
)}`;

const NPM_ICON = `<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true"><path d="M1.763 0C.786 0 0 .786 0 1.763v20.474C0 23.214.786 24 1.763 24h20.474c.977 0 1.763-.786 1.763-1.763V1.763C24 .786 23.214 0 22.237 0zM5.13 5.323l13.837.019-.009 13.836h-3.464l.01-10.382h-3.456L12.04 19.17H5.113z"/></svg>`;
const GITHUB_ICON = `<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true"><path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"/></svg>`;

const NPM_URL = "https://www.npmjs.com/package/@withremyinc/stream";
const GITHUB_URL = "https://github.com/withremyinc/stream";

// Brand faces load from Remy's Framer site. The licensed woff2 files must not
// be copied into this public repository (remy-ts
// packages/web-fonts/src/remy/LICENSING.md).
const FONT_FACES = [
  ["Polymath Text", 400, "normal", "4iibP246sPU3mcvtpO8KpHL1c"],
  ["Polymath Text", 400, "italic", "cz80tLzRnT8qKjXt9XhilszfnQ"],
  ["Polymath Text", 500, "normal", "yEeBNhXPFbiz8Gq2wRkhc7UeY"],
  ["Polymath Text", 600, "normal", "cibcmen4o8rmcAW2zTRPJxoajh8"],
  ["Polymath Text", 700, "normal", "RlvbizMGDfU4xGoUH5AijgNQXk"],
  ["ABC Solar Display", 600, "normal", "2hK7zlrlUGrVRHfZunhr2KedIrU"],
  ["ABC Solar Display", 800, "normal", "xr04h6QUOqeuLpKz0sTOegpujhQ"],
]
  .map(
    ([family, weight, style, asset]) => `
    @font-face {
      font-family: "${family}";
      src: url("https://framerusercontent.com/assets/${asset}.woff2") format("woff2");
      font-weight: ${weight};
      font-style: ${style};
      font-display: swap;
    }`,
  )
  .join("");

const PRELOAD_FONTS = [
  "4iibP246sPU3mcvtpO8KpHL1c",
  "cibcmen4o8rmcAW2zTRPJxoajh8",
  "2hK7zlrlUGrVRHfZunhr2KedIrU",
]
  .map(
    (asset) =>
      `\n  <link rel="preload" href="https://framerusercontent.com/assets/${asset}.woff2" as="font" type="font/woff2" crossorigin/>`,
  )
  .join("");

function pageShell({ title, description, headHtml = "", headerHtml, sidebarHtml, bodyHtml, footerHtml }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1"/>
  <title>${title}</title>
  <meta name="description" content="${escapeHtml(description)}"/>
  <meta name="theme-color" content="#FAF7EF"/>
  <link rel="icon" href="${FAVICON_HREF}"/>${PRELOAD_FONTS}${headHtml}
  <style>${FONT_FACES}
    /* Metric-matched fallbacks so the swap does not shift layout. */
    @font-face {
      font-family: "Polymath Text Fallback";
      src: local("Arial");
      ascent-override: 96.42%;
      descent-override: 28.12%;
      line-gap-override: 0%;
      size-adjust: 99.56%;
    }
    @font-face {
      font-family: "ABC Solar Display Fallback";
      src: local("Arial");
      ascent-override: 92.29%;
      descent-override: 25%;
      line-gap-override: 0%;
      size-adjust: 104.02%;
    }

    :root {
      /* Remy atomic kit: off-white is the ground, white is a surface on it. */
      --ground: #faf7ef;
      --surface: #ffffff;
      --sunken: rgb(30 27 28 / 4%);
      --ink: #1e1b1c;
      --ink-tint-1: #464443;
      --ink-tint-2: #74706d;
      --text: rgb(30 27 28 / 82%);
      --muted: rgb(30 27 28 / 56%);
      --border: rgb(30 27 28 / 10%);
      --border-strong: rgb(30 27 28 / 18%);
      --yellow: #ffba09;
      --yellow-25: #fffaee;
      --yellow-50: #fff3d4;
      --yellow-100: #ffe39d;
      --yellow-700: #8f6600;
      --paper: #fffaf2;
      --shadow-rest: 0 0 0 1px rgb(30 27 28 / 8%), 0 1px 2px rgb(30 27 28 / 8%);
      --shadow-pressed: 0 0 0 1px rgb(30 27 28 / 10%), inset 0 1px 2px rgb(30 27 28 / 8%);
      --sidebar-w: 232px;
      --display: "ABC Solar Display", "ABC Solar Display Fallback", sans-serif;
      --body: "Polymath Text", "Polymath Text Fallback", sans-serif;
      --mono: ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace;
    }

    *, *::before, *::after { box-sizing: border-box; }
    * { margin: 0; padding: 0; }
    html {
      -webkit-text-size-adjust: 100%;
      scroll-behavior: smooth;
      scroll-padding-top: 24px;
    }
    @media (prefers-reduced-motion: reduce) {
      html { scroll-behavior: auto; }
    }
    body {
      background: var(--ground);
      color: var(--text);
      font-family: var(--body);
      font-size: 16px;
      line-height: 1.6;
      -webkit-font-smoothing: antialiased;
    }
    ::selection { background: var(--yellow-100); color: var(--ink); }
    a:focus-visible,
    button:focus-visible,
    summary:focus-visible {
      outline: 2px solid var(--ink);
      outline-offset: 2px;
      border-radius: 4px;
    }

    .container {
      max-width: 1200px;
      margin: 0 auto;
      padding: 0 32px;
    }

    /* Header */
    .site-header { border-bottom: 1px solid var(--border); }
    .site-header__inner {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      height: 72px;
    }
    .logo {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      color: var(--ink);
      text-decoration: none;
    }
    .logo__mark { display: inline-flex; width: 34px; height: 34px; flex: none; }
    .logo__mark svg { width: 100%; height: 100%; }
    .logo__wordmark {
      font-family: var(--display);
      font-size: 26px;
      font-weight: 600;
      line-height: 1;
      letter-spacing: -0.01em;
    }
    .logo__version {
      align-self: center;
      padding: 3px 8px;
      border-radius: 999px;
      background: var(--sunken);
      color: var(--muted);
      font-size: 12px;
      font-weight: 500;
      line-height: 1.3;
    }
    .header-links { display: flex; gap: 10px; }
    .button {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      height: 32px;
      padding: 0 12px;
      border-radius: 8px;
      background: var(--surface);
      box-shadow: var(--shadow-rest);
      color: var(--ink);
      font-size: 14px;
      font-weight: 600;
      text-decoration: none;
      transition: box-shadow 160ms ease, background-color 160ms ease;
    }
    .button:hover { box-shadow: var(--shadow-pressed); background: var(--paper); }

    /* Layout */
    .docs-body {
      display: grid;
      grid-template-columns: var(--sidebar-w) minmax(0, 1fr);
      gap: 72px;
    }

    /* Sidebar */
    .sidebar__nav {
      position: sticky;
      top: 0;
      max-height: 100vh;
      padding: 48px 4px 48px 0;
      overflow-y: auto;
      overscroll-behavior: contain;
      font-size: 14px;
      line-height: 1.45;
    }
    .sidebar__label {
      display: block;
      margin: 0 0 10px;
      color: var(--muted);
      font-size: 12px;
      font-weight: 600;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      text-decoration: none;
    }
    .sidebar__pages,
    .sidebar__list {
      list-style: none;
    }
    .sidebar__pages { margin-bottom: 32px; }
    .sidebar__pages li + li,
    .sidebar__list li + li { margin-top: 2px; }
    .sidebar__page-link,
    .sidebar__link {
      display: block;
      padding: 5px 12px;
      border-left: 2px solid transparent;
      color: var(--muted);
      text-decoration: none;
      transition: color 120ms ease, border-color 120ms ease;
    }
    .sidebar__page-link:hover,
    .sidebar__link:hover { color: var(--ink); }
    .sidebar__page-link[aria-current="page"] {
      border-left-color: var(--yellow);
      color: var(--ink);
      font-weight: 600;
    }
    .sidebar__list { border-left: 1px solid var(--border); }
    .sidebar__link { margin-left: -1px; }
    .sidebar__link[aria-current="location"] {
      border-left-color: var(--ink);
      color: var(--ink);
    }
    .sidebar__group + .sidebar__group { margin-top: 20px; }
    .sidebar__group-title {
      display: block;
      margin-bottom: 6px;
      color: var(--ink);
      font-size: 13px;
      font-weight: 600;
      text-decoration: none;
    }
    .sidebar__group-title:hover,
    .sidebar__group-title[aria-current="location"] { color: var(--yellow-700); }
    .sidebar__sections > summary {
      list-style: none;
      cursor: default;
    }
    .sidebar__sections > summary::-webkit-details-marker { display: none; }

    /* Main */
    .docs-main {
      min-width: 0;
      max-width: 760px;
      padding: 56px 0 120px;
      overflow-wrap: break-word;
    }

    /* Hero */
    .hero { margin-bottom: 40px; }
    .eyebrow {
      margin-bottom: 14px;
      color: var(--yellow-700);
      font-size: 13px;
      font-weight: 600;
      letter-spacing: 0.06em;
      text-transform: uppercase;
    }
    .hero-title {
      margin-bottom: 16px;
      color: var(--ink);
      font-family: var(--display);
      font-size: 52px;
      font-weight: 600;
      letter-spacing: -0.01em;
      line-height: 1.05;
    }
    .hero-subtitle {
      max-width: 54ch;
      color: var(--ink-tint-2);
      font-size: 20px;
      letter-spacing: -0.01em;
      line-height: 1.4;
    }

    /* Page cards under the hero */
    .page-cards {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 12px;
      margin-bottom: 72px;
    }
    .page-card {
      display: flex;
      flex-direction: column;
      gap: 4px;
      padding: 16px 18px 18px;
      border: 1px solid var(--border);
      border-radius: 14px;
      background: var(--surface);
      color: var(--text);
      text-decoration: none;
      transition: border-color 160ms ease, box-shadow 160ms ease;
    }
    a.page-card:hover {
      border-color: var(--border-strong);
      box-shadow: 0 4px 8px -2px rgb(30 27 28 / 8%);
    }
    .page-card[aria-current="page"] {
      border-color: var(--yellow-100);
      background: var(--yellow-25);
    }
    .page-card__title {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      color: var(--ink);
      font-size: 16px;
      font-weight: 600;
    }
    .page-card__arrow {
      color: var(--muted);
      transition: transform 160ms ease, color 160ms ease;
    }
    a.page-card:hover .page-card__arrow { color: var(--ink); transform: translateX(2px); }
    .page-card__current {
      flex: none;
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: var(--yellow);
      box-shadow: 0 0 0 3px var(--yellow-100);
    }
    .visually-hidden {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip: rect(0 0 0 0);
      white-space: nowrap;
    }
    .page-card__desc { font-size: 14px; line-height: 1.45; color: var(--muted); }

    /* Sections */
    .api-section + .api-section { margin-top: 72px; }
    .section-header { margin-bottom: 8px; }
    .section-title {
      color: var(--ink);
      font-family: var(--display);
      font-size: 34px;
      font-weight: 600;
      letter-spacing: -0.01em;
      line-height: 1.15;
    }
    .section-subtitle {
      margin-top: 6px;
      color: var(--muted);
      font-size: 16px;
    }

    /* API items */
    .api-item { padding: 36px 0; }
    .api-item + .api-item { border-top: 1px solid var(--border); }
    .api-name {
      margin-bottom: 8px;
      color: var(--ink);
      font-size: 21px;
      font-weight: 600;
      letter-spacing: -0.01em;
      line-height: 1.3;
    }
    .api-name a { color: inherit; text-decoration: none; }
    .api-name a::after {
      content: " #";
      color: var(--yellow-700);
      opacity: 0;
      transition: opacity 120ms ease;
    }
    .api-name:hover a::after { opacity: 1; }
    .api-description {
      margin-bottom: 14px;
      color: var(--text);
      font-size: 16px;
      line-height: 1.55;
    }
    .api-description code,
    .prose :not(pre) > code {
      padding: 1px 5px;
      border-radius: 5px;
      background: rgb(30 27 28 / 6%);
      color: var(--ink);
      font-family: var(--mono);
      font-size: 0.86em;
      -webkit-box-decoration-break: clone;
      box-decoration-break: clone;
    }
    .api-signature {
      margin-bottom: 16px;
      padding: 10px 14px;
      border-radius: 10px;
      background: var(--sunken);
      overflow-x: auto;
    }
    .api-signature pre.shiki { background: none !important; }
    .api-signature code {
      font-family: var(--mono);
      font-size: 12.5px;
      line-height: 1.5;
      white-space: pre;
    }
    .api-signature .line span { color: var(--ink-tint-1) !important; }

    /* Type cross-reference links inside signatures + type definitions */
    a.type-link {
      color: inherit;
      text-decoration: underline;
      text-decoration-style: dotted;
      text-decoration-color: rgb(30 27 28 / 40%);
      text-underline-offset: 3px;
      transition: text-decoration-color 120ms ease, background-color 120ms ease;
    }
    a.type-link:hover {
      text-decoration-style: solid;
      text-decoration-color: var(--yellow);
      background: var(--yellow-50);
    }

    /* Type preview popover (Wikipedia-style) */
    .type-preview {
      position: absolute;
      z-index: 1000;
      max-width: 480px;
      min-width: 280px;
      padding: 12px 14px;
      border: 1px solid var(--border);
      border-radius: 12px;
      background: var(--surface);
      box-shadow:
        0 12px 16px -4px rgb(30 27 28 / 10%),
        0 4px 6px -2px rgb(30 27 28 / 5%);
      pointer-events: auto;
      opacity: 0;
      transform: translateY(-2px);
      transition: opacity 120ms ease-out, transform 120ms ease-out;
    }
    .type-preview.visible { opacity: 1; transform: translateY(0); }
    .type-preview-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 8px;
    }
    .type-preview-name {
      color: var(--ink);
      font-family: var(--mono);
      font-size: 13px;
      font-weight: 600;
    }
    .type-preview-jump {
      padding: 2px 6px;
      border-radius: 6px;
      color: var(--muted);
      font-size: 12px;
      text-decoration: none;
      transition: background-color 120ms ease, color 120ms ease;
    }
    .type-preview-jump:hover { background: var(--sunken); color: var(--ink); }
    .type-preview .code-preview {
      padding: 0;
      border: none;
      border-radius: 0;
      background: none;
    }
    .type-preview pre.shiki { max-height: 320px; overflow: auto; }
    @media (max-width: 768px) {
      .type-preview { display: none !important; }
    }

    /* Marble + code card */
    .api-visual {
      border: 1px solid var(--border);
      border-radius: 14px;
      background: var(--surface);
      overflow: hidden;
    }
    .marble-diagram {
      display: flex;
      justify-content: center;
      padding: 20px 12px;
      border-bottom: 1px solid var(--border);
      background: var(--paper);
    }
    .marble-svg { width: 100%; max-width: 520px; height: auto; }

    /* Code */
    .code-preview {
      padding: 16px 18px;
      border: 1px solid var(--border);
      border-radius: 14px;
      background: var(--surface);
      overflow-x: auto;
    }
    .api-visual .code-preview { border: none; border-radius: 0; }
    .code-preview pre.shiki { background: none !important; }
    .code-preview code {
      font-family: var(--mono);
      font-size: 13px;
      line-height: 1.6;
      white-space: pre;
    }

    /* Guide prose */
    .prose p,
    .prose li {
      color: var(--text);
      font-size: 17px;
      line-height: 1.7;
    }
    .prose p { margin: 0 0 18px; }
    .prose p.lead {
      color: var(--ink);
      font-size: 19px;
      line-height: 1.6;
    }
    .prose ul { margin: 0 0 18px; padding-left: 24px; }
    .prose h3 {
      margin: 32px 0 10px;
      color: var(--ink);
      font-size: 20px;
      font-weight: 600;
      line-height: 1.3;
    }
    .prose li + li { margin-top: 8px; }
    .prose li::marker { color: var(--ink-tint-2); }
    .prose strong { color: var(--ink); font-weight: 600; }
    .prose a {
      color: var(--ink);
      text-decoration: underline;
      text-decoration-color: rgb(30 27 28 / 35%);
      text-underline-offset: 2px;
      transition: text-decoration-color 120ms ease;
    }
    .prose a:hover { text-decoration-color: currentcolor; }
    .prose .code-preview { margin: 20px 0 24px; }
    .guide-section .section-header { margin-bottom: 16px; }
    .guide-section + .guide-section { margin-top: 56px; }
    .guide-section .section-title { font-size: 30px; }

    /* Callout */
    .callout {
      margin: 4px 0 20px;
      padding: 18px 20px;
      border-radius: 14px;
      background: var(--yellow-50);
      color: var(--ink);
      font-size: 17px;
      line-height: 1.6;
    }
    .callout strong { font-weight: 600; }

    /* Footer */
    .site-footer {
      padding: 32px 0 48px;
      border-top: 1px solid var(--border);
      color: var(--muted);
      font-size: 14px;
    }
    .site-footer__inner {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      gap: 16px 32px;
    }
    .site-footer a { color: var(--muted); text-decoration: none; }
    .site-footer a:hover { color: var(--ink); }
    .site-footer__links { display: flex; gap: 24px; list-style: none; }

    @media (max-width: 960px) {
      .container { padding: 0 20px; }
      .docs-body { display: block; }
      .sidebar { border-bottom: 1px solid var(--border); }
      .sidebar__nav {
        position: static;
        max-height: none;
        padding: 20px 0;
        overflow: visible;
      }
      .sidebar__pages {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        margin-bottom: 16px;
      }
      .sidebar__pages li + li { margin-top: 0; }
      .sidebar__page-link {
        padding: 6px 12px;
        border: 1px solid var(--border);
        border-radius: 999px;
        background: var(--surface);
      }
      .sidebar__page-link[aria-current="page"] {
        border-color: var(--ink);
        font-weight: 600;
      }
      .sidebar__sections > summary {
        display: flex;
        align-items: center;
        gap: 6px;
        margin: 0;
        cursor: pointer;
      }
      .sidebar__sections > summary::after {
        content: "";
        width: 6px;
        height: 6px;
        border-right: 1.5px solid currentcolor;
        border-bottom: 1.5px solid currentcolor;
        transform: translateY(-2px) rotate(45deg);
        transition: transform 120ms ease;
      }
      .sidebar__sections[open] > summary::after { transform: translateY(1px) rotate(-135deg); }
      .sidebar__sections[open] > summary { margin-bottom: 12px; }
      .docs-main { padding: 36px 0 80px; }
      .hero-title { font-size: 40px; }
      .hero-subtitle { font-size: 18px; }
    }

    @media (max-width: 640px) {
      .logo__version { display: none; }
      .button { padding: 0 10px; }
      .page-cards { grid-template-columns: 1fr; margin-bottom: 56px; }
      .hero-title { font-size: 34px; }
      .section-title { font-size: 28px; }
      .guide-section .section-title { font-size: 25px; }
      .prose p, .prose li, .callout { font-size: 16px; }
      .prose p.lead { font-size: 18px; }
    }

    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after { transition: none !important; }
    }
  </style>
</head>
<body>
  ${headerHtml}
  <div class="docs-body container">
    ${sidebarHtml}
    <main class="docs-main">
      ${bodyHtml}
    </main>
  </div>
  ${footerHtml}
  <script>
    (function () {
      const SHOW_DELAY = 220;
      const HIDE_DELAY = 160;
      const MARGIN = 12;

      let popover = null;
      let activeLink = null;
      let showTimer = null;
      let hideTimer = null;

      function ensurePopover() {
        if (popover) return popover;
        popover = document.createElement("div");
        popover.className = "type-preview";
        popover.setAttribute("role", "tooltip");
        popover.addEventListener("mouseenter", cancelHide);
        popover.addEventListener("mouseleave", scheduleHide);
        document.body.appendChild(popover);
        return popover;
      }

      function buildContent(targetId, typeName) {
        const target = document.getElementById(targetId);
        if (!target) return null;
        const code = target.querySelector(".code-preview");
        if (!code) return null;
        return (
          '<div class="type-preview-header">' +
            '<span class="type-preview-name">' + typeName + '</span>' +
            '<a class="type-preview-jump" href="#' + targetId + '">jump to definition →</a>' +
          '</div>' +
          code.outerHTML
        );
      }

      function position(link) {
        if (!popover) return;
        const linkRect = link.getBoundingClientRect();
        const popRect = popover.getBoundingClientRect();
        const vw = document.documentElement.clientWidth;
        const vh = document.documentElement.clientHeight;

        // Prefer below; flip above if it would overflow.
        let top = linkRect.bottom + window.scrollY + 8;
        const wouldOverflowBottom = linkRect.bottom + popRect.height + 16 > vh;
        const fitsAbove = linkRect.top - popRect.height - 16 > 0;
        if (wouldOverflowBottom && fitsAbove) {
          top = linkRect.top + window.scrollY - popRect.height - 8;
        }

        // Horizontally align to link start, clamp to viewport.
        let left = linkRect.left + window.scrollX;
        const maxLeft = window.scrollX + vw - popRect.width - MARGIN;
        const minLeft = window.scrollX + MARGIN;
        if (left > maxLeft) left = maxLeft;
        if (left < minLeft) left = minLeft;

        popover.style.top = top + "px";
        popover.style.left = left + "px";
      }

      function show(link) {
        const href = link.getAttribute("href") || "";
        if (!href.startsWith("#type-")) return;
        const targetId = href.slice(1);
        const typeName = link.textContent || targetId.replace(/^type-/, "");
        const html = buildContent(targetId, typeName);
        if (!html) return;

        const pop = ensurePopover();
        pop.innerHTML = html;
        // Render off-screen first so we can measure.
        pop.style.top = "-9999px";
        pop.style.left = "-9999px";
        pop.classList.add("visible");
        // Next frame: measure + position.
        requestAnimationFrame(function () {
          if (activeLink !== link) return;
          position(link);
        });
      }

      function hide() {
        if (!popover) return;
        popover.classList.remove("visible");
        activeLink = null;
      }

      function cancelShow() {
        if (showTimer) {
          clearTimeout(showTimer);
          showTimer = null;
        }
      }
      function cancelHide() {
        if (hideTimer) {
          clearTimeout(hideTimer);
          hideTimer = null;
        }
      }
      function scheduleHide() {
        cancelHide();
        hideTimer = setTimeout(hide, HIDE_DELAY);
      }

      function onEnter(e) {
        const link = e.target.closest("a.type-link");
        if (!link) return;
        if (link === activeLink) {
          cancelHide();
          return;
        }
        activeLink = link;
        cancelHide();
        cancelShow();
        showTimer = setTimeout(function () {
          if (activeLink === link) show(link);
        }, SHOW_DELAY);
      }

      function onLeave(e) {
        const link = e.target.closest("a.type-link");
        if (!link) return;
        cancelShow();
        scheduleHide();
      }

      document.addEventListener("mouseover", onEnter);
      document.addEventListener("mouseout", onLeave);

      // Hide on scroll/escape so the popover never feels stuck.
      window.addEventListener(
        "scroll",
        function () {
          cancelShow();
          hide();
        },
        { passive: true }
      );
      document.addEventListener("keydown", function (e) {
        if (e.key === "Escape") {
          cancelShow();
          hide();
        }
      });
    })();
  </script>
  <script>
    (function () {
      // Sidebar: stays open on desktop, collapses behind its summary on small screens.
      const details = document.querySelector(".sidebar__sections");
      const narrow = window.matchMedia("(max-width: 960px)");
      if (details) {
        if (narrow.matches) details.open = false;
        details.querySelector("summary").addEventListener("click", function (e) {
          if (!narrow.matches) e.preventDefault();
        });
      }

      // Highlight the section currently in view.
      const nav = document.querySelector(".sidebar__nav");
      const pairs = [];
      document.querySelectorAll(".sidebar__link, .sidebar__group-title").forEach(function (link) {
        const target = document.getElementById(decodeURIComponent(link.hash.slice(1)));
        if (target) pairs.push([link, target]);
      });
      let current = null;
      let queued = false;
      function update() {
        queued = false;
        let next = null;
        for (const [link, target] of pairs) {
          if (target.getBoundingClientRect().top > 120) break;
          next = link;
        }
        if (next === current) return;
        if (current) current.removeAttribute("aria-current");
        current = next;
        if (!current) return;
        current.setAttribute("aria-current", "location");
        if (nav && nav.scrollHeight > nav.clientHeight) {
          const l = current.getBoundingClientRect();
          const n = nav.getBoundingClientRect();
          if (l.top < n.top + 48) nav.scrollTop -= n.top + 48 - l.top;
          else if (l.bottom > n.bottom - 48) nav.scrollTop += l.bottom - (n.bottom - 48);
        }
      }
      window.addEventListener("scroll", function () {
        if (!queued) {
          queued = true;
          requestAnimationFrame(update);
        }
      }, { passive: true });
      update();
    })();
  </script>
</body>
</html>`;
}

// ─── Pages ──────────────────────────────────────────────────────────────────

const SITE_PAGES = [
  {
    id: "guide",
    href: "index.html",
    label: "Thinking in Streams",
    blurb: "Why to stream model output, and how to think about streams.",
  },
  {
    id: "api",
    href: "api.html",
    label: "API Reference",
    blurb: "Every function, with a marble diagram and an example.",
  },
  {
    id: "skill",
    href: "skill.html",
    label: "Agent Skill",
    blurb: "Rules that teach coding agents to write stream pipelines.",
  },
];

function renderHeader() {
  return `<header class="site-header">
    <div class="container site-header__inner">
      <a class="logo" href="index.html" aria-label="@withremyinc/stream">
        <span class="logo__mark">${BRAND_TILE_SVG}</span>
        <span class="logo__wordmark" aria-hidden="true">stream</span>
        <span class="logo__version">v${escapeHtml(PACKAGE_VERSION)}</span>
      </a>
      <nav class="header-links" aria-label="Project">
        <a class="button" href="${NPM_URL}" target="_blank" rel="noopener">${NPM_ICON}npm</a>
        <a class="button" href="${GITHUB_URL}" target="_blank" rel="noopener">${GITHUB_ICON}GitHub</a>
      </nav>
    </div>
  </header>`;
}

function renderFooter() {
  return `<footer class="site-footer">
    <div class="container site-footer__inner">
      <span>MIT License · Built by <a href="https://www.withremy.com" target="_blank" rel="noopener">Remy</a></span>
      <ul class="site-footer__links">
        <li><a href="${NPM_URL}" target="_blank" rel="noopener">npm</a></li>
        <li><a href="${GITHUB_URL}" target="_blank" rel="noopener">GitHub</a></li>
        <li><a href="${GITHUB_URL}/blob/main/CHANGELOG.md" target="_blank" rel="noopener">Changelog</a></li>
      </ul>
    </div>
  </footer>`;
}

function renderPageCards(active) {
  let cards = "";
  for (const p of SITE_PAGES) {
    const here = p.id === active;
    const tag = here
      ? '<span class="page-card__current"><span class="visually-hidden">(current page)</span></span>'
      : '<span class="page-card__arrow" aria-hidden="true">→</span>';
    const open = here ? '<div class="page-card" aria-current="page">' : `<a class="page-card" href="${p.href}">`;
    cards += `
      ${open}
        <span class="page-card__title">${escapeHtml(p.label)}${tag}</span>
        <span class="page-card__desc">${escapeHtml(p.blurb)}</span>
      ${here ? "</div>" : "</a>"}`;
  }
  return `<nav class="page-cards" aria-label="Site pages">${cards}
    </nav>`;
}

function renderHero({ eyebrow, title, subtitle }) {
  return `<header class="hero">
      <p class="eyebrow">${escapeHtml(eyebrow)}</p>
      <h1 class="hero-title">${title}</h1>
      <p class="hero-subtitle">${subtitle}</p>
    </header>`;
}

function renderSidebar({ active, sectionsHtml }) {
  let pages = "";
  for (const p of SITE_PAGES) {
    const cur = p.id === active ? ' aria-current="page"' : "";
    pages += `\n          <li><a class="sidebar__page-link" href="${p.href}"${cur}>${escapeHtml(p.label)}</a></li>`;
  }
  return `<aside class="sidebar">
      <nav class="sidebar__nav" aria-label="Documentation">
        <p class="sidebar__label">Docs</p>
        <ul class="sidebar__pages">${pages}
        </ul>
        <details class="sidebar__sections" open>
          <summary class="sidebar__label">On this page</summary>${sectionsHtml}
        </details>
      </nav>
    </aside>`;
}

function renderSectionList(items) {
  let html = `\n          <ul class="sidebar__list">`;
  for (const [id, label] of items) {
    html += `\n            <li><a class="sidebar__link" href="#${id}">${escapeHtml(label)}</a></li>`;
  }
  return `${html}\n          </ul>`;
}

function renderApiNavGroups(cats) {
  const groups = [
    ...cats.map((cat) => ({
      id: `cat-${cat.id}`,
      title: cat.title,
      items: cat.apis.map((api) => [api.name, api.name]),
    })),
    {
      id: "cat-types",
      title: "Types",
      items: typeDefinitions.map((t) => [`type-${t.name}`, t.name]),
    },
  ];
  let html = "";
  for (const g of groups) {
    html += `\n          <div class="sidebar__group">
            <a class="sidebar__group-title" href="#${g.id}">${escapeHtml(g.title)}</a>${renderSectionList(g.items)}
          </div>`;
  }
  return html;
}

function renderGuideNavGroups() {
  return renderSectionList([
    ["why", "Text streams, JSON doesn't"],
    ["partial-json", "Parse JSON as it arrives"],
    ["generative-ui", "Generative UI"],
    ["messy-output", "Models don't send clean JSON"],
    ["web-streams", "Why Web Streams"],
    ["chain", "Keep one chain"],
    ["mental-model", "Arrays spread over time"],
    ["when-not", "When to skip streams"],
  ]);
}

function renderSkillNavGroups() {
  return renderSectionList([
    ["install", "Install"],
    ["skill-model", "What it teaches"],
    ["skill-rules", "Core rules"],
    ["skill-references", "Included references"],
    ["skill-source", "Source of truth"],
  ]);
}

function guideSection(id, title, inner) {
  return `
    <section class="api-section guide-section" id="${id}">
      <div class="section-header">
        <h2 class="section-title">${escapeHtml(title)}</h2>
      </div>
      <div class="prose">${inner}</div>
    </section>`;
}

function renderGuideBody() {
  const partialJson = highlight(`import { arrayStream, jsonToJSObject, parseJSON } from "@withremyinc/stream";

// Tool-call arguments, in the pieces a model sends them.
const toolArgs = arrayStream([
  '{"path":"src/Bu',
  'tton.tsx","contents":"export function',
  ' Button() {',
  ' return <button />; }"}',
]);

const snapshots = toolArgs
  .pipeThrough(parseJSON({ emitPartialStrings: true }))
  .pipeThrough(jsonToJSObject());

for await (const args of snapshots) render(args);
// {}
// { path: "src/Bu" }
// { path: "src/Button.tsx" }
// { path: "src/Button.tsx", contents: "export function" }
// { path: "src/Button.tsx", contents: "export function Button() {" }
// …`);

  const jsonSpec = highlight(`import { jsonToJSObject, parseJSON } from "@withremyinc/stream";

const registry = { WeatherCard, FlightList, Chart };

// The model answers with { "component": "WeatherCard", "props": { ... } }.
const specs = reply
  .pipeThrough(parseJSON({ emitPartialStrings: true }))
  .pipeThrough(jsonToJSObject());

for await (const spec of specs) setSpec(structuredClone(spec));

function GeneratedUI({ spec }) {
  // "Weath" isn't in the registry, so nothing mounts until the name is complete.
  const Component = registry[spec.component];
  return Component ? <Component {...spec.props} /> : null;
}`, "tsx");

  const inlineTags = highlight(`import { parseXML } from "@withremyinc/stream";

const parts = reply.pipeThrough(parseXML({ textMode: "delta" }));

for await (const part of parts) {
  if (part.type === "onText") appendText(part.value);
  if (part.type === "onElementBegin") mount(part.name, part.attributes);
}

// Chunks: 'Lisbon looks warm this week. <weath'
//         'er city="Lisbon" days="5" /> Pack li'
//         'ght.'
//
// onText         "Lisbon looks warm this week. "
// onElementBegin weather [city="Lisbon", days="5"]
// onText         " Pack li"
// onText         "ght."`);

  const mixed = highlight(`// The reply is prose with a \`\`\`json block somewhere in the middle.
const plan = replyText
  .pipeThrough(extractDelimiter({ allowLanguages: ["json"] }))
  .pipeThrough(parseJSON({ emitPartialStrings: true }))
  .pipeThrough(jsonToJSObject());`);

  const fetchExample = highlight(`const response = await fetch("/api/chat", { method: "POST", body });
if (!response.body) throw new Error("Response has no body");

const args = response.body
  .pipeThrough(new TextDecoderStream())
  .pipeThrough(parseJSON({ emitPartialStrings: true }))
  .pipeThrough(jsonToJSObject());`);

  const arrays = highlight(`import { arrayStream, collect, filter, map } from "@withremyinc/stream";

const output = await collect(
  arrayStream([1, 2, 3, 4])
    .pipeThrough(map(n => n * 2))      // 2, 4, 6, 8
    .pipeThrough(filter(n => n > 4)),  // 6, 8
);
// [6, 8]`);

  return `
    ${renderHero({
      eyebrow: "Guide",
      title: "Thinking in Streams",
      subtitle: "How to show a model's output while it's still being written, and why Web Streams are the right tool for it.",
    })}
    ${renderPageCards("guide")}

    ${guideSection("why", "Text streams, JSON doesn't", `
      <p class="lead">Every chat app streams text. Tokens arrive, you append them, and the reply types itself out. Users expect that now.</p>
      <p>Then the model calls a tool, and the screen freezes. Tool arguments are JSON, and <code>JSON.parse</code> can't read half a document. So the app holds everything until the last brace arrives, and the user watches a spinner while the model writes a 200-line file they could have been reading.</p>
      <p>The same thing happens whenever you ask a model for structure: props for a component, a list of search queries, a plan with steps. The more you ask for, the longer the user waits to see any of it.</p>`)}

    ${guideSection("partial-json", "Parse JSON as it arrives", `
      <p><code>parseJSON</code> reads JSON one chunk at a time and reports each key and value as soon as it can. Pipe that into <code>jsonToJSObject</code> and you get the object so far, rebuilt after every change, including strings the model is still writing.</p>
      <div class="code-preview">${partialJson}</div>
      <p>Your UI can show <code>src/Button.tsx</code> after the second chunk and start showing the file after the third.</p>
      <p><code>jsonToJSObject</code> hands you the same object each time and updates it in place, which is why it's cheap to emit on every change. Copy it before you keep it. React, for one, skips the re-render if you set state to an object it already has.</p>`)}

    ${guideSection("generative-ui", "Stream the interface, not just the words", `
      <p class="lead">In generative UI the model decides what to show as well as what to say. It picks a component and fills in its props, and your app renders the result: a weather card, a flight list, a chart.</p>
      <p>That output is structured, so it has the same problem as a tool call. Without a streaming parser the card appears all at once, after the model has finished every field. With one, the card mounts as soon as the model names it and fills in while the rest arrives.</p>
      <h3>A JSON spec</h3>
      <p>The common format is a JSON object with a component name and its props, sent as a tool call or as structured output.</p>
      <div class="code-preview">${jsonSpec}</div>
      <p>A few things decide whether this feels good:</p>
      <ul>
        <li><strong>Components get partial props.</strong> A five-day forecast may have two days so far, and the last one may have half a summary. Build components that render whatever they have and show placeholders for the rest. Most of the work in generative UI is here, not in the parsing.</li>
        <li><strong>Key order is display order.</strong> The model writes keys in sequence, so put <code>component</code> before <code>props</code>, and short fields before long ones, so the layout appears before the paragraphs. OpenAI's Structured Outputs writes keys in the order your schema lists them.</li>
        <li><strong>Some strings shouldn't render half-written.</strong> The registry lookup protects component names. For URLs and enum values, check against what's allowed before you use them, or drop <code>emitPartialStrings</code> to receive strings only once they're complete.</li>
      </ul>
      <h3>Components inside the reply</h3>
      <p>Other apps let the model write tags straight into its answer, like <code>&lt;weather city="Lisbon" /&gt;</code>, so prose and components arrive in one stream. <code>parseXML</code> reads the reply as a fragment and hands you text and elements in the order they appear.</p>
      <div class="code-preview">${inlineTags}</div>
      <p>The <code>weather</code> tag is split across the first two chunks and still arrives as one event. Attributes come together once the tag closes, so a component never mounts with half an attribute. If a tag's body is data, such as a chart's JSON, list it in <code>foreignTags</code> and its body comes through as text instead of being parsed as markup.</p>`)}

    ${guideSection("messy-output", "Models don't send clean JSON", `
      <p>Models wrap JSON in prose and Markdown fences. They leave trailing commas and write comments. Some prompts ask for XML tags instead, and some replies open with a frontmatter header.</p>
      <p>Each of those has a transform that goes in front of the parser. <code>extractDelimiter</code> streams the body of a fenced block, <code>extractXML</code> pulls out the tags you allow, and <code>extractFrontmatter</code> splits a header from the text after it.</p>
      <div class="code-preview">${mixed}</div>
      <p>The parsers also accept what <code>JSON.parse</code> rejects. Comments and trailing commas parse without complaint. Real mistakes become <code>onError</code> events, and parsing continues: <code>{"a":1,,"b":2}</code> reports two errors and still produces <code>{ a: 1, b: 2 }</code>. One stray comma doesn't cost you the whole reply.</p>`)}

    ${guideSection("web-streams", "Why Web Streams", `
      <p>You could build all of this on callbacks or async generators. We built on the <a href="https://developer.mozilla.org/en-US/docs/Web/API/Streams_API" target="_blank" rel="noopener">Web Streams API</a> because model output already arrives as one. <code>fetch</code> returns a <code>ReadableStream</code>, and the same code runs in browsers, Node, Deno, Bun, and Cloudflare Workers with no polyfill.</p>
      <div class="code-preview">${fetchExample}</div>
      <p>There are three types. A <code>ReadableStream</code> produces values, a <code>WritableStream</code> consumes them, and a <code>TransformStream</code> sits between and turns one into the other. You connect them with <code>pipeThrough</code> and end the chain with <code>pipeTo</code>, a collector, or a <code>for await</code> loop. Most functions in this library return a <code>TransformStream</code>.</p>
      <p>A chain built this way gets two things for free. The first is backpressure. Each stage asks for the next value only when it's ready, so if your UI renders more slowly than tokens arrive, reading slows down instead of buffering without limit. The second is cancellation. When the user clicks Stop and you cancel the stream you're reading, the cancel travels back up to <code>fetch</code>, which closes the connection, and the server can stop generating.</p>`)}

    ${guideSection("chain", "Keep one chain", `
      <p>Backpressure and cancellation only work while the chain is unbroken. Read a stream by hand and write the values into a new one, and you've taken the job over yourself. Usually something gets dropped: an error that never reaches the UI, or a request that keeps running after the user leaves.</p>
      <div class="callout">
        Pipe the streams you're given. Create a <code>ReadableStream</code> only when you are the original source. Read values yourself only at the end, where they leave for the screen, a file, or a socket.
      </div>
      <p>The <a href="skill.html">agent skill</a> turns this into rules a coding agent can follow and check its own work against.</p>`)}

    ${guideSection("mental-model", "Think of a stream as an array spread over time", `
      <p>You can't index a stream or ask for its length, because most of it hasn't arrived. Everything else you do with arrays still works, one element at a time.</p>
      <div class="code-preview">${arrays}</div>
      <p>The <a href="api.html">API reference</a> draws each function as a marble diagram, values moving left to right along a timeline, which is often faster to read than the type signature.</p>`)}

    ${guideSection("when-not", "When to skip streams", `
      <p>If the data is small and you already have all of it, use an array. Streams add moving parts, and they're worth it when users should see output before it's finished, when the data won't fit in memory, or when a fast producer feeds a slow consumer.</p>`)}`;
}

function renderSkillBody() {
  const install = highlight("npx skills add withremyinc/stream", "bash");
  const skillDirectory =
    "https://github.com/withremyinc/stream/tree/main/skills/thinking-in-streams";
  const skillSource =
    "https://github.com/withremyinc/stream/blob/main/skills/thinking-in-streams";

  return `
    ${renderHero({
      eyebrow: "Agent skill",
      title: "Thinking in Streams skill",
      subtitle: "Drop-in instructions that teach coding agents to build Web Streams pipelines without losing backpressure, cancellation, or errors.",
    })}
    ${renderPageCards("skill")}

    ${guideSection("install", "Install", `
      <p class="lead">Add the skill to any coding agent supported by the open <a href="https://skills.sh/docs/cli" target="_blank" rel="noopener">skills CLI</a>.</p>
      <div class="code-preview">${install}</div>
      <p>The CLI discovers <code>thinking-in-streams</code> in this repository and configures it for your agent. The skill then activates for streaming implementations and reviews.</p>`)}

    ${guideSection("skill-model", "What it teaches", `
      <p>A streaming feature should remain one unbroken chain of <code>TransformStream</code> stages from producer to consumer. Each stage adds domain behavior while native piping carries demand, cancellation, and failures in both directions.</p>
      <p>The skill applies that model to LLM responses, tool-call arguments, SSE endpoints, incremental JSON and XML parsing, side effects, fan-out, and chunk-boundary-safe transforms.</p>`)}

    ${guideSection("skill-rules", "Core rules", `
      <ul>
        <li>Return fresh <code>&lt;domain&gt;Transform</code> factories with explicit input and output types.</li>
        <li>Transform a stream you receive; create <code>ReadableStream</code> only at a true data origin.</li>
        <li>Prefer <code>pipeThrough</code>, <code>pipeTo</code>, and library combinators over detached readers and writers.</li>
        <li>Use <code>tee()</code> only for independent consumers; a fast branch can outrun a slow sibling.</li>
        <li>Emit as soon as meaning is known, retain only ambiguous input, and bound every buffer.</li>
        <li>Parse once, render incrementally, and commit the final emitted snapshot instead of reparsing.</li>
      </ul>`)}

    ${guideSection("skill-references", "Included references", `
      <ul>
        <li><a href="${skillSource}/references/library.md" target="_blank" rel="noopener"><strong>Library API map</strong></a> — choose the existing helper instead of hand-rolling a transform.</li>
        <li><a href="${skillSource}/references/chunk-boundaries.md" target="_blank" rel="noopener"><strong>Chunk-boundary patterns</strong></a> — residue, suspendable generators, bounded buffers, and split testing.</li>
        <li><a href="${skillSource}/references/permissive-parsing.md" target="_blank" rel="noopener"><strong>Permissive parsing</strong></a> — one incremental parse path for malformed or partial model output.</li>
      </ul>`)}

    ${guideSection("skill-source", "Source of truth", `
      <p>This page is the short overview. The versioned <a href="${skillSource}/SKILL.md" target="_blank" rel="noopener"><code>SKILL.md</code></a> and its references are the canonical agent instructions.</p>
      <p><a href="${skillDirectory}" target="_blank" rel="noopener">Browse the complete skill on GitHub →</a></p>`)}
  `;
}

// ─── api.html (API reference) ───────────────────────────────────────────────

const apiBody = `
    ${renderHero({
      eyebrow: "API reference",
      title: "@withremyinc/<wbr>stream",
      subtitle: "Composable Web Streams utilities with streaming JSON and XML parsing.",
    })}
    ${renderPageCards("api")}
    ${categories.map(renderCategory).join("\n")}
    <section class="api-section" id="cat-types">
      <div class="section-header">
        <h2 class="section-title">Types</h2>
        <p class="section-subtitle">Shared type definitions</p>
      </div>
      ${renderTypes()}
    </section>`;

const DESCRIPTION = "Composable Web Streams utilities with streaming JSON and XML parsing.";

function page({ title, description = DESCRIPTION, headHtml, active, sectionsHtml, bodyHtml }) {
  return pageShell({
    title,
    description,
    headHtml,
    headerHtml: renderHeader(),
    sidebarHtml: renderSidebar({ active, sectionsHtml }),
    bodyHtml,
    footerHtml: renderFooter(),
  });
}

const apiHtml = page({
  title: "API reference — @withremyinc/stream",
  active: "api",
  sectionsHtml: renderApiNavGroups(categories),
  bodyHtml: apiBody,
});

// ─── index.html (guide) ─────────────────────────────────────────────────────

// The API reference used to live at index.html; send its old anchors there.
const apiAnchors = [
  ...categories.flatMap((cat) => [`cat-${cat.id}`, ...cat.apis.map((api) => api.name)]),
  "cat-types",
  ...typeDefinitions.map((t) => `type-${t.name}`),
];
const legacyApiRedirect = `
  <script>
    (function () {
      var ids = ${JSON.stringify(apiAnchors)};
      var id = decodeURIComponent(location.hash.slice(1));
      if (id && ids.indexOf(id) !== -1) location.replace("api.html" + location.hash);
    })();
  </script>`;

const guideHtml = page({
  title: "Thinking in Streams — @withremyinc/stream",
  description: "How to show a model's output, from text to tool calls to generative UI, while it's still being written.",
  headHtml: legacyApiRedirect,
  active: "guide",
  sectionsHtml: renderGuideNavGroups(),
  bodyHtml: renderGuideBody(),
});

// ─── skill.html (agent skill overview) ──────────────────────────────────────

const skillHtml = page({
  title: "Thinking in Streams skill — @withremyinc/stream",
  description: "Agent skill that teaches coding agents to build Web Streams pipelines without losing backpressure, cancellation, or errors.",
  active: "skill",
  sectionsHtml: renderSkillNavGroups(),
  bodyHtml: renderSkillBody(),
});

// The guide used to live at streams.html.
const streamsRedirectHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8"/>
  <title>Thinking in Streams — @withremyinc/stream</title>
  <link rel="canonical" href="index.html"/>
  <meta http-equiv="refresh" content="0; url=index.html"/>
  <script>location.replace("index.html" + location.hash);</script>
</head>
<body>
  <p>Moved to <a href="index.html">index.html</a>.</p>
</body>
</html>
`;

function writeHtml(path, html) {
  writeFileSync(path, html.replace(/[ \t]+$/gm, ""));
}

mkdirSync("docs", { recursive: true });
writeHtml("docs/index.html", guideHtml);
writeHtml("docs/api.html", apiHtml);
writeHtml("docs/skill.html", skillHtml);
writeHtml("docs/streams.html", streamsRedirectHtml);
console.log("✅ docs/index.html, docs/api.html, docs/skill.html, docs/streams.html generated");
