const { test } = require("node:test");
const assert = require("node:assert");
const {
  isExportActive,
  segmentMatchesDestinations,
  formatProfilesCount,
  formatExportDate,
  parseSegmentListParams,
  getActiveDestinationIds,
  formatExportParams,
  getFailedDestinationIds,
} = require("../meiro-improvements.user.js");

const NOW = new Date("2026-11-10T12:00:00Z");
const repetitive = (destination_id, schedules) => ({
  destination_id,
  schedule_type: "repetitive",
  schedules,
});
const timeEntry = { minute: "0", hour: "3", day: "*", month: "*", day_of_week: "*", start_at: null };

test("repetitive schedule with times is active", () => {
  assert.strictEqual(isExportActive(repetitive(1, [timeEntry]), NOW), true);
});

test("repetitive schedule with empty schedules is not active", () => {
  assert.strictEqual(isExportActive(repetitive(1, []), NOW), false);
});

test("static schedule in the future is active", () => {
  const s = { destination_id: 1, schedule_type: "static", schedule_time: "2027-01-15T14:19:00.000000+0000" };
  assert.strictEqual(isExportActive(s, NOW), true);
});

test("static schedule in the past is not active", () => {
  const s = { destination_id: 1, schedule_type: "static", schedule_time: "2024-11-15T14:19:00.000000+0000" };
  assert.strictEqual(isExportActive(s, NOW), false);
});

test("missing or null schedules never match", () => {
  const ids = new Set([1]);
  assert.strictEqual(segmentMatchesDestinations({}, ids, NOW), false);
  assert.strictEqual(segmentMatchesDestinations({ schedules: null }, ids, NOW), false);
  assert.strictEqual(segmentMatchesDestinations({ schedules: [] }, ids, NOW), false);
  assert.strictEqual(isExportActive(null, NOW), false);
});

test("multiple destinations are combined with OR", () => {
  const segment = { schedules: [repetitive(1003, [timeEntry])] };
  assert.strictEqual(segmentMatchesDestinations(segment, new Set([1001, 1003]), NOW), true);
  assert.strictEqual(segmentMatchesDestinations(segment, new Set(["1003"]), NOW), true);
});

test("non-matching destination does not match", () => {
  const segment = { schedules: [repetitive(1003, [timeEntry])] };
  assert.strictEqual(segmentMatchesDestinations(segment, new Set([1001, 1007]), NOW), false);
});

test("inactive schedule for selected destination does not match", () => {
  const segment = { schedules: [repetitive(1003, [])] };
  assert.strictEqual(segmentMatchesDestinations(segment, new Set([1003]), NOW), false);
});

test("formatProfilesCount", () => {
  assert.strictEqual(formatProfilesCount(null), "");
  assert.strictEqual(formatProfilesCount(0), "");
  assert.strictEqual(formatProfilesCount(999), "999 profiles");
  assert.strictEqual(formatProfilesCount(71300), "71,3k profiles");
  assert.strictEqual(formatProfilesCount(5500000), "5,5M profiles");
});

test("formatExportDate", () => {
  assert.strictEqual(formatExportDate(null), "—");
  const prague = "Europe/Prague";
  // UTC input converted to local time: CET (+1) and CEST (+2)
  assert.strictEqual(formatExportDate("2026-11-10 01:22:23", prague), "10 Nov 2026, 02:22");
  assert.strictEqual(formatExportDate("2022-07-22 07:55:00", prague), "22 Jul 2022, 09:55");
  assert.strictEqual(formatExportDate("2026-11-10 01:22:23", "UTC"), "10 Nov 2026, 01:22");
  assert.strictEqual(formatExportDate("2026-11-09 23:30:00", prague), "10 Nov 2026, 00:30");
  assert.strictEqual(formatExportDate("garbage", prague), "\u2014");
  assert.strictEqual(formatExportDate("2026-13-40 99:99:00", prague), "\u2014");
  assert.strictEqual(formatExportDate(undefined, prague), "\u2014");
});

