import assert from "node:assert/strict";
import {
  COMPARISON_GROUPS,
  getScenariosByGroup,
  SCENARIO_REGISTRY,
  toEvaluateRequest,
} from "../src/lib/fixtures/scenarios";
import { EvaluateRequestSchema } from "../src/lib/schemas";

function verifyScenarioRegistry() {
  assert.equal(COMPARISON_GROUPS.length, 5);
  assert.equal(SCENARIO_REGISTRY.length, 14);

  // Every scenario must produce a valid EvaluateRequestSchema payload
  for (const scenario of SCENARIO_REGISTRY) {
    const req = toEvaluateRequest(scenario);
    const parsed = EvaluateRequestSchema.safeParse(req);
    assert.equal(
      parsed.success,
      true,
      `Scenario ${scenario.id} failed EvaluateRequestSchema`
    );
    assert.ok(
      scenario.policy_packet.content.toUpperCase().includes("NORTHSTAR") ||
        scenario.policy_packet.content.toUpperCase().includes("HR POLICY"),
      `Scenario ${scenario.id} should use fictional Northstar Retail or HR policy`
    );
    assert.ok(scenario.changed_record_description.trim().length > 0);
  }

  // Within every comparison group, customer_message must remain byte-for-byte identical
  for (const group of COMPARISON_GROUPS) {
    const variants = getScenariosByGroup(group.id);
    assert.ok(variants.length >= 2);
    const baselineMessage = variants[0].customer_message;
    for (const variant of variants) {
      assert.equal(
        variant.customer_message,
        baselineMessage,
        `Variants in ${group.id} must share the exact same customer_message`
      );
    }
    // Expected decisions across variants in each group must be distinct
    const distinctDecisions = new Set(variants.map((v) => v.expected_decision));
    assert.equal(
      distinctDecisions.size,
      variants.length,
      `Variants in ${group.id} should map to distinct expected decisions`
    );
  }

  // Verify Day-21 Refund Triad A/B/C specifics
  const triad = getScenariosByGroup("refund_triad");
  assert.equal(triad.length, 3);
  assert.equal(triad[0].expected_decision, "reject");
  assert.equal(triad[1].expected_decision, "approve");
  assert.equal(triad[2].expected_decision, "request_info");
  assert.equal(triad[0].transaction_records[1].availability, "available");
  assert.equal(triad[1].transaction_records[1].availability, "available");
  assert.equal(triad[2].transaction_records[1].availability, "offline");
  assert.equal(triad[2].transaction_records[1].content, "");

  console.log("ALL PHASE 5 PAIRED CASE REGISTRY TESTS PASSED.");
}

verifyScenarioRegistry();
