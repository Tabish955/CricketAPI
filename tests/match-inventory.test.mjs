import { test } from "node:test";
import assert from "node:assert/strict";
import {
  mergeInventories,
  loadEspnInventory,
  getMatchInventory,
} from "../src/match-inventory.js";
import { sanitizeTeamPayload } from "../src/team-assets.js";
const m = (source, id = "42", category = "live") => ({
  source,
  matchId: id,
  category,
  team1: {name: source === "cricbuzz-modern" ? "India Women U19" : "County One"},
  team2: {name: source === "cricbuzz-modern" ? "England Women U19" : "County Two"},
});
test("union preserves provider namespaces, ignores duplicates and reports failures", () => {
  const r = mergeInventories(
    [
      {
        provider: "cb",
        result: { data: [m("cricbuzz-modern"), m("cricbuzz-modern")] },
      },
      {
        provider: "espn",
        result: { data: [m("espn-site"), m("espn-site", "43", "upcoming")] },
      },
      { provider: "cricinfo", result: { data: [m("espncricinfo")] } },
      { provider: "crex", error: Error("blocked") },
    ],
    "live",
  );
  assert.equal(r.data.length, 2);
  assert.equal(r.meta.providers[3].available, false);
  assert.throws(
    () => mergeInventories([{ provider: "cb", error: Error("down") }], "live"),
    /All match inventories/,
  );
});
test("expands discovered ESPN leagues and survives individual league failures", async () => {
  const event = (id) => ({
    id,
    competitions: [{ status: { type: { state: "in" } } }],
  });
  const calls = [];
  const r = await loadEspnInventory({
    readHeader: async () => ({
      sports: [
        {
          leagues: [
            { id: "1", events: [event("10")] },
            { id: "2", events: [] },
            { id: "invalid" },
          ],
        },
      ],
    }),
    readSeries: async (id) => {
      calls.push(id);
      if (id === "2") throw Error("blocked");
      return {
        data: [{ ...m("espn-site", "11") }, { ...m("espn-site", "10") }],
      };
    },
  });
  assert.deepEqual(calls, ["1", "2"]);
  assert.equal(r.data.length, 2);
  assert.equal(r.meta.leagueFailures.length, 1);
});
test("capacity zero, negatives and invalid values become null without losing valid capacities", () => {
  for (const capacity of [0, "0", -1, "unknown", Infinity, null])
    assert.equal(
      sanitizeTeamPayload({ result: { venue: { capacity } } }).result.venue
        .capacity,
      null,
    );
  assert.equal(
    sanitizeTeamPayload({ venue: { capacity: 50000 } }).venue.capacity,
    50000,
  );
});
test("fixture inventory works offline and preserves recorded provenance", async () => {
  const r = await getMatchInventory("live");
  assert.ok(r.data.length);
  assert.ok(r.meta.providers.every((p) => p.available));
});