test("parseSegmentListParams without show_* uses defaults", () => {
  assert.deepStrictEqual(parseSegmentListParams("/api/segments?offset=0&limit=100"), {
    show_my: "1",
    show_shared_with_me: "1",
    show_foreign: "1",
    name_filter: "",
    tag_ids: [],
  });
});

test("parseSegmentListParams with show_*, name and tag_ids", () => {
  const url =
    "/api/segments?offset=0&show_my=0&show_shared_with_me=1&show_foreign=0&name_filter=abc&tag_ids=5&tag_ids=7";
  assert.deepStrictEqual(parseSegmentListParams(url), {
    show_my: "0",
    show_shared_with_me: "1",
    show_foreign: "0",
    name_filter: "abc",
    tag_ids: ["5", "7"],
  });
});

const { extractSegmentIdFromHref, summarizeDeleteResults } = require("../meiro-improvements.user.js");

test("extractSegmentIdFromHref", () => {
  assert.strictEqual(extractSegmentIdFromHref("/segments/custom/123"), "123");
  assert.strictEqual(extractSegmentIdFromHref("/segments/custom/123/"), "123");
  assert.strictEqual(extractSegmentIdFromHref("/segments/custom/123?tab=1"), "123");
  assert.strictEqual(extractSegmentIdFromHref("https://x.meiro.io/segments/custom/45#a"), "45");
  assert.strictEqual(extractSegmentIdFromHref("/segments/custom/abc"), null);
  assert.strictEqual(extractSegmentIdFromHref("/segments/custom/12/edit"), null);
  assert.strictEqual(extractSegmentIdFromHref("/segments/custom/"), null);
  assert.strictEqual(extractSegmentIdFromHref(null), null);
});

test("summarizeDeleteResults", () => {
  const ok = (id) => ({ id, name: `S${id}`, ok: true, status: 200 });
  assert.strictEqual(summarizeDeleteResults([ok(1), ok(2)]), "2 moved to Trash");
  assert.strictEqual(
    summarizeDeleteResults([ok(1), { id: "2", name: "Bad", ok: false, status: 403 }]),
    "1 moved to Trash, 1 failed: Bad (HTTP 403)",
  );
  assert.strictEqual(
    summarizeDeleteResults([{ id: "2", name: "", ok: false, status: null }]),
    "0 moved to Trash, 1 failed: 2 (network error)",
  );
  assert.strictEqual(summarizeDeleteResults([]), "0 moved to Trash");
  const many = Array.from({ length: 7 }, (_, i) => ({ id: String(i), name: `N${i}`, ok: false, status: 500 }));
  assert.match(summarizeDeleteResults(many), /7 failed: .*, and 2 more$/);
});

const DESTINATIONS = [
  {
    id: 1001,
    name: "Facebook Custom Audience",
    settings: {
      mi_workspace_variables: [{ name: "fb_audience_name" }, { name: "fb_audience_id" }, { name: "retention_days" }],
    },
  },
  { id: 1003, name: "Google Analytics", settings: { mi_workspace_variables: [{ name: "ga_audience_name" }] } },
  { id: 2, name: "CSV", settings: { mi_workspace_variables: [] } },
];
const withParams = (destination_parameters, schedules = []) => ({ settings: { destination_parameters }, schedules });

test("getActiveDestinationIds lists unique active destinations", () => {
  const segment = {
    schedules: [repetitive(1001, [timeEntry]), repetitive(1001, [timeEntry]), repetitive(2, []), repetitive(1003, [timeEntry])],
  };
  assert.deepStrictEqual(getActiveDestinationIds(segment, NOW), ["1001", "1003"]);
  assert.deepStrictEqual(getActiveDestinationIds(null, NOW), []);
});

test("formatExportParams orders values by workspace variables and appends unknown keys", () => {
  const segment = withParams({ 1001: { extra: "x", retention_days: "30", fb_audience_id: "123", fb_audience_name: "Name" } });
  assert.deepStrictEqual(formatExportParams(segment, DESTINATIONS, ["1001"]), [
    "Facebook Custom Audience: Name · 123 · 30 · x",
  ]);
});

