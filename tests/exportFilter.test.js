const { test } = require("node:test");
const assert = require("node:assert");
const {
  isExportActive,
  segmentMatchesDestinations,
  formatProfilesCount,
  formatExportDate,
  parseSegmentListParams,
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