test("formatExportParams skips empty, null and undefined, coerces and trims", () => {
  const segment = withParams({ 1001: { fb_audience_name: " Name ", fb_audience_id: 42, retention_days: "", extra: null, other: undefined } });
  assert.deepStrictEqual(formatExportParams(segment, DESTINATIONS, ["1001"]), ["Facebook Custom Audience: Name · 42"]);
});

test("formatExportParams shows the name only without parameter values", () => {
  const segment = withParams({ 1001: { fb_audience_name: "", retention_days: "  " } });
  assert.deepStrictEqual(formatExportParams(segment, DESTINATIONS, ["1001", 2]), ["Facebook Custom Audience", "CSV"]);
});

test("formatExportParams handles missing settings and destination_parameters", () => {
  assert.deepStrictEqual(formatExportParams({ settings: null }, DESTINATIONS, ["1003"]), ["Google Analytics"]);
  assert.deepStrictEqual(formatExportParams({}, DESTINATIONS, ["1003"]), ["Google Analytics"]);
  assert.deepStrictEqual(formatExportParams({ settings: {} }, DESTINATIONS, ["1003"]), ["Google Analytics"]);
  assert.deepStrictEqual(formatExportParams(null, DESTINATIONS, []), []);
});

test("formatExportParams only describes the given active destinations", () => {
  const segment = withParams({ 1001: { fb_audience_name: "A" }, 1003: { ga_audience_name: "B" } });
  assert.deepStrictEqual(formatExportParams(segment, DESTINATIONS, new Set(["1003"])), ["Google Analytics: B"]);
});

const run = (destination, status, created) => ({ segment_export_destination_id: destination, status, created });
const exporting = (...ids) => ({ schedules: ids.map((id) => repetitive(id, [timeEntry])) });

test("getFailedDestinationIds: newest run is error", () => {
  const exports = [run(1001, "error", "2026-11-30T02:02:34"), run(1001, "finished", "2026-11-29T02:00:00")];
  assert.deepStrictEqual(getFailedDestinationIds(exporting(1001), exports, NOW), [
    { destinationId: "1001", created: "2026-11-30T02:02:34" },
  ]);
});

test("getFailedDestinationIds: newest finished after older error is not failed", () => {
  const exports = [run(1001, "finished", "2026-11-30T02:00:00"), run(1001, "error", "2026-11-29T02:00:00")];
  assert.deepStrictEqual(getFailedDestinationIds(exporting(1001), exports, NOW), []);
});

test("getFailedDestinationIds ignores waiting/running and falls back to the previous run", () => {
  const exports = [
    run(1001, "running", "2026-11-30T03:00:00"),
    run(1001, "waiting", "2026-11-30T02:30:00"),
    run(1001, "error", "2026-11-29T02:00:00"),
    run(1003, "waiting", "2026-11-30T03:00:00"),
    run(1003, "finished", "2026-11-29T02:00:00"),
  ];
  assert.deepStrictEqual(getFailedDestinationIds(exporting(1001, 1003), exports, NOW), [
    { destinationId: "1001", created: "2026-11-29T02:00:00" },
  ]);
});

test("getFailedDestinationIds ignores runs of non-active destinations", () => {
  const segment = { schedules: [repetitive(1001, [timeEntry]), repetitive(1003, [])] };
  const exports = [run(1003, "error", "2026-11-30T02:00:00")];
  assert.deepStrictEqual(getFailedDestinationIds(segment, exports, NOW), []);
});

test("getFailedDestinationIds returns [] for empty or null input", () => {
  assert.deepStrictEqual(getFailedDestinationIds(exporting(1001), [], NOW), []);
  assert.deepStrictEqual(getFailedDestinationIds(exporting(1001), null, NOW), []);
  assert.deepStrictEqual(getFailedDestinationIds(null, [run(1001, "error", "2026-11-30T02:00:00")], NOW), []);
});
